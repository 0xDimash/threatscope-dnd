import { fallbackNpc } from '../ai/fallback';
import { createAi, type Ai } from '../ai/roles';
import { getBridge } from '../bridge';
import { dispatch, type GameState } from '../core/game';
import { CATALOG } from '../core/dungeon';
import { play, startHum } from '../audio/sound';
import { rollD20 } from '../core/dice';
import { alarmAfter, breachBonus, breachRoll, modsFor } from '../board/breach';
import { ACCOUNT_SPOTS } from '../core/ricochet';
import { createHero } from '../core/hero';
import { quickMission } from '../core/quick';
import { addXp } from '../core/progression';
import { castSpell } from '../core/curses';
import { buildFacts } from '../core/lens';
import { learn } from '../core/skills';
import { ROOM_ORDER, type Lang, type RoomId } from '../core/types';
import { getLang, setLang, t } from '../i18n';
import { loadFonts } from '../i18n/fonts';
import { createDice, type Dice } from '../render/dice';
import { watchFrameTime } from './qualityControl';
import { createWorld, type World } from '../render/rooms';
import { createCastle, type Castle } from '../render/castle';
import { createWilds, type Wilds } from '../render/wilds';
import { createBoardView, type BoardView } from '../render/board';
import { createMusic, type Music } from '../audio/music';
import type { Vec2 } from '../render/walkLogic';
import { exitPoint, gatePlacement, NPC_POS } from '../world/gen';
import { hideLens, highlightRooms, showLens } from '../render/lens';
import { createStage, type Stage } from '../render/stage';
import '../styles/ui.css';
import * as auction from './auction';
import * as bossScreen from './bossScreen';
import * as breachScreen from './breachScreen';
import * as cipherScreen from './cipherScreen';
import * as contractScreen from './contract';
import * as endScreen from './endScreen';
import * as heroBuilder from './heroBuilder';
import * as npcDialog from './npcDialog';
import * as hud from './hud';
import * as lensPanel from './lensPanel';
import * as lessonCard from './lessonCard';
import * as settingsScreen from './settings';
import * as skillTree from './skillTree';
import * as titleScreen from './title';
import { el } from './dom';
import { createWalkMode, isWalkEnabled, type WalkMode } from './walkMode';
import { taskForRoom } from '../tasks/tasks';
import { showPhish, showSequence, showTiming } from './taskScreens';
import { runMode } from './flow';
import { createBoardMode, type BoardMode } from './boardMode';
import { createWorldMode, type WorldMode } from './worldMode';

type Handle = { hide(): void };

/**
 * Wires the whole flow: Title, language, hero builder, contract, 4 rooms, boss, end screen.
 * The core decides every number; the screens and the 3D scene only show it.
 */
export function startGame(root: HTMLElement, onlineAi: Ai): void {
  // browsers only allow sound after a click or key press
  const wake = (): void => startHum();
  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('keydown', wake, { once: true });
  const OFFLINE_KEY = 'tsdnd.offline';
  const offlineAi = createAi(null);
  let offline = false;
  try {
    offline = localStorage.getItem(OFFLINE_KEY) === '1';
  } catch {
    // storage unavailable: online (if a key exists)
  }
  const ai = (): Ai => (offline ? offlineAi : onlineAi);
  let settings: Handle | null = null;
  function openSettings(): void {
    if (settings) return;
    const mine: Handle = settingsScreen.show(ui, {
      bridge: getBridge(),
      offline,
      onOffline: (v) => {
        offline = v;
        try {
          localStorage.setItem(OFFLINE_KEY, v ? '1' : '0');
        } catch {
          // not remembered
        }
      },
      onClose: () => {
        mine.hide();
        if (settings === mine) settings = null;
      },
    });
    settings = mine;
  }
  document.getElementById('title')?.remove();
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const ui = el('div');
  ui.id = 'ui';
  root.appendChild(ui);

  let world: World;
  let castle: Castle;
  let walk: WalkMode;
  let wilds: Wilds;
  let worldMode: WorldMode;
  let boardView: BoardView;
  let boardMode: BoardMode;
  let music: Music;
  /** True while this run uses the open world (the village, the NPC and the gate). */
  let worldRun = false;
  /** True while the overworld is the rhythm board rather than the village. */
  let boardRun = false;
  let worldSeed = 0;
  let missions = 0;
  let talking = false;
  let lastGate: Vec2 | null = null;
  let dice: Dice;
  let state: GameState = emptyState();
  let quick = false;
  let busy = false;
  /** Rooms whose door task has been solved in this mission. */
  let unlocked = new Set<RoomId>();
  /** The chambers walk mode visits, in order; mirrors the walk route. */
  let walkRoute: RoomId[] = [];
  let lensOpen = false;
  let stage: Stage;
  let hudApi: hud.Hud | null = null;
  let tree: ReturnType<typeof skillTree.show> | null = null;
  const lang = (): Lang => getLang();

  function emptyState(): GameState {
    return { phase: 'title', hero: createHero('Aru', 'scout', { skin: 0, hair: 0, color: 0 }), dungeon: null, won: null, lessons: [] };
  }

  const clear = (): void => {
    settings = null;
    ui.replaceChildren();
  };
  const say = (event: string): void => {
    void ai().oracle(lang(), event).then((l) => hudApi?.say(l.text));
  };
  const sync = (): void => hudApi?.update(state);

  // ---- screens in order -------------------------------------------------------------

  function toTitle(): void {
    clear();
    walk.stop();
    worldMode.stop();
    boardMode.stop();
    worldRun = false;
    boardRun = false;
    talking = false;
    world.hideAll();
    state = emptyState();
    quick = false;
    titleScreen.show(ui, {
      lang: lang(),
      onLang: (l) => setLang(l),
      onNew: toHero,
      onQuick: startQuick,
      onSettings: openSettings,
    });
  }

  function toHero(): void {
    clear();
    heroBuilder.show(ui, {
      world,
      onBack: toTitle,
      onPlay: (hero) => {
        state = { ...state, hero };
        startRun();
      },
    });
  }

  async function toContract(): Promise<void> {
    clear();
    world.hideAll();
    const seed = Math.floor(Math.random() * 100000);
    const contract = await ai().contract(lang(), seed);
    contractScreen.show(ui, contract, () => {
      if (quick) {
        // Quick Mission: Dimash's ready-made state (Aru, 3 rooms, 3 weak spots).
        state = quickMission(lang());
        enterDungeon();
        return;
      }
      state = dispatch(
        { ...state, phase: 'contract' },
        { type: 'start', hero: state.hero, companyId: contract.companyId, catalogIds: contract.spots },
        Math.random,
      );
      enterDungeon();
    });
  }

  function startQuick(): void {
    quick = true;
    startRun();
  }

  /** Starts a run: the rhythm board, the old village, or, with walk mode off, the contract screen. */
  function startRun(): void {
    unlocked = new Set<RoomId>();
    const mode = runMode(isWalkEnabled());
    worldRun = mode !== 'rooms';
    boardRun = mode === 'board';
    if (!worldRun) {
      void toContract();
      return;
    }
    worldSeed = Math.floor(Math.random() * 2147483647);
    missions = 0;
    if (boardRun) enterBoard();
    else enterWorld();
  }

  // ---- the open world ---------------------------------------------------------------

  /** The board: a fresh 9 by 9 grid, the mission gone until Mira offers one. */
  function enterBoard(seed = worldSeed, alarm = 0): void {
    clear();
    world.hideAll();
    walk.stop();
    talking = false;
    boardMode.start({ seed, hero: state.hero, alarm });
  }

  function enterWorld(at?: Vec2): void {
    clear();
    world.hideAll();
    walk.stop();
    talking = false;
    worldMode.start({ seed: worldSeed, hero: state.hero, at });
  }

  /** A short toast over the world, like the HUD one. */
  function worldToast(text: string): void {
    const n = el('div', 'toast', text);
    ui.appendChild(n);
    window.setTimeout(() => n.remove(), 2400);
  }

  async function talkToNpc(): Promise<void> {
    if (talking) return;
    if (boardRun ? boardMode.hasMission : !!worldMode.gate) {
      worldToast(t('world.missionActive'));
      return;
    }
    talking = true;
    const thinking = npcDialog.showThinking(ui);
    let opened = false;
    try {
      const offer = await ai()
        .npc(lang(), Math.floor(Math.random() * 100000))
        .catch(() => fallbackNpc(lang(), 0));
      if (!worldRun || !talking) return;
      const dialog = npcDialog.show(
        ui,
        { greeting: offer.greeting, ...(quick ? { note: t('npc.quick') } : { company: offer.contract }) },
        {
          onAccept: () => {
            dialog.hide();
            talking = false;
            if (quick) {
              // Quick Mission: Dimash's ready-made state (Aru, 3 rooms, 3 weak spots).
              state = quickMission(lang());
            } else {
              state = dispatch(
                { ...state, phase: 'contract' },
                { type: 'start', hero: state.hero, companyId: offer.contract.companyId, catalogIds: offer.contract.spots },
                Math.random,
              );
            }
            missions += 1;
            if (boardRun) {
              const marks = Math.min(5, Math.max(3, state.dungeon?.spots.length ?? 3));
              boardMode.setMission(marks);
            } else {
              worldMode.setMission(gatePlacement(worldSeed + missions, NPC_POS));
            }
          },
          onAsk: (q) => ai().npcChat(lang(), q).then((l) => l.text),
          onLeave: () => {
            dialog.hide();
            talking = false;
          },
        },
      );
      opened = true;
    } finally {
      thinking.hide();
      if (!opened) talking = false;
    }
  }

  /** The hero walks into the gate: only this mission's dungeon gets built. */
  function enterGate(): void {
    if (boardRun) {
      const stats = boardMode.stats();
      const bonus = breachBonus(stats);
      const lines = breachScreen.bonusLines(stats, t);
      boardMode.stop();
      openBreach(bonus, lines);
      return;
    }
    // stop() clears the mission, so remember where the gate was for the way back
    lastGate = worldMode.gate;
    worldMode.stop();
    enterDungeon();
  }

  /** The board's result: bonus lines, one 3D d20, then the tier's tokens, XP and Alert. */
  function openBreach(bonus: number, lines: string[]): void {
    breachScreen.show(ui, {
      bonus,
      bonusLines: lines,
      roll: async () => {
        const x = Math.random();
        const rolled = breachRoll(() => x, bonus);
        play('roll');
        await dice.roll();
        return rolled.roll;
      },
      onDone: (r) => {
        dice.hide();
        const m = modsFor(r.tier);
        state = dispatch(
          state,
          { type: 'mods', mods: { tokens: m.tokens, xpMult: m.xpMult }, alert: m.alert },
          Math.random,
        );
        enterDungeon();
      },
    });
  }

  /** After the end screen: back outside the gate, the mission gone, the village far behind. */
  function backToWorld(alarm?: number): void {
    unlocked = new Set<RoomId>();
    if (boardRun) {
      enterBoard(worldSeed + missions, alarm);
      worldToast(t('board.back'));
      return;
    }
    const gate = lastGate;
    lastGate = null;
    worldMode.setMission(null);
    enterWorld(gate ? exitPoint(gate) : undefined);
    worldToast(t('world.back'));
  }

  function enterDungeon(): void {
    clear();
    // every mission starts with every door locked again
    unlocked = new Set<RoomId>();
    hudApi = hud.show(ui, { onRoll: () => void roll(), onNext: next, onSkills: openSkills, onLens: openLens, onSettings: openSettings });
    if (worldRun) {
      world.hideAll();
      hudApi.setWalkMode(true);
      // one chamber per room the core actually visits, in its order
      const rooms = new Set(state.dungeon?.spots.map((s) => s.room));
      walkRoute = ROOM_ORDER.filter((r) => r === 'reception' || rooms.has(r));
      walk.start(walkRoute, state.hero);
    } else {
      showRoomScene();
    }
    sync();
    say('start');
  }

  function showRoomScene(): void {
    const d = state.dungeon;
    if (!d) return;
    if (castle.active) {
      walk.refresh();
      return;
    }
    const spots = d.spots.filter((s) => s.room === d.room && s.found);
    world.showRoom(d.room, state.hero, spots);
  }

  // ---- roll / decide ----------------------------------------------------------------

  async function roll(): Promise<void> {
    const d = state.dungeon;
    if (busy || !d || !hudApi) return;
    if (!d.spots.some((s) => s.room === d.room && !s.found)) {
      hudApi.toast(t('dice.roomEmpty'));
      return;
    }
    busy = true;
    hudApi.setBusy(true);
    // One random number feeds the core; the d20 shown is read from the same number.
    const x = Math.random();
    const rolled = rollD20(() => x);
    const after = dispatch(state, { type: 'search' }, () => x);
    const found = after.dungeon?.spots.find((s, i) => s.found && !d.spots[i].found) ?? null;

    play('roll');
    await dice.roll();
    hudApi.showDice(rolled, rolled === 20 ? 'crit' : found ? '' : 'fail');
    await sleep(900);
    hudApi.clearDice();
    dice.hide();

    state = after;
    busy = false;
    hudApi.setBusy(false);
    sync();
    if (found) {
      play('find');
      showRoomScene();
      decide(found.uid, found.catalogId);
    } else {
      hudApi.toast(t('dice.nothing'));
    }
  }

  function decide(uid: string, catalogId: string): void {
    const lessonKey = CATALOG.find((c) => c.id === catalogId)?.lessonKey ?? '';
    const gold = (CATALOG.find((c) => c.id === catalogId)?.difficulty ?? 10) * 10;
    say('found');
    const panel = auction.show(ui, {
      lessonKey,
      gold,
      heir: ACCOUNT_SPOTS.has(catalogId),
      onReport: () => {
        panel.hide();
        const before = state.hero;
        state = dispatch(state, { type: 'report', uid }, Math.random);
        showRoomScene();
        sync();
        play('report');
        if (state.hero.level > before.level) {
          play('levelup');
          hudApi?.toast(t('hud.level', { level: state.hero.level }));
        }
        const card = lessonCard.show(
          ui,
          lessonKey,
          [t('spot.xp', { xp: 40 }), t('spot.trust', { trust: 10 })],
          () => {
            card.hide();
            if (state.hero.skillPoints > 0) hudApi?.toast(t('hud.skillPoint'));
            say('reported');
          },
        );
      },
      onSell: () => {
        panel.hide();
        state = dispatch(state, { type: 'sell', uid }, Math.random);
        showRoomScene();
        sync();
        play('sell');
        hudApi?.toast(t('spot.sold'));
        say('sold');
      },
    });
  }

  // ---- rooms, vault door, boss, end -------------------------------------------------

  const isUnlocked = (room: RoomId): boolean => unlocked.has(room) || (quick && room === 'vault');

  /** Opens the room's mini-task; solving it unlocks the exit door, a failure only raises Alert. */
  function openRoomTask(room: RoomId): void {
    // a pointer click on the HUD can reach the room behind an open task
    if (ui.querySelector('.layer:not(.hud)')) return;
    const seed = Math.floor(Math.random() * 1000);
    const done = (solved: boolean, fails: number): void => {
      if (fails > 0) {
        state = dispatch(state, { type: 'alert', n: fails }, Math.random);
        sync();
      }
      if (!solved) return;
      unlocked.add(room);
      play('find');
      hudApi?.toast(t('task.ok'));
      if (room === 'vault') {
        state = { ...state, hero: addXp(state.hero, 20) };
        hudApi?.toast(t('spot.xp', { xp: 20 }));
        sync();
      }
    };
    const kind = taskForRoom(room);
    if (kind === 'cipher') {
      const door = cipherScreen.show(ui, seed, lang(), (solved) => {
        door.hide();
        done(solved, 0);
      });
    } else if (kind === 'phish') {
      showPhish(ui, seed, (r) => done(r.solved, r.fails));
    } else if (kind === 'timing') {
      showTiming(ui, seed, (r) => done(r.solved, r.fails));
    } else {
      showSequence(ui, seed, (r) => done(r.solved, r.fails));
    }
  }

  function next(): void {
    if (busy || !state.dungeon) return;
    const current = state.dungeon.room;
    if (!isUnlocked(current)) {
      openRoomTask(current);
      return;
    }
    state = dispatch(state, { type: 'next' }, Math.random);
    if (state.phase === 'boss') return toBoss();
    const room = state.dungeon?.room;
    if (quick && room === 'vault') {
      // Quick Mission has no vault: pass straight through it.
      state = dispatch(state, { type: 'next' }, Math.random);
    }
    showRoomScene();
    sync();
    hudApi?.toast(t('dice.tokensRefilled'));
  }

  function toBoss(): void {
    if (!state.dungeon) return;
    walk.stop();
    hudApi?.hide();
    hudApi = null;
    clear();
    world.showBoss(state.hero);
    say('boss');
    const dungeon = state.dungeon;
    bossScreen.show(ui, dungeon, (algorithm) => {
      state = dispatch(state, { type: 'defend', algorithm }, Math.random);
      toEnd();
    });
  }

  function toEnd(): void {
    clear();
    endScreen.show(
      ui,
      state,
      () => {
        walk.stop();
        const won = state.won === true;
        const integrity = state.dungeon?.integrity ?? 100;
        state = dispatch(state, { type: 'retry' }, Math.random);
        if (worldRun) backToWorld(alarmAfter(won, integrity));
        else if (quick) startQuick();
        else void toContract();
      },
      worldRun ? t('end.backToVillage') : undefined,
    );
  }

  /** ThreatScope Lens: costs 1 Token (castSpell), shows risk and ricochet arcs, answers questions. */
  function openLens(): void {
    const d = state.dungeon;
    if (busy || lensOpen || !d || !hudApi) return;
    try {
      const cast = castSpell(state.hero, 'threatscope_lens', Math.random);
      state = { ...state, hero: cast.hero };
    } catch {
      hudApi.toast(t('lens.noTokens'));
      return;
    }
    lensOpen = true;
    hudApi.setBusy(true);
    hudApi.toast(t('lens.cost'));
    sync();
    world.hideAll();
    castle.suspend(true);
    showLens(stage, buildFacts(d));
    const panel = lensPanel.show(ui, {
      ai: ai(),
      lang: lang(),
      getDungeon: () => state.dungeon ?? d,
      onAnswer: (rooms) => highlightRooms(stage, rooms),
      onClose: () => {
        panel.hide();
        hideLens(stage);
        castle.suspend(false);
        lensOpen = false;
        hudApi?.setBusy(false);
        showRoomScene();
      },
    });
  }

  function openSkills(): void {
    if (tree) return;
    tree = skillTree.show(ui, {
      getHero: () => state.hero,
      onLearn: (id) => {
        try {
          state = { ...state, hero: learn(state.hero, id) };
        } catch {
          return;
        }
        sync();
        tree?.refresh();
      },
      onClose: () => {
        tree?.hide();
        tree = null;
      },
    });
  }

  const sleep = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms));

  // ---- boot -------------------------------------------------------------------------

  void loadFonts().catch(() => undefined);
  stage = createStage(canvas);
  world = createWorld(stage);
  castle = createCastle(stage);
  walk = createWalkMode(ui, stage, castle, () => state, {
    onSearch: () => void roll(),
    onDoor: () => next(),
    isBlocked: () => busy || lensOpen || settings !== null || !!ui.querySelector('.layer:not(.hud)'),
    canCross: (index) => {
      const room = walkRoute[index];
      return !room || isUnlocked(room);
    },
    onLocked: (index) => {
      const room = walkRoute[index];
      if (room) openRoomTask(room);
    },
  });
  wilds = createWilds(stage);
  worldMode = createWorldMode(ui, stage, wilds, {
    onTalk: () => void talkToNpc(),
    onGate: enterGate,
    onSkills: openSkills,
    onSettings: openSettings,
    isBlocked: () => busy || lensOpen || settings !== null || !!ui.querySelector('.layer:not(.hud)'),
  });
  music = createMusic();
  boardView = createBoardView(stage);
  boardMode = createBoardMode(ui, stage, boardView, music, {
    onTalk: () => void talkToNpc(),
    onGate: enterGate,
    onSkills: openSkills,
    onSettings: openSettings,
    isBlocked: () => busy || lensOpen || settings !== null || !!ui.querySelector('.layer:not(.hud)'),
  });
  dice = createDice(stage);
  watchFrameTime(stage, ui);
  toTitle();
}

export type { Handle };
