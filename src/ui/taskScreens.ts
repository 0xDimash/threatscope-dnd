import { t } from '../i18n';
import { checkPhish, phishRound } from '../tasks/phish';
import type { Arrow } from '../tasks/sequence';
import { sequenceFor, step } from '../tasks/sequence';
import type { TimingState } from '../tasks/timing';
import { markerAt, press, zoneAt } from '../tasks/timing';
import { button, el, layer } from './dom';

/** What a mini-task reports back: solved or walked away, and how many failed attempts it cost. */
export interface TaskResult {
  solved: boolean;
  fails: number;
}

/** Start times of the arrow flashes in ms: the first at zero, then one per step. */
export function flashTimes(n: number, step: number): number[] {
  return Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => i * step);
}

/** The topmost menu owns the keys; a screen behind another one stays quiet. */
function isTop(node: HTMLElement): boolean {
  const all = document.querySelectorAll('.layer:not(.hud):not(.world-ui)');
  return all[all.length - 1] === node;
}

/** Spot the fake: three messages, pick the suspicious one. A wrong pick costs a fail and deals a new round. */
export function showPhish(
  root: HTMLElement,
  seed: number,
  onDone: (r: TaskResult) => void,
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  let fails = 0;
  let round = phishRound(seed);
  let finished = false;

  const render = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel col');
    const msgs = el('div', 'task-msgs');
    round.mails.forEach((mail, i) => {
      msgs.appendChild(button(t(mail.key), () => pick(i), 'task-msg', String(i + 1)));
    });
    panel.append(
      el('h2', '', t('task.title.phish')),
      el('p', 'muted', t('task.hint.phish')),
      msgs,
      el('p', 'muted', fails ? t('task.fail') : ''),
      button(t('task.escape'), () => finish(false), '', 'Escape'),
    );
    node.appendChild(panel);
    msgs.querySelector('button')?.focus();
  };

  const pick = (i: number): void => {
    if (finished) return;
    if (checkPhish(round, i)) {
      finish(true);
      return;
    }
    fails += 1;
    round = phishRound(seed + fails * 17);
    render();
  };

  const finish = (solved: boolean): void => {
    if (finished) return;
    finished = true;
    hide();
    onDone({ solved, fails });
  };

  render();
  return { hide };
}

/** Patch timing: press Space in the green zone three times. A miss costs a fail and resets the hits. */
export function showTiming(
  root: HTMLElement,
  seed: number,
  onDone: (r: TaskResult) => void,
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const zone = zoneAt(seed);
  let state: TimingState = { hits: 0, need: 3 };
  let marker = markerAt(performance.now() / 1000, seed);
  let fails = 0;
  let raf = 0;
  let finished = false;

  const count = el('p', 'task-count', `0/${state.need}`);
  const bar = el('div', 'task-bar');
  const zoneEl = el('i', 'task-zone');
  zoneEl.style.left = `${(zone.centre - zone.width / 2) * 100}%`;
  zoneEl.style.width = `${zone.width * 100}%`;
  const markerEl = el('i', 'task-marker');
  bar.append(zoneEl, markerEl);
  const status = el('p', 'muted');
  const keycap = el('button', 'keycap', t('task.key.space'));
  keycap.type = 'button';
  keycap.setAttribute('aria-label', t('task.key.space'));
  const pulse = (): void => {
    keycap.classList.remove('pressed');
    void keycap.offsetWidth;
    keycap.classList.add('pressed');
  };

  const panel = el('div', 'panel col');
  panel.append(
    el('h2', '', t('task.title.timing')),
    el('p', 'muted', t('task.hint.timing')),
    bar,
    keycap,
    count,
    status,
    button(t('task.escape'), () => finish(false), '', 'Escape'),
  );
  node.appendChild(panel);

  const tick = (): void => {
    if (finished) return;
    marker = markerAt(performance.now() / 1000, seed);
    markerEl.style.left = `${marker * 100}%`;
    raf = requestAnimationFrame(tick);
  };
  tick();

  const hit = (): void => {
    if (finished) return;
    pulse();
    const r = press(state, marker, zone);
    state = r.state;
    count.textContent = `${state.hits}/${state.need}`;
    if (r.hit) status.textContent = t('task.ok');
    else {
      fails += 1;
      status.textContent = t('task.fail');
    }
    if (r.done) finish(true);
  };
  bar.addEventListener('click', hit);
  keycap.addEventListener('click', hit);

  const onKey = (e: KeyboardEvent): void => {
    if (finished || e.repeat || e.code !== 'Space' || !isTop(node)) return;
    e.preventDefault();
    e.stopPropagation();
    hit();
  };
  document.addEventListener('keydown', onKey);

  const finish = (solved: boolean): void => {
    if (finished) return;
    finished = true;
    document.removeEventListener('keydown', onKey);
    cancelAnimationFrame(raf);
    hide();
    onDone({ solved, fails });
  };

  return {
    hide: () => {
      finished = true;
      document.removeEventListener('keydown', onKey);
      cancelAnimationFrame(raf);
      hide();
    },
  };
}

const GLYPH: Record<Arrow, string> = { up: '↑', down: '↓', left: '←', right: '→' };
const KEY_ARROW: Record<string, Arrow> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};
const FLASH_STEP = 600;
const FLASH_ON = 380;

/** Signal relay: watch the arrows flash, then repeat them. A wrong key costs a fail and replays a new sequence. */
export function showSequence(
  root: HTMLElement,
  seed: number,
  onDone: (r: TaskResult) => void,
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  let seq = sequenceFor(seed);
  let progress = 0;
  let fails = 0;
  let accepting = false;
  let finished = false;
  const timers: number[] = [];
  const arrows: HTMLElement[] = [];

  const status = el('p', 'muted');
  const arrowRow = el('div', 'task-arrows');
  const panel = el('div', 'panel col');
  panel.append(
    el('h2', '', t('task.title.sequence')),
    el('p', 'muted', t('task.hint.sequence')),
    arrowRow,
    status,
    button(t('task.escape'), () => finish(false), '', 'Escape'),
  );
  node.appendChild(panel);

  const clearTimers = (): void => {
    for (const id of timers) window.clearTimeout(id);
    timers.length = 0;
  };

  const startRound = (): void => {
    clearTimers();
    accepting = false;
    progress = 0;
    arrows.length = 0;
    arrowRow.replaceChildren();
    seq.forEach((a) => {
      const box = el('span', 'task-arrow', GLYPH[a]);
      arrows.push(box);
      arrowRow.appendChild(box);
    });
    const times = flashTimes(seq.length, FLASH_STEP);
    times.forEach((at, i) => {
      timers.push(
        window.setTimeout(() => {
          arrows[i].classList.add('active');
          timers.push(window.setTimeout(() => arrows[i].classList.remove('active'), FLASH_ON));
        }, at),
      );
    });
    const last = times.length ? times[times.length - 1] + FLASH_ON + 150 : 0;
    timers.push(
      window.setTimeout(() => {
        accepting = true;
      }, last),
    );
  };

  const onKey = (e: KeyboardEvent): void => {
    if (finished || !accepting || e.repeat || !isTop(node)) return;
    const input = KEY_ARROW[e.code];
    if (!input) return;
    e.preventDefault();
    e.stopPropagation();
    const r = step(seq, progress, input);
    if (!r.ok) {
      fails += 1;
      seq = sequenceFor(seed + fails * 13);
      startRound();
      status.textContent = t('task.fail');
      return;
    }
    arrows[progress]?.classList.add('done');
    progress = r.progress;
    if (r.done) finish(true);
  };
  document.addEventListener('keydown', onKey);

  const stop = (): void => {
    finished = true;
    document.removeEventListener('keydown', onKey);
    clearTimers();
    hide();
  };

  const finish = (solved: boolean): void => {
    if (finished) return;
    stop();
    onDone({ solved, fails });
  };

  startRound();
  return {
    hide: () => {
      if (!finished) stop();
    },
  };
}
