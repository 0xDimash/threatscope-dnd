import { fallbackNpc } from '../ai/fallback';
import { createAi, type Ai } from '../ai/roles';
import { dispatch, type GameState } from '../core/game';
import { CATALOG } from '../core/dungeon';
import { play, startHum } from '../audio/sound';
import { rollD20 } from '../core/dice';
import { alarmAfter, breachBonus, breachRoll, modsFor } from '../board/breach';
import { applyPlan, briefedBefore, markBriefed, planBonus, riskOf, type Plan } from '../board/briefing';
import { generateBoard } from '../board/board';
import { chooseDrill } from '../boss/drills';
import { getLevel } from '../board/level';
import { ACCOUNT_SPOTS } from '../core/ricochet';
import { createHero } from '../core/hero';
import { loadCareer, saveCareer } from '../core/career';
import { quickMission } from '../core/quick';
import type { Hero } from '../core/hero';
import { addXp, rankForLevel } from '../core/progression';
import { castSpell, CURE_RUNE, CURSE_OF } from '../core/curses';
import * as voice from '../audio/voice';
import { buildOverview } from '../core/threats';
import { activeCombos, learn } from '../core/skills';
import { ROOM_ORDER, type Lang, type RoomId } from '../core/types';
import { getLang, setLang, t } from '../i18n';
import { loadFonts } from '../i18n/fonts';
import { rollOverlay } from './diceRoll';
import { throughPortal, portalIn, type Origin } from './portal';
import { watchFrameTime } from './qualityControl';
import { createWorld, type World } from '../render/rooms';
import { createCastle, type Castle } from '../render/castle';
import { createWilds, type Wilds } from '../render/wilds';
import { createBoardView, type BoardView } from '../render/board';
import { createMusic, type Music } from '../audio/music';
import type { Vec2 } from '../render/walkLogic';
import { exitPoint, gatePlacement, NPC_POS } from '../world/gen';
import { fireLensArc, hideLens, highlightRooms, selectLensRoom, showLens } from '../render/lens';
import { createStage, worldToScreen, type Stage } from '../render/stage';
import '../styles/ui.css';
import * as auction from './auction';
import * as bossScreen from './bossScreen';
import * as breachScreen from './breachScreen';
import * as cipherScreen from './cipherScreen';
import * as contractScreen from './contract';
import * as endScreen from './endScreen';
import * as npcDialog from './npcDialog';
import * as pauseMenu from './pauseMenu';
import * as hud from './hud';
import * as lensPanel from './lensPanel';
import * as lessonCard from './lessonCard';
import * as settingsScreen from './settings';
import * as skillTree from './skillTree';
import { applyBonus, BONUS, takePending } from '../core/linkBonus';
import { LINK_BONUS_EVENT } from './links';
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
export function startGame(root: HTMLElement, _ai?: Ai, ready?: Promise<void>): void {
  // browsers only allow sound after a click or key press
  const wake = (): void => startHum();
  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('keydown', wake, { once: true });
  const offlineAi = createAi(null);
  const ai = (): Ai => offlineAi;
  let settings: Handle | null = null;
  let pause: Handle | null = null;
  let titleHandle: titleScreen.TitleHandle | null = null;
  function openSettings(): void {
    if (settings) return;
    const mine: Handle = settingsScreen.show(ui, {
      onLang: () => titleHandle?.refresh(),
      onClose: () => {
        mine.hide();
        if (settings === mine) settings = null;
      },
    });
    settings = mine;
  }

  /** Escape menu while a run is active. */
  function openPause(): void {
    if (pause) return;

    const mine: Handle = pauseMenu.show(ui, {
      onResume: () => {
        if (pause === mine) pause = null;
      },
      onSettings: () => openSettings(),
      onExit: () => {
        if (pause === mine) pause = null;
        toTitle();
      },
      onQuit: () => {
        if (pause === mine) pause = null;
        quitGame();
      },
    });
    pause = mine;
  }

  /** Closes the Electron window; a browser tab that refuses goes back to the title instead. */
  function quitGame(): void {
    window.close();
    window.setTimeout(() => {
      try {
        toTitle();
      } catch {
        // the page is already closing
      }
    }, 300);
  }
  document.getElementById('title')?.remove();
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  // main.ts may have made the container already, to show the welcome screen while this loaded
  const made = document.getElementById('ui');
  const ui: HTMLElement = made ?? el('div');
  if (!made) {
    ui.id = 'ui';
    root.appendChild(ui);
  }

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
  let state: GameState = emptyState();
  let quick = false;
  /** The hero picked on the title screen, kept for the Quick Mission's ready-made state. */
  let chosenHero: Hero | null = null;
  let busy = false;
  /** Rooms whose door task has been solved in this mission. */
  let unlocked = new Set<RoomId>();
  /** The chambers walk mode visits, in order; mirrors the walk route. */
  let walkRoute: RoomId[] = [];
  let lensOpen = false;
  let critRoll = false;
  let lensIntroDone = false;
  const lensStudied = new Set<string>();
  /** Opening one of our links pays a bonus: now when a hero is in play, else when the next one starts. */
  window.addEventListener(LINK_BONUS_EVENT, () => {
    if (!chosenHero) return;
    const n = takePending();
    if (n <= 0) return;
    state = { ...state, hero: applyBonus(state.hero, n) };
    hudApi?.toast(t('link.gained', { tokens: BONUS.tokens * n, gold: BONUS.gold * n }));
    sync();
  });
  let missionPlan: Plan = 'steady';
  // Escape opens the pause menu only during a run, and only when no other screen owns the key.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat || pause) return;
    if (document.querySelector('.layer:not(.hud):not(.world-ui)')) return;
    if (!worldRun && !boardRun && !state.dungeon) return;
    openPause();
  });
  let stage: Stage;
  let hudApi: hud.Hud | null = null;
  let tree: ReturnType<typeof skillTree.show> | null = null;
  const lang = (): Lang => getLang();

  function emptyState(): GameState {
    return { phase: 'title', hero: createHero('Aru', 'scout', { skin: 0, hair: 0, color: 0 }), dungeon: null, won: null, lessons: [] };
  }

  const clear = (): void => {
    titleHandle = null;
    settings = null;
    pause = null;
    ui.replaceChildren();
  };
  const say = (event: string): void => {
    void ai().oracle(lang(), event).then((l) => hudApi?.say(l.text));
  };
  /** Recorded voice line (default on, Settings can turn it off). With voice off, `fallback` falls back to the text Oracle. */
  const speak = (id: string, queue = false, fallback?: string): void => {
    if (voice.isVoiceOn()) void voice.play(id, { queue });
    else if (fallback) say(fallback);
  };
  /** Lines that should be heard once per session (rules, tips, greetings). */
  const heard = new Set<string>();
  const speakOnce = (id: string, queue = false): void => {
    if (heard.has(id)) return;
    heard.add(id);
    speak(id, queue);
  };
  const chance = (p: number): boolean => Math.random() < p;
  /** Idle chatter: after a quiet spell in a run the Oracle drops a hint. */
  let lastInput = Date.now();
  let lastIdle = 0;
  const touch = (): void => {
    lastInput = Date.now();
  };
  window.addEventListener('keydown', touch);
  window.addEventListener('pointerdown', touch);
  window.setInterval(() => {
    const now = Date.now();
    if (!voice.isVoiceOn() || voice.isPlaying() || document.hidden) return;
    if (!worldRun && !boardRun && !state.dungeon) return;
    if (pause || settings || busy || lensOpen || ui.querySelector('.layer:not(.hud):not(.world-ui)')) return;
    if (now - lastInput < 45000 || now - lastIdle < 90000) return;
    lastIdle = now;
    speak(`orc_idle_0${1 + Math.floor(Math.random() * 7)}`);
  }, 5000);
  /** Every change of the hero is written down, so it carries over between missions and reloads. */
  const sync = (): void => {
    hudApi?.update(state);
    if (chosenHero) saveCareer(state.hero);
  };

  // ---- screens in order -------------------------------------------------------------

  function toTitle(): void {
    clear();
    voice.stop();
    lensIntroDone = false;
    lensStudied.clear();
    walk.stop();
    worldMode.stop();
    boardMode.stop();
    worldRun = false;
    boardRun = false;
    talking = false;
    world.hideAll();
    state = emptyState();
    quick = false;
    titleHandle = titleScreen.show(ui, {
      lang: lang(),
      onLang: (l) => setLang(l),
      world,
      onClass: (c) => speak(`orc_class_${c}`),
      onPlay: (hero) => {
        chosenHero = hero;
        // the progress this class has earned before (level, XP, skills, tokens, gold) comes back
        state = { ...state, hero: loadCareer(hero, quickMission(lang()).hero) };
        // bonuses earned from links before this hero was in play
        const owed = takePending();
        if (owed > 0) state = { ...state, hero: applyBonus(state.hero, owed) };
        speakOnce('orc_welcome');
        speak('orc_hero_ready', true);
        startQuick();
      },
      onSettings: openSettings,
      onIntro: (k) => speak(`orc_intro_${k}`),
    });
  }

  async function toContract(): Promise<void> {
    clear();
    world.hideAll();
    const seed = Math.floor(Math.random() * 100000);
    const contract = await ai().contract(lang(), seed);
    speak('orc_contract_new');
    speakOnce('orc_contract_rules', true);
    contractScreen.show(ui, contract, () => {
      speak('orc_contract_accept');
      if (quick) {
        // Quick Mission: Dimash's ready-made state (Aru, 3 rooms, 3 weak spots).
        state = quickState();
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

  /** The ready-made Quick Mission, played by the hero set up on the title screen, with the progress it has earned. */
  function quickState(): GameState {
    const q = quickMission(lang());
    return { ...q, hero: chosenHero ? state.hero : q.hero };
  }

  function startQuick(): void {
    quick = true;
    startRun();
  }

  /** Starts a run: the rhythm board, the old village, or, with walk mode off, the contract screen. */
  function startRun(): void {
    unlocked = new Set<RoomId>();
    missionPlan = 'steady';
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
      const spots = quick ? [] : offer.contract.spots;
      const marks = quick ? 3 : Math.min(5, Math.max(3, spots.length));
      // Easy has no patrols, so it must not count them toward the risk.
      const patrols = getLevel() === 'easy' ? 0 : generateBoard(worldSeed + missions).patrols.length;
      const risk = riskOf(marks, patrols);
      const lessonKey = quick ? undefined : CATALOG.find((c) => c.id === spots[0])?.lessonKey;
      const lessonTitle = lessonKey ? t(`${lessonKey}.title`) : null;
      const firstTime = !briefedBefore();
      if (!worldRun || !talking) return;
      const dialog = npcDialog.show(
        ui,
        {
          greeting: offer.greeting,
          ...(quick ? { note: t('npc.quick') } : { company: offer.contract }),
          brief: { marks, risk, lessonTitle, firstTime },
        },
        {
          onAccept: (plan) => {
            missionPlan = plan;
            markBriefed();
            dialog.hide();
            talking = false;
            speak('orc_contract_accept');
            if (quick) {
              // Quick Mission: Dimash's ready-made state (Aru, 3 rooms, 3 weak spots).
              state = quickState();
            } else {
              state = dispatch(
                { ...state, phase: 'contract' },
                { type: 'start', hero: state.hero, companyId: offer.contract.companyId, catalogIds: offer.contract.spots },
                Math.random,
              );
            }
            missions += 1;
            if (boardRun) {
              const missionMarks = Math.min(5, Math.max(3, state.dungeon?.spots.length ?? 3));
              boardMode.setMission(missionMarks);
            } else {
              worldMode.setMission(gatePlacement(worldSeed + missions, NPC_POS));
            }
          },
          onLeave: () => {
            dialog.hide();
            talking = false;
          },
        },
      );
      opened = true;
      speak('orc_contract_new');
      if (firstTime) speakOnce('orc_contract_rules', true);
    } finally {
      thinking.hide();
      if (!opened) talking = false;
    }
  }

  /**
   * Change the screen behind the portal. A call that comes while another portal is working is ignored,
   * or with `wait` it is held until that one is done (so a quick press of Continue is never lost).
   */
  let warping = false;
  async function warp(change: () => void, from?: Origin | null, wait = false): Promise<void> {
    while (warping && wait) await sleep(60);
    if (warping) return;
    warping = true;
    try {
      await throughPortal(change, from);
    } finally {
      warping = false;
    }
  }

  /** Where the portal stands on the screen right now, so the glow can come out of it. */
  function portalOrigin(): Origin | null {
    if (!stage) return null;
    const at = boardRun ? boardMode.gatePoint() : worldMode.gate;
    return at ? worldToScreen(stage, at.x, 1, at.z) : null;
  }

  /** The hero walks into the gate: only this mission's dungeon gets built. */
  function enterGate(): void {
    if (warping) return;
    play('doorBoom'); // the gate swings shut behind the hero
    if (boardRun) {
      const stats = boardMode.stats();
      const bonus = breachBonus(stats) + planBonus(missionPlan);
      const lines = breachScreen.bonusLines(stats, t, missionPlan);
      void openBreach(bonus, lines, portalOrigin());
      return;
    }
    void warp(() => {
      // stop() clears the mission, so remember where the gate was for the way back
      lastGate = worldMode.gate;
      worldMode.stop();
      enterDungeon();
    }, portalOrigin());
  }

  /**
   * The board's result. We dive into a portal; while it swallows the screen the d20 rolls over it,
   * then the result screen is built behind it and the portal opens onto it.
   */
  async function openBreach(bonus: number, lines: string[], from: Origin | null): Promise<void> {
    if (warping) return;
    warping = true;
    const portal = portalIn(from);
    try {
      await portal.closed;
      boardMode.stop();
      const x = Math.random();
      const rolled = breachRoll(() => x, bonus);
      play('roll');
      await rollOverlay(ui, rolled.roll, rolled.roll === 20 ? 'crit' : rolled.roll === 1 ? 'fail' : '');
      breachScreen.show(ui, {
        bonus,
        bonusLines: lines,
        roll: async () => rolled.roll,
        onDone: (r) => {
          const m = applyPlan(modsFor(r.tier), missionPlan);
          state = dispatch(
            state,
            { type: 'mods', mods: { tokens: m.tokens, xpMult: m.xpMult }, alert: m.alert },
            Math.random,
          );
          void warp(() => enterDungeon(), null, true);
        },
      });
    } finally {
      await portal.open();
      warping = false;
    }
  }

  /** After the end screen: back outside the gate, the mission gone, the village far behind. */
  function backToWorld(alarm?: number): void {
    unlocked = new Set<RoomId>();
    missionPlan = 'steady';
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
    speak('orc_room_reception', true, 'start');
    speakOnce('orc_roll_prompt', true);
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
      speak('orc_room_clear');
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
    const landed = rollOverlay(ui, rolled, rolled === 20 ? 'crit' : found ? '' : 'fail');
    await landed;
    critRoll = rolled === 20;
    if (rolled === 20) speak('orc_crit_success');
    else if (rolled === 1) speak('orc_crit_fail');
    else if (!found) speak('orc_nothing');
    await sleep(500);

    state = after;
    busy = false;
    hudApi.setBusy(false);
    sync();
    if (state.hero.tokens === 0) speak('orc_no_tokens', true);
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
    speak(Math.random() < 0.7 ? 'orc_found' : 'orc_found_alt', critRoll, 'found');
    speakOnce('brk_hello', true);
    speak('brk_offer', true);
    critRoll = false;
    const panel = auction.show(ui, {
      lessonKey,
      gold,
      heir: ACCOUNT_SPOTS.has(catalogId),
      onReport: () => {
        panel.hide();
        if (chance(0.35)) speak('brk_refused');
        const before = state.hero;
        state = dispatch(state, { type: 'report', uid }, Math.random);
        showRoomScene();
        sync();
        play('report');
        const leveled = state.hero.level > before.level;
        if (leveled) {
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
            speak('orc_reported', false, 'reported');
            if (leveled) speak('orc_levelup', true);
            else if (chance(0.4)) speak('orc_trust_up', true);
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
        speak('brk_deal');
        speak('orc_sold', true, 'sold');
        speakOnce('orc_auction_warn', true);
        if (chance(0.4)) speak('orc_greed_up', true);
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
      speak('orc_cipher_start', true);
      let wrongs = 0;
      const door = cipherScreen.show(
        ui,
        seed,
        lang(),
        (solved) => {
          door.hide();
          if (solved) speak('orc_cipher_open');
          done(solved, 0);
        },
        () => speak(++wrongs % 2 === 0 ? 'orc_cipher_hint' : 'orc_cipher_wrong'),
      );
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
    play('doorBoom'); // the door closes behind us as we step into the next room
    const room = state.dungeon?.room;
    if (quick && room === 'vault') {
      // Quick Mission has no vault: pass straight through it.
      state = dispatch(state, { type: 'next' }, Math.random);
    }
    showRoomScene();
    sync();
    hudApi?.toast(t('dice.tokensRefilled'));
    if (room && !(quick && room === 'vault')) speak(`orc_room_${room}`);
    if (chance(0.4)) speak('orc_tokens_refill', true);
  }

  function toBoss(): void {
    if (!state.dungeon) return;
    play('bossDoor');
    walk.stop();
    hudApi?.hide();
    hudApi = null;
    clear();
    world.showBoss(state.hero);
    const dungeon = state.dungeon;
    if (voice.isVoiceOn()) {
      speak(dungeon.spots.some((s) => s.decision === 'sold') ? 'bh_intro_sold' : 'bh_intro');
      // That voice line explains the card-order drill; the other drills explain themselves on screen.
      if (chooseDrill(dungeon) === 'order') speak('orc_boss_algorithm', true);
      speakOnce('orc_boss_tip', true);
    } else say('boss');
    bossScreen.show(
      ui,
      dungeon,
      (algorithm) => {
        state = dispatch(state, { type: 'defend', algorithm }, Math.random);
        toEnd();
      },
      (r) => {
        if (r.victory && r.hits.length === 0) speak('orc_boss_no_hits');
        else if (r.victory) {
          speak(chance(0.3) ? 'bh_blocked' : 'bh_defeated');
          speak('orc_boss_won', true);
        } else {
          const BH_BY_ROOM: Record<string, string> = { reception: 'bh_phish', server: 'bh_malware', vault: 'bh_steal' };
          speak(r.hits.length > 1 ? 'bh_ricochet' : 'bh_hit');
          const first = BH_BY_ROOM[r.hits[0]?.room ?? ''];
          if (first) speak(first, true);
          if (r.hits.length > 1) speak('bh_spread', true);
          speak('orc_boss_lost', true);
        }
      },
    );
  }

  function toEnd(): void {
    clear();
    if (chosenHero) saveCareer(state.hero);
    if (state.won) {
      const rank = rankForLevel(state.hero.level);
      speak('orc_end_won', true);
      speak(`orc_rank_${rank === 'dungeonMaster' ? 'dm' : rank}`, true);
    }
    speak('orc_habits_intro', true);
    speak(`orc_habit_${1 + Math.floor(Math.random() * 5)}`, true);
    speak('orc_outro_threatscope', true);
    if (!state.won || chance(0.5)) speak('orc_outro_retry', true);
    endScreen.show(
      ui,
      state,
      () => {
        voice.stop();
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
      speak('lens_no_tokens');
      hudApi.toast(t('lens.noTokens'));
      return;
    }
    lensOpen = true;
    if (!lensIntroDone) {
      lensIntroDone = true;
      speak('orc_lens_unlock');
      speak('lens_ready', true);
    } else speak('lens_ready');
    hudApi.setBusy(true);
    hudApi.toast(t('lens.cost'));
    sync();
    world.hideAll();
    castle.suspend(true);
    showLens(stage, buildOverview(d));
    const panel = lensPanel.show(ui, {
      ai: ai(),
      lang: lang(),
      getDungeon: () => state.dungeon ?? d,
      studied: lensStudied,
      onStar: (n) => {
        state = { ...state, hero: addXp(state.hero, 15 * n) };
        hudApi?.toast(t('lens.starGain', { xp: 15 * n }));
        sync();
      },
      onSelect: (r) => selectLensRoom(stage, r),
      onFire: (r, sv) => fireLensArc(stage, r, sv),
      onAsk: () => speak('lens_thinking'),
      onAnswer: (rooms) => {
        highlightRooms(stage, rooms);
        speak(rooms.length ? 'lens_weakest_room' : 'lens_arcs');
      },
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
        const combosBefore = activeCombos(state.hero).length;
        try {
          state = { ...state, hero: learn(state.hero, id) };
        } catch {
          return;
        }
        speak('orc_skill_learned');
        if (CURSE_OF[id]) speak(`orc_curse_${CURSE_OF[id]}`, true);
        else if (Object.values(CURE_RUNE).includes(id)) speak('orc_curse_cured', true);
        if (activeCombos(state.hero).length > combosBefore) speak('orc_combo', true);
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
  watchFrameTime(stage, ui);
  // on a first visit the welcome screen (shown by main.ts while this loaded) comes first
  void (ready ?? Promise.resolve()).then(toTitle);
}

export type { Handle };
