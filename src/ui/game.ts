import { createAi, type Ai } from '../ai/roles';
import { getBridge } from '../bridge';
import { dispatch, type GameState } from '../core/game';
import { CATALOG } from '../core/dungeon';
import { rollD20 } from '../core/dice';
import { createHero } from '../core/hero';
import { quickMission } from '../core/quick';
import { addXp } from '../core/progression';
import { castSpell, CURE_RUNE, CURSE_OF } from '../core/curses';
import { rankForLevel } from '../core/progression';
import * as voice from '../audio/voice';
import { buildFacts } from '../core/lens';
import { learn } from '../core/skills';
import { ROOM_ORDER, type Lang } from '../core/types';
import { getLang, setLang, t } from '../i18n';
import { loadFonts } from '../i18n/fonts';
import { createDice, type Dice } from '../render/dice';
import { watchFrameTime } from './qualityControl';
import { createWorld, type World } from '../render/rooms';
import { createCastle, type Castle } from '../render/castle';
import { hideLens, highlightRooms, showLens } from '../render/lens';
import { createStage, type Stage } from '../render/stage';
import '../styles/ui.css';
import * as auction from './auction';
import * as bossScreen from './bossScreen';
import * as cipherScreen from './cipherScreen';
import * as contractScreen from './contract';
import * as endScreen from './endScreen';
import * as heroBuilder from './heroBuilder';
import * as hud from './hud';
import * as lensPanel from './lensPanel';
import * as lessonCard from './lessonCard';
import * as settingsScreen from './settings';
import * as skillTree from './skillTree';
import * as titleScreen from './title';
import { el } from './dom';
import { createWalkMode, isWalkEnabled, type WalkMode } from './walkMode';

type Handle = { hide(): void };

/**
 * Wires the whole flow: Title, language, hero builder, contract, 4 rooms, boss, end screen.
 * The core decides every number; the screens and the 3D scene only show it.
 */
export function startGame(root: HTMLElement, onlineAi: Ai): void {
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
  let dice: Dice;
  let state: GameState = emptyState();
  let quick = false;
  let busy = false;
  let lensOpen = false;
  let critRoll = false;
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
  /** Recorded voice line (default on, Settings can turn it off). With voice off, `fallback` falls back to the text Oracle. */
  const speak = (id: string, queue = false, fallback?: string): void => {
    if (voice.isVoiceOn()) void voice.play(id, { queue });
    else if (fallback) say(fallback);
  };
  let lensIntroDone = false;
  const sync = (): void => hudApi?.update(state);

  // ---- screens in order -------------------------------------------------------------

  function toTitle(): void {
    clear();
    walk.stop();
    world.hideAll();
    state = emptyState();
    quick = false;
    voice.stop();
    lensIntroDone = false;
    titleScreen.show(ui, {
      lang: lang(),
      onLang: (l) => setLang(l),
      onNew: toHero,
      onQuick: startQuick,
      onSettings: openSettings,
      onIntro: (k) => speak(`orc_intro_${k}`),
    });
  }

  function toHero(): void {
    clear();
    speak('orc_welcome');
    heroBuilder.show(ui, {
      world,
      onBack: toTitle,
      onClass: (c) => speak(`orc_class_${c}`),
      onPlay: (hero) => {
        state = { ...state, hero };
        speak('orc_hero_ready');
        void toContract();
      },
    });
  }

  async function toContract(): Promise<void> {
    clear();
    world.hideAll();
    const seed = Math.floor(Math.random() * 100000);
    const contract = await ai().contract(lang(), seed);
    speak('orc_contract_new');
    contractScreen.show(ui, contract, () => {
      speak('orc_contract_accept');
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
    void toContract();
  }

  function enterDungeon(): void {
    clear();
    hudApi = hud.show(ui, { onRoll: () => void roll(), onNext: next, onSkills: openSkills, onLens: openLens, onSettings: openSettings });
    if (isWalkEnabled()) {
      world.hideAll();
      hudApi.setWalkMode(true);
      // one chamber per room the core actually visits, in its order
      const rooms = new Set(state.dungeon?.spots.map((s) => s.room));
      walk.start(ROOM_ORDER.filter((r) => r === 'reception' || rooms.has(r)), state.hero);
    } else {
      showRoomScene();
    }
    sync();
    speak('orc_room_reception', true, 'start');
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

    await dice.roll();
    hudApi.showDice(rolled, rolled === 20 ? 'crit' : found ? '' : 'fail');
    critRoll = rolled === 20;
    if (rolled === 20) speak('orc_crit_success');
    else if (rolled === 1) speak('orc_crit_fail');
    else if (!found) speak('orc_nothing');
    await sleep(900);
    hudApi.clearDice();
    dice.hide();

    state = after;
    busy = false;
    hudApi.setBusy(false);
    sync();
    if (found) {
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
    speak('brk_offer', true);
    critRoll = false;
    const panel = auction.show(ui, {
      lessonKey,
      gold,
      onReport: () => {
        panel.hide();
        const before = state.hero;
        state = dispatch(state, { type: 'report', uid }, Math.random);
        showRoomScene();
        sync();
        const leveled = state.hero.level > before.level;
        if (leveled) hudApi?.toast(t('hud.level', { level: state.hero.level }));
        const card = lessonCard.show(
          ui,
          lessonKey,
          [t('spot.xp', { xp: 40 }), t('spot.trust', { trust: 10 })],
          () => {
            card.hide();
            if (state.hero.skillPoints > 0) hudApi?.toast(t('hud.skillPoint'));
            speak('orc_reported', false, 'reported');
            if (leveled) speak('orc_levelup', true);
          },
        );
      },
      onSell: () => {
        panel.hide();
        state = dispatch(state, { type: 'sell', uid }, Math.random);
        showRoomScene();
        sync();
        hudApi?.toast(t('spot.sold'));
        speak('brk_deal');
        speak('orc_sold', true, 'sold');
      },
    });
  }

  // ---- rooms, vault door, boss, end -------------------------------------------------

  function next(): void {
    if (busy || !state.dungeon) return;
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
    if (room && !(quick && room === 'vault')) speak(`orc_room_${room}`);
    if (!quick && room === 'vault') openCipher();
  }

  function openCipher(): void {
    speak('orc_cipher_start', true);
    const door = cipherScreen.show(ui, Math.floor(Math.random() * 1000), lang(), (solved) => {
      door.hide();
      if (solved) {
        speak('orc_cipher_open');
        state = { ...state, hero: addXp(state.hero, 20) };
        hudApi?.toast(t('spot.xp', { xp: 20 }));
        sync();
      }
    }, () => speak('orc_cipher_wrong'));
  }

  function toBoss(): void {
    if (!state.dungeon) return;
    walk.stop();
    hudApi?.hide();
    hudApi = null;
    clear();
    world.showBoss(state.hero);
    const dungeon = state.dungeon;
    if (voice.isVoiceOn()) {
      speak(dungeon.spots.some((s) => s.decision === 'sold') ? 'bh_intro_sold' : 'bh_intro');
      speak('orc_boss_algorithm', true);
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
          speak('bh_defeated');
          speak('orc_boss_won', true);
        } else {
          speak(r.hits.length > 1 ? 'bh_ricochet' : 'bh_hit');
          speak('orc_boss_lost', true);
        }
      },
    );
  }

  function toEnd(): void {
    clear();
    if (state.won) {
      speak('orc_end_won', true);
      speak(`orc_rank_${rankForLevel(state.hero.level) === 'dungeonMaster' ? 'dm' : rankForLevel(state.hero.level)}`, true);
    }
    speak('orc_habits_intro', true);
    speak('orc_outro_threatscope', true);
    endScreen.show(ui, state, () => {
      voice.stop();
      walk.stop();
      state = dispatch(state, { type: 'retry' }, Math.random);
      if (quick) startQuick();
      else void toContract();
    });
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
    showLens(stage, buildFacts(d));
    const panel = lensPanel.show(ui, {
      ai: ai(),
      lang: lang(),
      getDungeon: () => state.dungeon ?? d,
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
        try {
          state = { ...state, hero: learn(state.hero, id) };
        } catch {
          return;
        }
        speak('orc_skill_learned');
        if (CURSE_OF[id]) speak(`orc_curse_${CURSE_OF[id]}`, true);
        else if (Object.values(CURE_RUNE).includes(id)) speak('orc_curse_cured', true);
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
  });
  dice = createDice(stage);
  watchFrameTime(stage, ui);
  toTitle();
}

export type { Handle };
