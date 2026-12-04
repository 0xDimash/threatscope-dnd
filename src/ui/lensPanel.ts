import type { Ai } from '../ai/roles';
import type { LensAnswer } from '../ai/schemas';
import { askLens } from '../core/lens';
import type { Dungeon } from '../core/dungeon';
import { buildOverview, feedEvent, STAGES, type FeedEvent, type Overview, type Severity } from '../core/threats';
import type { Lang, RoomId } from '../core/types';
import { t } from '../i18n';
import { aiRun, streamText } from './aiRun';
import * as limitPopup from './limitPopup';
import { button, el, layer } from './dom';
import { bonusLink, SITE_LINKS } from './links';
import { qrCanvas } from './qr';

export interface LensPanelOptions {
  ai: Ai;
  lang: Lang;
  getDungeon(): Dungeon;
  /** Called with the rooms the answer points at, so the map can pulse them. */
  onAsk?(): void;
  onAnswer(rooms: RoomId[]): void;
  /** A room card was opened (or closed): the 3D view marks it. */
  onSelect(room: RoomId | null): void;
  /** An attack arc should fire at a room. */
  onFire(room: RoomId, severity: Severity): void;
  /** Threats already studied in this mission: each one pays one star, once. */
  studied: Set<string>;
  /** A star was earned: the game pays the reward. */
  onStar(stars: number): void;
  onClose(): void;
}

const ROOM_WORD = /\b(reception|server|vault|network)\b/gi;

/** Offline answers can carry a raw room id; show the translated room name instead. */
export function localizeRooms(text: string): string {
  return text.replace(ROOM_WORD, (m) => t(`room.${m.toLowerCase()}`));
}

type Tab = 'rooms' | 'threats' | 'chain' | 'ask' | 'about';
const TABS: Tab[] = ['rooms', 'threats', 'chain', 'ask', 'about'];
const FEED_MS = 1800;
const FEED_KEEP = 4;

const dots = (n: number): string => '●'.repeat(n) + '○'.repeat(5 - n);
const bar = (v: number): HTMLElement => {
  const b = el('div', 'ls-bar');
  const i = el('i');
  i.style.width = `${Math.round(v * 100)}%`;
  b.appendChild(i);
  return b;
};

/** The Lens console, in the ThreatScope look: black, white, monospace. Rooms, threats, kill chain, ask. */
export function show(root: HTMLElement, o: LensPanelOptions): { hide(): void } {
  const { node, hide } = layer(root, 'lens-layer');
  const panel = el('div', 'panel col lens-panel ls');
  let tab: Tab = 'rooms';
  let ov: Overview = buildOverview(o.getDungeon());
  let room: RoomId | null = null;
  let threat: string | null = null;
  const feed: FeedEvent[] = [];
  let feedN = 0;
  let feedList: HTMLElement | null = null;

  // ask state lives outside render so a tab switch does not lose the answer
  let answerText = '';
  let asking = false;
  let run: ReturnType<typeof aiRun> | null = null;

  const studiedNow = (): number => {
    const id = o.getDungeon().companyId;
    return ov.threats.filter((th) => o.studied.has(`${id}:${th.uid}`)).length;
  };
  const fixOf = (id: string): string => t(`lesson.${id}.fix`);

  const sev = (s: Severity): HTMLElement => el('span', `ls-sev ${s}`, t(`lens.sev.${s}`));

  const roomsTab = (): HTMLElement => {
    const wrap = el('div', 'ls-body');
    wrap.append(
      el('div', 'ls-line', `${t('lens.level')}: ${t(`lens.level.${ov.level}`).toUpperCase()} · ${t('lens.peak')} ${ov.peak}`),
    );
    for (const a of ov.rooms) {
      const b = el('button', `ls-row${room === a.room ? ' on' : ''}`);
      b.type = 'button';
      b.append(
        el('span', 'ls-name', t(`room.${a.room}`) + (ov.here === a.room ? ` ▼ ${t('lens.here')}` : '')),
        el('span', 'ls-state', t(`lens.state.${a.state}`)),
        el('span', 'ls-num', String(a.risk)),
      );
      b.addEventListener('click', () => {
        room = room === a.room ? null : a.room;
        o.onSelect(room);
        render();
      });
      wrap.appendChild(b);
      if (room === a.room) {
        const card = el('div', 'ls-card');
        const rows: [string, string][] = [
          [t('lens.f.kind'), t(`lens.kind.${a.kind}`)],
          [t('lens.f.crit'), dots(a.criticality)],
          ['IP', a.ip],
          [t('lens.f.active'), String(a.active)],
          [t('lens.f.contained'), String(a.contained)],
        ];
        for (const [k, v] of rows) card.append(el('span', 'ls-k', k), el('span', 'ls-v', v));
        wrap.appendChild(card);
      }
    }
    return wrap;
  };

  const threatsTab = (): HTMLElement => {
    const wrap = el('div', 'ls-body');
    wrap.append(el('div', 'ls-line', `\u2605 ${t('lens.stars', { n: studiedNow(), total: ov.threats.length })}`));
    wrap.append(el('div', 'ls-line', t('lens.feed')));
    feedList = el('div', 'ls-feed');
    wrap.appendChild(feedList);
    paintFeed();
    wrap.append(el('div', 'ls-line', t('lens.threats')));
    for (const th of ov.threats) {
      const b = el('button', `ls-row threat${threat === th.uid ? ' on' : ''}${th.contained ? ' done' : ''}`);
      b.type = 'button';
      b.append(
        sev(th.severity),
        el('span', 'ls-name', `${th.technique} ${th.name}`),
        el('span', 'ls-state', th.contained ? t('lens.contained') : t(`room.${th.room}`)),
      );
      b.addEventListener('click', () => {
        threat = threat === th.uid ? null : th.uid;
        if (threat) {
          const key = `${o.getDungeon().companyId}:${th.uid}`;
          if (!o.studied.has(key)) {
            o.studied.add(key);
            o.onStar(1);
          }
          o.onFire(th.room, th.severity);
          o.onSelect(th.room);
        }
        render();
      });
      wrap.appendChild(b);
      if (threat === th.uid) {
        const card = el('div', 'ls-card one');
        card.append(
          el('span', 'ls-k', t(`lesson.${th.catalogId}.title`)),
          el('span', 'ls-v', t(`lesson.${th.catalogId}`)),
          el('span', 'ls-k', t('lens.answer')),
          el('span', 'ls-v', fixOf(th.catalogId)),
        );
        wrap.appendChild(card);
      }
    }
    return wrap;
  };

  const chainTab = (): HTMLElement => {
    const wrap = el('div', 'ls-body');
    wrap.append(el('div', 'ls-line', t('lens.chain')));
    for (const s of STAGES) {
      const r = el('div', 'ls-stage');
      r.append(el('span', 'ls-name', t(`lens.stage.${s}`)), bar(ov.chain[s]));
      wrap.appendChild(r);
    }
    wrap.append(el('p', 'muted ls-note', t('lens.chainNote')));
    return wrap;
  };

  const askTab = (): HTMLElement => {
    const wrap = el('div', 'ls-body');
    const input = el('input');
    input.type = 'text';
    input.maxLength = 300;
    input.placeholder = t('lens.placeholder');
    const answer = el('p', 'lens-answer muted', answerText);
    const real = el('div', 'real-card');
    real.style.display = 'none';
    real.append(el('p', '', t('realworld.lensText')), el('p', 'tag', t('realworld.nextStep')));
    const send = async (): Promise<void> => {
      if (asking) return;
      if (!limitPopup.takeMessage()) {
        limitPopup.show(root);
        return;
      }
      asking = true;
      o.onAsk?.();
      answer.textContent = t('lens.thinking');
      answer.classList.add('muted');
      run?.stop();
      run?.strip.remove();
      run = aiRun(['ag.lens.scan', 'ag.lens.arcs', 'ag.lens.write'], { hold: true });
      answer.before(run.strip);
      let result: LensAnswer;
      try {
        result = await askLens(o.ai, o.lang, o.getDungeon(), input.value);
      } catch {
        result = { text: t('lens.locked'), highlightRooms: [] };
      }
      run.finish();
      answerText = localizeRooms(result.text);
      answer.classList.remove('muted');
      streamText(answer, answerText);
      o.onAnswer(result.highlightRooms);
      asking = false;
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void send();
    });
    const row = el('div', 'row');
    row.append(input, button(t('btn.send'), () => void send(), 'primary', 'Enter'));
    input.style.flex = '1 1 12em';
    wrap.append(row, answer, real, button(t('realworld.tag'), () => {
      real.style.display = real.style.display === 'none' ? 'block' : 'none';
    }));
    window.setTimeout(() => input.focus(), 50);
    return wrap;
  };

  const aboutTab = (): HTMLElement => {
    const wrap = el('div', 'ls-body');
    wrap.append(el('div', 'ls-line', t('lens.about.title')), el('p', 'ls-v', t('lens.about.text1')), el('p', 'ls-v', t('lens.about.text2')));
    for (const l of SITE_LINKS.slice(0, 2)) {
      const box = el('div', 'ls-qr');
      const text = el('div', 'ls-qrtext');
      text.append(el('b', '', l.name), el('span', 'ls-k', t('lens.about.scan')), bonusLink(l, l.url.replace('https://', '')));
      box.append(qrCanvas(l.url, 'ls-qrimg'), text);
      wrap.appendChild(box);
    }
    wrap.append(el('p', 'muted ls-note', t('link.bonusNote')));
    return wrap;
  };

  function paintFeed(): void {
    if (!feedList) return;
    feedList.replaceChildren(
      ...feed.map((e) => {
        const r = el('div', `ls-ev${e.noise ? ' noise' : ''}`);
        r.append(sev(e.severity), el('span', '', `${e.type} ${e.technique} ${e.src} → ${t(`room.${e.room}`)}`));
        return r;
      }),
    );
  }

  const timer = window.setInterval(() => {
    const e = feedEvent(ov, feedN++);
    feed.unshift(e);
    feed.length = Math.min(feed.length, FEED_KEEP);
    if (!e.noise) o.onFire(e.room, e.severity);
    paintFeed();
  }, FEED_MS);

  function render(): void {
    panel.replaceChildren();
    feedList = null;
    ov = buildOverview(o.getDungeon());
    const head = el('div', 'panel-head');
    const x = button('×', o.onClose, 'close', 'Escape');
    x.setAttribute('aria-label', t('btn.close'));
    head.append(el('h2', '', `${t('lens.title')} · ${t(`lens.level.${ov.level}`).toUpperCase()}`), x);
    const tabs = el('div', 'set-tabs');
    tabs.setAttribute('role', 'tablist');
    TABS.forEach((id, i) => {
      const b = el('button', `set-tab${id === tab ? ' active' : ''}`, t(`lens.tab.${id}`));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === tab));
      b.dataset.key = String(i + 1);
      b.addEventListener('click', () => {
        tab = id;
        render();
      });
      tabs.appendChild(b);
    });
    const body = tab === 'rooms' ? roomsTab() : tab === 'threats' ? threatsTab() : tab === 'chain' ? chainTab() : tab === 'ask' ? askTab() : aboutTab();
    panel.append(head, tabs, body);
  }
  render();
  node.appendChild(panel);
  return {
    hide: () => {
      window.clearInterval(timer);
      run?.stop();
      hide();
    },
  };
}
