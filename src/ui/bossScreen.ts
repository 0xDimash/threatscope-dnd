import type { BossResult, DefenseCard } from '../core/boss';
import { CANONICAL, resolveBoss } from '../core/boss';
import type { Dungeon } from '../core/dungeon';
import { ROOM_ORDER, type RoomId } from '../core/types';
import { play } from '../audio/sound';
import { t } from '../i18n';
import {
  algorithmForScore,
  pickDrill,
  scoreShield,
  scoreTimeline,
  scoreTriage,
  shieldRound,
  timelineRound,
  triageRound,
  type DrillKind,
  type ShieldRound,
  type TimelineRound,
  type TriageRound,
} from '../boss/drills';
import { button, el, layer } from './dom';
import { makeDraggable } from './drag';

const CARDS: DefenseCard[] = ['detect', 'block', 'fix', 'recover'];

/**
 * Boss: the bad hacker attacks. Four drill kinds keep the run varied; each one
 * produces a 0..4 score, and the core still computes the result from an algorithm.
 */
export function show(
  root: HTMLElement,
  dungeon: Dungeon,
  onDone: (algorithm: DefenseCard[]) => void,
  onResult?: (r: BossResult) => void,
): { hide(): void } {
  const { node, hide } = layer(root, 'center');
  const seed = dungeon.spots.length + dungeon.alert + dungeon.integrity;
  const kind: DrillKind = pickDrill(seed);
  let finished = false;
  let algorithm: DefenseCard[] = [];

  // order drill
  let orderSlots: (DefenseCard | undefined)[] = [undefined, undefined, undefined, undefined];

  // triage drill
  const triage: TriageRound = triageRound(seed);
  const placed: Record<string, DefenseCard | undefined> = {};
  let selectedAlert = triage.alerts[0].id;

  // timeline drill
  const timeline: TimelineRound = timelineRound(seed);
  let timelineOrder = timeline.events.map((event) => event.id);
  let selectedLine = timelineOrder[0];

  // shield drill
  const shield: ShieldRound = shieldRound(dungeon, seed);
  let shielded: RoomId[] = [];

  const topLayer = (): boolean => {
    const layers = document.querySelectorAll('.layer:not(.hud):not(.world-ui)');
    return layers[layers.length - 1] === node;
  };

  const newPanel = (titleKey: string, instructionKey: string): HTMLElement => {
    node.replaceChildren();
    const panel = el('div', 'panel col');
    panel.append(el('h2', '', t(titleKey)), el('p', '', t(instructionKey)));
    return panel;
  };

  const hint = (key: string): HTMLElement => el('p', 'muted', t(key));

  const markSelected = (selector: string, id: string): void => {
    node.querySelectorAll<HTMLElement>(selector).forEach((item) => {
      item.classList.toggle('selected', item.dataset.id === id);
    });
  };

  const controls = (enabled: boolean, onClear?: () => void): HTMLElement => {
    const row = el('div', 'row');
    if (onClear) row.appendChild(button(t('boss.clear'), onClear));
    const defend = button(t('boss.play'), defendNow, 'primary grow', 'Enter');
    defend.disabled = !enabled;
    row.appendChild(defend);
    return row;
  };

  const finish = (score: number): void => {
    if (finished) return;
    finished = true;
    algorithm = algorithmForScore(score);
    const r = resolveBoss(dungeon, algorithm);
    onResult?.(r);
    if (r.hits.length > 0) play('hit');

    node.replaceChildren();
    const panel = el('div', 'panel col');
    panel.appendChild(el('h2', '', r.victory ? t('boss.won') : t('boss.lost')));
    if (r.hits.length === 0) panel.appendChild(el('p', '', t('boss.noHits')));
    else {
      const ul = el('ul', 'hits');
      r.hits.forEach((h) =>
        ul.appendChild(el('li', '', t('boss.hit', { room: t(`room.${h.room}`), damage: h.damage }))),
      );
      panel.appendChild(ul);
    }
    panel.appendChild(el('p', '', `${t('hud.integrity')}: ${r.integrity}`));
    const bar = el('div', `bar${r.victory ? '' : ' bad'}`);
    const fill = el('i');
    fill.style.width = `${r.integrity}%`;
    bar.appendChild(fill);
    panel.append(bar, button(t('btn.next'), () => onDone([...algorithm]), 'primary', 'Enter'));
    node.appendChild(panel);
  };

  const defendNow = (): void => finish(currentScore());

  const currentScore = (): number => {
    if (kind === 'order') {
      return orderSlots.reduce(
        (score, card, index) => score + (card === CANONICAL[index] ? 1 : 0),
        0,
      );
    }
    if (kind === 'triage') return scoreTriage(triage, placed);
    if (kind === 'timeline') return scoreTimeline(timeline, timelineOrder);
    return scoreShield(shield, shielded);
  };

  // ---- order ----

  const renderOrder = (): void => {
    const panel = newPanel('boss.title', 'drill.order.instruction');
    const slots = el('div', 'slots');
    orderSlots.forEach((card, index) => {
      const slot = el('div', `slot drop-target${card ? ' filled' : ''}`);
      slot.dataset.drop = 'slot';
      slot.dataset.index = String(index);
      slot.textContent = card ? t(`card.${card}`) : t('boss.slot', { n: index + 1 });
      if (card) {
        makeDraggable(slot, {
          data: `slot:${index}`,
          onDrop: (target) => orderDrop(`slot:${index}`, target),
        });
      }
      slots.appendChild(slot);
    });

    const tray = el('div', 'cards drill-tray drop-target');
    tray.dataset.drop = 'tray';
    CARDS.forEach((card, index) => {
      const used = orderSlots.includes(card);
      const cardButton = button(t(`card.${card}`), () => placeCard(card), '', String(index + 1));
      cardButton.disabled = used;
      if (!used) {
        makeDraggable(cardButton, {
          data: `card:${card}`,
          onDrop: (target) => orderDrop(`card:${card}`, target),
        });
      }
      tray.appendChild(cardButton);
    });

    const clear = (): void => {
      orderSlots = [undefined, undefined, undefined, undefined];
      renderOrder();
    };
    const full = orderSlots.every((card) => card !== undefined);
    panel.append(slots, tray, hint('drill.order.hint'), controls(full, clear));
    node.appendChild(panel);
  };

  const placeCard = (card: DefenseCard): void => {
    const empty = orderSlots.indexOf(undefined);
    if (empty < 0) return;
    orderSlots[empty] = card;
    renderOrder();
  };

  function orderDrop(data: string, target: HTMLElement | null): void {
    const drop = target?.dataset.drop;
    if (data.startsWith('card:')) {
      const card = data.slice(5) as DefenseCard;
      if (drop !== 'slot') return;
      const index = Number(target?.dataset.index);
      if (!Number.isInteger(index)) return;
      const current = orderSlots.indexOf(card);
      if (current >= 0) orderSlots[current] = undefined;
      orderSlots[index] = card;
    } else if (data.startsWith('slot:')) {
      const from = Number(data.slice(5));
      if (drop === 'tray') orderSlots[from] = undefined;
      else if (drop === 'slot') {
        const to = Number(target?.dataset.index);
        if (!Number.isInteger(to)) return;
        [orderSlots[from], orderSlots[to]] = [orderSlots[to], orderSlots[from]];
      } else return;
    } else return;
    renderOrder();
  }

  // ---- triage ----

  const renderTriage = (): void => {
    const panel = newPanel('drill.triage.title', 'drill.triage.instruction');
    const split = el('div', 'drill-split');
    const alertColumn = el('div', 'drill-alerts');

    for (const alert of triage.alerts) {
      const cls = `drill-alert${placed[alert.id] ? ' placed' : ''}${
        selectedAlert === alert.id ? ' selected' : ''
      }`;
      const card = button(t(alert.key), () => selectAlert(alert.id), cls);
      card.dataset.id = alert.id;
      makeDraggable(card, {
        data: `alert:${alert.id}`,
        onDrop: (target) => triageDrop(`alert:${alert.id}`, target),
      });
      alertColumn.appendChild(card);
    }

    const bins = el('div', 'drill-bins');
    CARDS.forEach((card, index) => {
      const bin = el('div', 'drill-bin drop-target');
      bin.dataset.drop = 'bin';
      bin.dataset.bin = card;
      const occupant = triage.alerts.find((alert) => placed[alert.id] === card);
      const key = button(
        t(`card.${card}`),
        () => {
          fileAlert(selectedAlert, card);
          renderTriage();
        },
        'drill-bin-key',
        String(index + 1),
      );
      const body = el(
        'div',
        `drill-bin-body${occupant ? ' filled' : ''}`,
        occupant ? t(occupant.key) : t('drill.bin.empty'),
      );
      bin.append(key, body);
      bins.appendChild(bin);
    });

    split.append(alertColumn, bins);
    const full = triage.alerts.every((alert) => placed[alert.id]);
    panel.append(split, hint('drill.triage.hint'), controls(full));
    node.appendChild(panel);
  };

  const selectAlert = (id: string): void => {
    selectedAlert = id;
    markSelected('.drill-alert', id);
  };

  const fileAlert = (id: string, card: DefenseCard): void => {
    if (!id) return;
    const previous = placed[id];
    const occupant = triage.alerts.find((alert) => alert.id !== id && placed[alert.id] === card);
    placed[id] = card;
    if (!occupant) return;
    if (previous) placed[occupant.id] = previous;
    else delete placed[occupant.id];
  };

  function triageDrop(data: string, target: HTMLElement | null): void {
    if (!data.startsWith('alert:') || target?.dataset.drop !== 'bin') return;
    const card = target.dataset.bin as DefenseCard | undefined;
    if (!card) return;
    fileAlert(data.slice(6), card);
    renderTriage();
  }

  // ---- timeline ----

  const renderTimeline = (focusLine = false): void => {
    const panel = newPanel('drill.timeline.title', 'drill.timeline.instruction');
    const lines = el('div', 'drill-lines');

    timelineOrder.forEach((id, index) => {
      const event = timeline.events.find((item) => item.id === id);
      if (!event) return;
      const cls = `drill-line drop-target${selectedLine === id ? ' selected' : ''}`;
      const line = button(t(event.key), () => selectLine(id), cls);
      line.dataset.drop = 'line';
      line.dataset.id = id;
      line.prepend(el('span', 'drill-line-num', String(index + 1)));
      makeDraggable(line, {
        data: `line:${id}`,
        onDrop: (target) => timelineDrop(`line:${id}`, target),
      });
      lines.appendChild(line);
    });

    panel.append(lines, hint('drill.timeline.hint'), controls(true));
    node.appendChild(panel);
    if (focusLine) {
      node.querySelector<HTMLElement>(`.drill-line[data-id="${selectedLine}"]`)?.focus();
    }
  };

  const selectLine = (id: string): void => {
    selectedLine = id;
    markSelected('.drill-line', id);
  };

  const moveLine = (delta: number): void => {
    const from = timelineOrder.indexOf(selectedLine);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= timelineOrder.length) return;
    [timelineOrder[from], timelineOrder[to]] = [timelineOrder[to], timelineOrder[from]];
    renderTimeline(true);
  };

  function timelineDrop(data: string, target: HTMLElement | null): void {
    if (!data.startsWith('line:') || target?.dataset.drop !== 'line') return;
    const from = timelineOrder.indexOf(data.slice(5));
    const to = timelineOrder.indexOf(target.dataset.id ?? '');
    if (from < 0 || to < 0) return;
    [timelineOrder[from], timelineOrder[to]] = [timelineOrder[to], timelineOrder[from]];
    renderTimeline();
  }

  // ---- shield ----

  const renderShield = (): void => {
    const panel = newPanel('drill.shield.title', 'drill.shield.instruction');

    if (shield.rooms.length === 0) {
      panel.appendChild(el('p', '', t('drill.shield.empty')));
      panel.appendChild(controls(true));
    } else {
      const grid = el('div', 'drill-rooms');
      ROOM_ORDER.forEach((room, index) => {
        const hit = shield.rooms.includes(room);
        const on = shielded.includes(room);
        const cls = `drill-room drop-target${hit ? ' hit' : ''}${on ? ' shielded' : ''}`;
        const tile = button('', () => toggleShield(room), cls, String(index + 1));
        tile.dataset.drop = 'room';
        tile.dataset.room = room;
        tile.appendChild(el('strong', '', t(`room.${room}`)));
        if (hit) tile.appendChild(el('small', '', t('drill.shield.warning')));
        if (on) tile.appendChild(el('span', 'drill-shield-mark', t('drill.shield.token')));
        if (on) {
          makeDraggable(tile, {
            data: `shield:${room}`,
            onDrop: (target) => shieldDrop(`shield:${room}`, target),
          });
        }
        grid.appendChild(tile);
      });

      const tray = el('div', 'drill-shield-tray drop-target');
      tray.dataset.drop = 'tray';
      const remaining = shield.shields - shielded.length;
      for (let i = 0; i < remaining; i += 1) {
        const token = el('div', 'drill-token', t('drill.shield.token'));
        makeDraggable(token, { data: 'token', onDrop: (target) => shieldDrop('token', target) });
        tray.appendChild(token);
      }
      panel.append(grid, tray, hint('drill.shield.hint'), controls(true));
    }

    node.appendChild(panel);
  };

  const toggleShield = (room: RoomId): void => {
    if (shielded.includes(room)) shielded = shielded.filter((item) => item !== room);
    else if (shielded.length < shield.shields) shielded = [...shielded, room];
    renderShield();
  };

  function shieldDrop(data: string, target: HTMLElement | null): void {
    const room = target?.dataset.room as RoomId | undefined;
    if (data === 'token') {
      if (room && !shielded.includes(room) && shielded.length < shield.shields) {
        shielded = [...shielded, room];
      }
    } else if (data.startsWith('shield:')) {
      const from = data.slice(7) as RoomId;
      if (target?.dataset.drop === 'tray') {
        shielded = shielded.filter((item) => item !== from);
      } else if (room && room !== from && !shielded.includes(room)) {
        shielded = shielded.map((item) => (item === from ? room : item));
      }
    } else return;
    renderShield();
  }

  // ---- keyboard ----

  const onKey = (e: KeyboardEvent): void => {
    if (finished || !topLayer()) return;

    if (kind === 'order' && e.code === 'Backspace') {
      const filled = orderSlots
        .map((card, index) => (card ? index : -1))
        .filter((index) => index >= 0);
      if (filled.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      orderSlots[filled[filled.length - 1]] = undefined;
      renderOrder();
      return;
    }

    if (kind === 'timeline' && e.shiftKey && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
      e.preventDefault();
      e.stopPropagation();
      moveLine(e.code === 'ArrowUp' ? -1 : 1);
    }
  };
  window.addEventListener('keydown', onKey, { capture: true });

  node.addEventListener('focusin', (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (kind === 'triage') {
      const alert = target?.closest<HTMLElement>('.drill-alert');
      if (alert?.dataset.id) selectAlert(alert.dataset.id);
    } else if (kind === 'timeline') {
      const line = target?.closest<HTMLElement>('.drill-line');
      if (line?.dataset.id) selectLine(line.dataset.id);
    }
  });

  if (kind === 'order') renderOrder();
  else if (kind === 'triage') renderTriage();
  else if (kind === 'timeline') renderTimeline();
  else renderShield();

  return {
    hide: () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      hide();
    },
  };
}
