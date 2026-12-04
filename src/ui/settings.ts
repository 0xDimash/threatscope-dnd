import type { Lang } from '../core/types';
import { isMuted, setMuted } from '../audio/sound';
import * as voice from '../audio/voice';
import { getLevel, setLevel } from '../board/level';
import { getLang, setLang, t } from '../i18n';
import { getRoundedVoxels, setRoundedVoxels } from '../render/look';
import { getQuality, setQuality } from '../render/quality';
import { getTheme, setTheme } from '../render/theme';
import { button, el, layer } from './dom';
import { getTouchScale, isTouchDevice, setTouchScale } from './touchControls';
import { isWalkEnabled, setWalkEnabled } from './walkMode';

export interface SettingsOptions {
  /** The text language was changed here: the screen behind should redraw. */
  onLang?(lang: Lang): void;
  onClose(): void;
}

type Tab = 'general' | 'audio' | 'graphics' | 'ai';
const TABS: Tab[] = ['general', 'audio', 'graphics', 'ai'];

/** One setting: label (and an optional note) on the left, the control on the right. */
function row(label: string, control: HTMLElement, note?: string): HTMLElement {
  const r = el('div', 'set-row');
  const text = el('div', 'set-text');
  text.appendChild(el('span', 'set-label', label));
  if (note) text.appendChild(el('small', 'set-note', note));
  r.append(text, control);
  return r;
}

/** An on/off switch. */
function toggle(on: boolean, label: string, onChange: (v: boolean) => void): HTMLButtonElement {
  const b = el('button', `switch${on ? ' on' : ''}`);
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.setAttribute('aria-label', label);
  b.append(el('i', 'knob'), el('span', 'switch-text', t(on ? 'settings.on' : 'settings.off')));
  b.addEventListener('click', () => onChange(!on));
  return b;
}

/** A row of choices, one active. */
function segmented<T extends string>(
  options: [T, string][],
  current: T,
  onPick: (v: T) => void,
  label: string,
): HTMLElement {
  const g = el('div', 'seg');
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', label);
  for (const [value, text] of options) {
    const b = el('button', `seg-btn${value === current ? ' active' : ''}`, text);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(value === current));
    b.addEventListener('click', () => onPick(value));
    g.appendChild(b);
  }
  return g;
}

/**
 * Settings, in tabs: General (language, theme, level), Audio, Graphics, AI (an about note).
 */
export function show(root: HTMLElement, o: SettingsOptions): { hide(): void } {
  const { node, hide: remove } = layer(root, 'center dim');
  let tab: Tab = 'general';

  const LANGS: [Lang, string][] = [
    ['en', t('lang.en')],
    ['kk', t('lang.kk')],
    ['ru', t('lang.ru')],
  ];

  const general = (): HTMLElement[] => [
    row(
      t('settings.textLang'),
      segmented(LANGS, getLang(), (l) => {
        setLang(l);
        o.onLang?.(l);
        render();
      }, t('settings.textLang')),
    ),
    row(
      t('settings.theme'),
      segmented(
        [
          ['night', t('settings.theme.night')],
          ['day', t('settings.theme.day')],
        ],
        getTheme(),
        (v) => {
          setTheme(v);
          render();
        },
        t('settings.theme'),
      ),
    ),
    row(
      t('settings.level'),
      segmented(
        [
          ['normal', t('settings.level.normal')],
          ['easy', t('settings.level.easy')],
        ],
        getLevel(),
        (v) => {
          setLevel(v);
          render();
        },
        t('settings.level'),
      ),
      t('settings.levelNote'),
    ),
    row(
      t('settings.walk'),
      toggle(isWalkEnabled(), t('settings.walk'), (v) => {
        setWalkEnabled(v);
        render();
      }),
    ),
  ];

  const audio = (): HTMLElement[] => {
    const out: HTMLElement[] = [
      row(
        t('settings.sound'),
        toggle(!isMuted(), t('settings.sound'), (v) => {
          setMuted(!v);
          render();
        }),
      ),
      row(
        t('settings.voice'),
        toggle(voice.isVoiceOn(), t('settings.voice'), (v) => {
          voice.setVoiceOn(v);
          render();
        }),
      ),
    ];
    if (voice.isVoiceOn()) {
      const vol = el('input');
      vol.type = 'range';
      vol.min = '0';
      vol.max = '100';
      vol.value = String(Math.round(voice.getVolume() * 100));
      vol.setAttribute('aria-label', t('settings.volume'));
      const pct = el('b', 'set-pct', `${vol.value}%`);
      vol.addEventListener('input', () => {
        voice.setVolume(Number(vol.value) / 100);
        pct.textContent = `${vol.value}%`;
      });
      vol.addEventListener('change', () => void voice.play('orc_found'));
      const wrap = el('div', 'set-slider');
      wrap.append(vol, pct);
      out.push(
        row(t('settings.volume'), wrap),
        row(
          t('settings.voiceLang'),
          segmented<voice.VoiceLang>(
            [
              ['auto', t('settings.voiceLang.auto')],
              ...LANGS,
            ],
            voice.getVoiceLang(),
            (v) => {
              voice.setVoiceLang(v);
              render();
              void voice.play('orc_found');
            },
            t('settings.voiceLang'),
          ),
          t('settings.voiceLang.hint'),
        ),
      );
    }
    return out;
  };

  const graphics = (): HTMLElement[] => {
    const out: HTMLElement[] = [
      row(
        t('settings.quality'),
        segmented(
          [
            ['high', t('settings.quality.high')],
            ['low', t('settings.quality.low')],
          ],
          getQuality(),
          (v) => {
            setQuality(v);
            render();
          },
          t('settings.quality'),
        ),
      ),
      row(
        t('settings.rounded'),
        toggle(getRoundedVoxels(), t('settings.rounded'), (v) => {
          setRoundedVoxels(v);
          render();
        }),
        t('settings.roundedNote'),
      ),
    ];
    if (isTouchDevice()) {
      const size = el('input');
      size.type = 'range';
      size.min = '0.8';
      size.max = '1.8';
      size.step = '0.1';
      size.value = String(getTouchScale());
      size.setAttribute('aria-label', t('settings.touchScale'));
      size.addEventListener('input', () => setTouchScale(Number(size.value)));
      out.push(row(t('settings.touchScale'), size));
    }
    return out;
  };

  /** About the AI in this game: how it is used, and who made it. No keys, no switches. */
  const ai = (): HTMLElement[] => {
    const note = el('div', 'ai-note');
    note.append(
      el('h3', '', t('settings.ai.title')),
      el('p', '', t('settings.ai.intro')),
      ...(['game', 'build', 'offline'] as const).map((k) => {
        const p = el('p', 'ai-point');
        p.append(el('b', '', t(`settings.ai.${k}.h`) + ' '), document.createTextNode(t(`settings.ai.${k}`)));
        return p;
      }),
      el('p', 'muted ai-credit', t('settings.ai.credit')),
    );
    return [note];
  };

  const BODY: Record<Tab, () => HTMLElement[]> = { general, audio, graphics, ai };

  const render = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel col settings-panel');
    const head = el('div', 'panel-head');
    const x = button('\u00d7', o.onClose, 'close', 'Escape');
    x.setAttribute('aria-label', t('btn.close'));
    head.append(el('h2', '', t('settings.title')), x);

    const tabs = el('div', 'set-tabs');
    tabs.setAttribute('role', 'tablist');
    TABS.forEach((id, i) => {
      const b = el('button', `set-tab${id === tab ? ' active' : ''}`, t(`settings.tab.${id}`));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === tab));
      b.dataset.key = String(i + 1); // keys 1 to 4 switch tabs
      b.addEventListener('click', () => {
        tab = id;
        render();
      });
      tabs.appendChild(b);
    });

    const body = el('div', 'set-body');
    body.append(...BODY[tab]());
    panel.append(head, tabs, body);
    node.appendChild(panel);
  };
  render();

  node.addEventListener('click', (e) => {
    if (e.target === node) o.onClose();
  });
  return { hide: remove };
}
