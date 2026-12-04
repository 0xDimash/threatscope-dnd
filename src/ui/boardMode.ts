import type { Music } from '../audio/music';
import { play } from '../audio/sound';
import { HOP, hopDelay, phase } from '../board/beat';
import { getLevel, getSyncRhythm } from '../board/level';
import { createSyncGrid, type SyncGrid } from '../board/sync';
import type { BoardStats } from '../board/breach';
import { generateBoard, MAX_MARKS, same, type Board, type Dir } from '../board/board';
import { createBoardGame, type BoardGame } from '../board/game';
import { MAX_ALARM, MAX_HP } from '../board/rules';
import type { HeroLook } from '../core/hero';
import type { HeroClass } from '../core/types';
import { t } from '../i18n';
import { cellToWorld, type BoardView } from '../render/board';
import type { Stage } from '../render/stage';
import { boardPadOn, boardSwipeOn, TOUCH_EVENT, touchControlsOn } from './touchControls';
import { button, el, ICON_COLORS, ICONS, layer, pixelIcon } from './dom';

export interface BoardCallbacks {
  onTalk(): void;
  onGate(): void;
  onSkills(): void;
  onSettings(): void;
  isBlocked(): boolean;
}

export interface BoardMode {
  start(o: { seed: number; hero: { cls: HeroClass; look: HeroLook }; alarm?: number }): void;
  stop(): void;
  setMission(marks: number | null): void;
  /** Best streak, alarm and HP lost since this mission started, for the gate roll. */
  stats(): BoardStats;
  /** Where the gate stands in the scene (x, z), or null before a board exists. */
  gatePoint(): { x: number; z: number } | null;
  readonly active: boolean;
  readonly hasMission: boolean;
}

const TALK_KEYS = ['KeyE', 'Space'];
/** Pixels a pointer must travel before it counts as a swipe. */
const SWIPE_MIN = 24;
/** Seconds a patrol token takes to slide one square. */
const PATROL_GLIDE = 0.45;
const HINT_MS = 6000;
const JUDGE_MS = 1200;
/** Only rewrite the compass when it turned this much (radians). */
const COMPASS_STEP = 0.02;

/** Seconds a hop takes when there is no beat to land on. */
const EASY_HOP = 0.18;

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

export function dirForKey(code: string): Dir | null {
  return KEYS[code] ?? null;
}

/** A swipe needs more than SWIPE_MIN px on one axis; the larger axis wins. */
export function swipeDir(dx: number, dy: number): Dir | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < SWIPE_MIN && ay < SWIPE_MIN) return null;
  if (ax >= ay) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** Drives the rhythm board: hops, beat feedback, patrols and the HUD overlays. */
export function createBoardMode(
  root: HTMLElement,
  stage: Stage,
  view: BoardView,
  music: Music,
  cb: BoardCallbacks,
): BoardMode {
  let on = false;
  let board: Board | null = null;
  let game: BoardGame | null = null;
  let mission: number | null = null;
  let gateFired = false;
  let ui: ReturnType<typeof layer> | null = null;
  /** Alarm carried in from the last mission; the board core itself starts clean. */
  let startAlarm = 0;
  let hpLost = 0;
  let best = 0;
  /** Easy level: no rhythm. Read when a board starts. */
  let easy = false;
  /** The beat grid that follows the player (Sync level), else null: the music's beat is used. */
  let grid: SyncGrid | null = null;

  let ring: HTMLElement | null = null;
  let alarmBox: HTMLElement | null = null;
  let alarmFill: HTMLElement | null = null;
  let pips: HTMLElement[] = [];
  let judge: HTMLElement | null = null;
  let judgeTitle: HTMLElement | null = null;
  let judgeDetail: HTMLElement | null = null;
  let compassBox: HTMLElement | null = null;
  let compassArrow: HTMLElement | null = null;
  let compassLabel: HTMLElement | null = null;
  let prompt: HTMLElement | null = null;
  let hint: HTMLElement | null = null;

  let promptShown = false;
  let compassVisible = false;
  let compassAngle = NaN;
  let compassDist = -1;
  let hintTimer = 0;
  let judgeTimer = 0;

  let padCleanup: (() => void) | null = null;
  let swipeId: number | null = null;
  let swipeX = 0;
  let swipeY = 0;

  const clearHint = (): void => {
    window.clearTimeout(hintTimer);
    hint?.remove();
    hint = null;
  };

  const clearUi = (): void => {
    padCleanup?.();
    padCleanup = null;
    clearHint();
    window.clearTimeout(judgeTimer);
    ui?.hide();
    ui = null;
    ring = null;
    alarmBox = null;
    alarmFill = null;
    pips = [];
    judge = null;
    judgeTitle = null;
    judgeDetail = null;
    compassBox = null;
    compassArrow = null;
    compassLabel = null;
    prompt = null;
    promptShown = false;
    compassVisible = false;
    compassAngle = NaN;
    compassDist = -1;
  };

  const setPrompt = (show: boolean): void => {
    if (!prompt || show === promptShown) return;
    promptShown = show;
    prompt.style.display = show ? '' : 'none';
  };

  const showJudge = (text: string, cls = '', detail = ''): void => {
    if (!judge || !judgeTitle || !judgeDetail) return;
    judge.className = cls ? `board-judge ${cls}` : 'board-judge';
    judgeTitle.textContent = text;
    judgeDetail.textContent = detail;
    judgeDetail.style.display = detail ? '' : 'none';
    judge.style.display = '';
    window.clearTimeout(judgeTimer);
    judgeTimer = window.setTimeout(() => {
      if (judge) judge.style.display = 'none';
    }, JUDGE_MS);
  };

  /** Seconds until the next downbeat: every accepted hop lands on it, a late press moves at once. */
  const hopDuration = (now: number): number => {
    if (easy) return EASY_HOP;
    if (grid) return Math.max(0.12, Math.min(0.25, grid.hop * 0.35));
    const p = phase(now, music.t0);
    return hopDelay((p >= 0.5 ? p - 1 : p) * HOP);
  };

  /** The alarm the HUD and the gate roll see: the board run plus what the last mission left behind. */
  const alarmNow = (): number => game?.run.alarm ?? 0;

  const syncHud = (now: number): void => {
    if (!game) return;
    if (ring && !easy) {
      const p = grid ? grid.phase(now) : phase(now, music.t0);
      ring.style.transform = `scale(${1.18 - p * 0.28})`;
      ring.style.opacity = (0.95 - p * 0.5).toFixed(2);
    }

    const run = game.run;
    best = Math.max(best, run.best);
    const alarm = alarmNow();
    if (alarmFill) alarmFill.style.width = `${alarm}%`;
    alarmBox?.classList.toggle('hot', alarm >= 50);
    pips.forEach((pip, i) => pip.classList.toggle('on', i < run.hp));

    const target = game.target();
    if (compassBox && (target !== null) !== compassVisible) {
      compassVisible = target !== null;
      compassBox.style.display = compassVisible ? '' : 'none';
    }
    if (target && compassArrow && compassLabel) {
      const dx = target.x - game.hero.x;
      const dy = target.y - game.hero.y;
      const angle = Math.atan2(dy, dx) + Math.PI / 2;
      if (!(Math.abs(angle - compassAngle) < COMPASS_STEP)) {
        compassArrow.style.transform = `rotate(${angle}rad)`;
        compassAngle = angle;
      }
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist !== compassDist) {
        compassLabel.textContent = t('board.compass', { n: dist });
        compassDist = dist;
      }
    }

    setPrompt(game.nearNpc());
  };

  /** The game needs a real t0, which music.start() may set a moment after the call. */
  const ensureGame = (): void => {
    if (game || !board || !on || music.t0 <= 0) return;
    grid = !easy && getSyncRhythm() ? createSyncGrid(music.t0) : null;
    game = createBoardGame(board, music.t0, Math.random, easy, grid ?? undefined);
    // The last mission's alarm carries in, so trap saves start hotter too.
    game.run.alarm = startAlarm;
    if (mission !== null && mission > 0) {
      game.setMission(mission);
      view.setMission(game.board.marks.slice(0, mission), game.gateOpen);
    }
    view.setPatrols(game.patrols, 0);
  };

  const press = (dir: Dir): void => {
    if (!on || cb.isBlocked()) return;
    ensureGame();
    if (!game) return;

    const now = music.now();
    const wasOpen = game.gateOpen;
    const out = game.press(dir, now);
    if (out.type === 'ignored') return;

    if (out.type === 'miss' && out.save && !out.save.saved) hpLost += 1;

    if (out.type === 'hop') {
      view.hopTo(out.to, hopDuration(now));
      play('step');
      if (!easy) {
        view.flash(out.judgement);
        showJudge(out.judgement === 'perfect' ? t('board.perfect') : t('board.good'), out.judgement);
      }

      if (out.mark !== null) {
        view.markVisited(out.mark);
        const n = game.visited.slice(0, game.marks).filter(Boolean).length;
        showJudge(t('board.markFound', { n, total: game.marks }), easy ? 'good' : out.judgement);
      }
      if (game.gateOpen) view.setGateOpen(true);
      if (game.gateOpen && !wasOpen) play('gateOpen');

      if (out.atGate && !gateFired) {
        gateFired = true;
        cb.onGate();
        if (!on) return;
      } else if (game.marks > 0 && !game.gateOpen && same(out.to, game.board.gate)) {
        showJudge(t('board.gateLocked'), 'miss');
        play('gateLocked');
      }
    } else {
      view.stumble();
      play('bump');
      view.flash('miss');
      const detail = out.save
        ? t('board.save', {
            roll: out.save.roll,
            dc: out.save.dc,
            result: out.save.saved ? t('board.good') : t('board.miss'),
          })
        : '';
      showJudge(t('board.miss'), 'miss', detail);
      if (out.down) {
        view.setHero(game.hero);
        showJudge(t('board.down'), 'miss');
      }
    }

    music.setIntensity(game.run.streak, alarmNow());
    syncHud(now);
  };

  /** What Esc does: the game listens for it and opens the pause menu. */
  const pauseGame = (): void => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
  };

  const onKey = (e: KeyboardEvent): void => {
    if (!on || e.repeat || cb.isBlocked()) return;
    if (TALK_KEYS.includes(e.code)) {
      ensureGame();
      if (game?.nearNpc()) {
        e.preventDefault();
        cb.onTalk();
      }
      return;
    }
    const dir = dirForKey(e.code);
    if (!dir) return;
    e.preventDefault();
    press(dir);
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (!on || cb.isBlocked() || !e.isPrimary || !boardSwipeOn()) return;
    swipeId = e.pointerId;
    swipeX = e.clientX;
    swipeY = e.clientY;
  };

  /** One swipe is one step, taken the moment the finger has travelled far enough (no need to lift it). */
  const onPointerMove = (e: PointerEvent): void => {
    if (e.pointerId !== swipeId || !on || cb.isBlocked()) return;
    const dir = swipeDir(e.clientX - swipeX, e.clientY - swipeY);
    if (!dir) return;
    swipeId = null;
    press(dir);
  };

  const onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== swipeId) return;
    swipeId = null;
    if (!on || cb.isBlocked()) return;
    const dir = swipeDir(e.clientX - swipeX, e.clientY - swipeY);
    if (dir) press(dir);
  };

  const onPointerCancel = (e: PointerEvent): void => {
    if (e.pointerId === swipeId) swipeId = null;
  };

  const buildUi = (): void => {
    ui = layer(root, 'hud world-ui board-ui');

    const top = el('div', 'board-top');
    ring = el('div', 'board-ring');
    const meters = el('div', 'board-meters');
    const alarmRow = el('div', 'board-row');
    alarmBox = el('div', 'board-alarm');
    alarmFill = el('i');
    alarmBox.appendChild(alarmFill);
    alarmRow.append(el('span', 'board-label', t('board.alarm')), alarmBox);
    const hpRow = el('div', 'board-row');
    const hpBox = el('div', 'board-hp');
    pips = [];
    for (let i = 0; i < MAX_HP; i++) {
      const pip = el('span');
      hpBox.appendChild(pip);
      pips.push(pip);
    }
    hpRow.append(el('span', 'board-label', t('board.hp')), hpBox);
    meters.append(alarmRow, hpRow);
    if (easy) top.append(meters);
    else top.append(ring, meters);
    if (easy) meters.style.display = 'none';

    judge = el('div', 'board-judge');
    judge.style.display = 'none';
    judgeTitle = el('div', 'board-judge-title');
    judgeDetail = el('div', 'board-judge-detail');
    judgeDetail.style.display = 'none';
    judge.append(judgeTitle, judgeDetail);

    compassBox = el('div', 'board-compass');
    compassArrow = el('div', 'board-compass-arrow');
    compassLabel = el('div', 'board-compass-label');
    compassBox.append(compassArrow, compassLabel);
    compassBox.style.display = 'none';

    prompt = el('div', 'walk-prompt');
    prompt.append(el('span', 'key', 'E'), el('span', '', t('world.talk')));
    prompt.style.display = 'none';
    promptShown = false;

    const bar = el('div', 'world-bar');
    const gear = button('', cb.onSettings, 'icon gear');
    gear.title = t('settings.title');
    gear.setAttribute('aria-label', t('settings.title'));
    gear.appendChild(pixelIcon([...ICONS.gear], ICON_COLORS, 2));
    bar.append(button(t('skills.title'), cb.onSkills), gear);

    const pad = el('div', 'board-pad');
    // Settings > Touch controls: Auto follows the device, On and Off force the arrow pad
    // the other keys have buttons too: E talks, II opens the pause menu (same as Esc)
    const acts = el('div', 'board-acts');
    const talk = button('E', () => {
      if (!on || cb.isBlocked()) return;
      ensureGame();
      if (game?.nearNpc()) cb.onTalk();
    }, 'act-btn talk');
    talk.title = t('world.talk');
    talk.setAttribute('aria-label', t('world.talk'));
    const pauseBtn = button('II', pauseGame, 'act-btn');
    pauseBtn.title = t('pause.title');
    pauseBtn.setAttribute('aria-label', t('pause.title'));
    acts.append(pauseBtn, talk);
    const syncPad = (): void => {
      if (!pad.isConnected) return;
      pad.classList.toggle('shown', boardPadOn());
      acts.classList.toggle('shown', touchControlsOn());
    };
    pad.classList.toggle('shown', boardPadOn());
    acts.classList.toggle('shown', touchControlsOn());
    window.addEventListener(TOUCH_EVENT, syncPad);
    padCleanup = () => window.removeEventListener(TOUCH_EVENT, syncPad);
    const padButton = (dir: Dir, glyph: string, label: string): HTMLButtonElement => {
      const b = button(glyph, () => press(dir), `pad-btn ${dir}`);
      b.title = label;
      b.setAttribute('aria-label', label);
      return b;
    };
    pad.append(
      padButton('up', '↑', t('board.pad.up')),
      padButton('left', '←', t('board.pad.left')),
      padButton('down', '↓', t('board.pad.down')),
      padButton('right', '→', t('board.pad.right')),
    );

    hint = el('div', 'walk-hint', t(easy ? 'board.hintEasy' : getSyncRhythm() ? 'board.hintSync' : 'board.hint'));
    ui.node.append(top, judge, compassBox, prompt, bar, pad, acts, hint);
    hintTimer = window.setTimeout(clearHint, HINT_MS);
  };

  const stop = (): void => {
    on = false;
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    stage.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    swipeId = null;
    clearUi();
    game = null;
    board = null;
    mission = null;
    gateFired = false;
    view.hide();
    music.stop();
  };

  stage.onFrame(() => {
    if (!on || cb.isBlocked()) return;
    ensureGame();
    if (!game) return;

    const now = music.now();
    const events = game.advance(now);
    for (const ev of events) {
      view.flash('hit');
      if (ev.type === 'patrol') {
        hpLost += 1;
        showJudge(t('board.alarm'), 'miss');
      } else {
        view.setHero(game.hero);
        showJudge(t('board.down'), 'miss');
      }
    }
    if (events.length > 0) music.setIntensity(game.run.streak, alarmNow());

    view.setPatrols(game.patrols, PATROL_GLIDE);
    syncHud(now);
  });

  return {
    start(o) {
      if (on) stop();
      on = true;
      gateFired = false;
      mission = null;
      game = null;
      startAlarm = Math.max(0, Math.min(MAX_ALARM, Math.floor(o.alarm ?? 0)));
      hpLost = 0;
      best = 0;
      easy = getLevel() === 'easy';

      board = generateBoard(o.seed);
      view.show({ board, hero: o.hero });
      buildUi();

      window.addEventListener('keydown', onKey);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      stage.renderer.domElement.style.touchAction = 'none'; // so a finger swipe is not taken for a scroll
      window.addEventListener('pointercancel', onPointerCancel);
      stage.renderer.domElement.addEventListener('pointerdown', onPointerDown);

      music.start();
      music.setIntensity(0, 0);
      ensureGame();
      syncHud(music.now());
    },

    stop,

    setMission(marks) {
      mission = marks === null ? null : Math.max(0, Math.min(MAX_MARKS, marks));
      gateFired = false;
      if (!game) return;
      game.setMission(mission);
      const cells = mission !== null && mission > 0 ? game.board.marks.slice(0, mission) : null;
      view.setMission(cells, game.gateOpen);
      syncHud(music.now());
    },

    gatePoint() {
      return game ? cellToWorld(game.board.gate, game.board.size) : null;
    },

    stats() {
      return {
        best: Math.max(best, game?.run.best ?? 0),
        alarm: alarmNow(),
        hpLost,
      };
    },

    get active() {
      return on;
    },

    get hasMission() {
      return mission !== null && mission > 0;
    },
  };
}
