import type { HeroLook } from '../core/hero';
import type { HeroClass } from '../core/types';
import { t } from '../i18n';
import type { Stage } from '../render/stage';
import { compass, type Vec2 } from '../render/walkLogic';
import type { Wilds } from '../render/wilds';
import { SPAWN } from '../world/gen';
import { worldTick } from '../world/tick';
import { button, el, ICON_COLORS, ICONS, layer, pixelIcon } from './dom';
import { createInput } from './walkMode';
import { createTouchControls, TOUCH_EVENT, touchControlsOn, type TouchControls } from './touchControls';

export interface WorldCallbacks {
  onTalk(): void;
  onGate(): void;
  onSkills(): void;
  onSettings(): void;
  isBlocked(): boolean;
}

export interface WorldMode {
  start(o: { seed: number; hero: { cls: HeroClass; look: HeroLook }; at?: Vec2 }): void;
  stop(): void;
  setMission(gate: Vec2 | null): void;
  readonly seed: number;
  readonly gate: Vec2 | null;
  readonly pos: Vec2;
}

const VILLAGE: Vec2 = { x: 0, z: 0 };
/** Keyboard camera orbit speed, radians per second, held on Q (left) and R (right). */
const ORBIT_SPEED = 2.2;
/** Only nudge the compass DOM when the arrow moved this much (radians). */
const COMPASS_STEP = 0.02;
const TALK_KEYS = ['KeyE', 'Space'];

/** Drives the hero through the open world: keys, tick, hero and the HUD overlays. */
export function createWorldMode(root: HTMLElement, stage: Stage, wilds: Wilds, cb: WorldCallbacks): WorldMode {
  const input = createInput(window);
  let touch: TouchControls | null = null;
  /** The player switched touch controls in Settings while in the world: show or hide them at once. */
  const syncTouch = (): void => {
    if (!on) return;
    if (touchControlsOn() && !touch) touch = createTouchControls(root);
    else if (!touchControlsOn() && touch) {
      touch.dispose();
      touch = null;
    }
  };
  const cameraKeys = new Set<string>();
  const onCameraKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'KeyQ' || e.code === 'KeyR') cameraKeys.add(e.code);
  };
  const onCameraKeyUp = (e: KeyboardEvent): void => {
    cameraKeys.delete(e.code);
  };
  const clearCameraKeys = (): void => cameraKeys.clear();
  let on = false;
  let seed = 0;
  let gate: Vec2 | null = null;
  let gateFired = false;
  let pos: Vec2 = { ...SPAWN };
  let heading = 0;
  let ui: ReturnType<typeof layer> | null = null;
  let prompt: HTMLElement | null = null;
  let promptShown = false;
  let arrow: HTMLElement | null = null;
  let label: HTMLElement | null = null;
  let hint: HTMLElement | null = null;
  let hintTimer = 0;
  let nearNpc = false;
  let compassAngle = NaN;
  let compassDist = -1;
  let compassName = '';
  let compassNear = false;

  const clearHint = (): void => {
    window.clearTimeout(hintTimer);
    hint?.remove();
    hint = null;
  };

  const clearUi = (): void => {
    clearHint();
    ui?.hide();
    ui = null;
    prompt = null;
    arrow = null;
    label = null;
    promptShown = false;
    compassAngle = NaN;
    compassDist = -1;
    compassName = '';
    compassNear = false;
  };

  const setPrompt = (show: boolean): void => {
    if (!prompt || show === promptShown) return;
    promptShown = show;
    prompt.style.display = show ? '' : 'none';
  };

  const updateCompass = (): void => {
    if (!arrow || !label) return;
    const target = gate ?? VILLAGE;
    const { angle, dist } = compass(pos, target, wilds.yaw);
    const rounded = Math.round(dist);
    const name = gate ? t('world.compass.gate') : t('world.compass.village');
    const turned = !(Math.abs(angle - compassAngle) < COMPASS_STEP);
    if (turned || rounded !== compassDist || name !== compassName) {
      arrow.style.transform = `rotate(${angle}rad)`;
      label.textContent = `${name} ${rounded} m`;
      compassAngle = angle;
      compassDist = rounded;
      compassName = name;
    }
    const near = !gate && dist < 3;
    const box = arrow.parentElement;
    if (box && near !== compassNear) {
      box.style.display = near ? 'none' : '';
      compassNear = near;
    }
  };

  /** Talking is edge-triggered and ignores auto-repeat, so holding E cannot re-open the dialog. */
  const onTalkKey = (e: KeyboardEvent): void => {
    if (!on || e.repeat || !TALK_KEYS.includes(e.code)) return;
    if (!nearNpc || cb.isBlocked()) return;
    cb.onTalk();
  };

  stage.onFrame((_t, dt) => {
    if (!on) return;
    if (cb.isBlocked()) {
      // a key held while a panel opens must not keep the hero walking
      input.clear();
      touch?.read(); // drop a stale stick position or E tap
      setPrompt(false);
      return;
    }

    const k = input.read();
    let touchTap = false;
    if (touch) {
      const tc = touch.read();
      if (tc.dir.x !== 0 || tc.dir.z !== 0) k.dir = tc.dir;
      if (tc.interact) {
        k.interact = true;
        touchTap = true;
      }
    }
    const orbit = Number(cameraKeys.has('KeyQ')) - Number(cameraKeys.has('KeyR'));
    if (orbit !== 0) wilds.orbit(orbit * ORBIT_SPEED * dt);
    const out = worldTick({
      pos,
      heading,
      dir: k.dir,
      running: k.running,
      dt,
      yaw: wilds.yaw,
      blockers: wilds.blockers(),
      gate,
    });
    pos = out.pos;
    heading = out.heading;
    nearNpc = out.nearNpc;
    wilds.moveHero(pos, heading, out.moving);

    setPrompt(out.nearNpc);
    // touch has no physical keydown, so the E button talks here; keyboard uses onTalkKey
    if (touchTap && out.nearNpc) cb.onTalk();
    updateCompass();
    if (!on) return;
    if (out.atGate && !gateFired) {
      gateFired = true;
      cb.onGate();
    }
  });

  return {
    start(o) {
      input.clear();
      clearCameraKeys();
      window.removeEventListener('keydown', onTalkKey);
      window.addEventListener('keydown', onCameraKeyDown);
      window.addEventListener('keydown', onTalkKey);
      window.addEventListener('keyup', onCameraKeyUp);
      window.addEventListener('blur', clearCameraKeys);
      seed = o.seed;
      pos = o.at ? { ...o.at } : { ...SPAWN };
      heading = 0;
      gate = null;
      gateFired = false;
      nearNpc = false;
      on = true;
      touch = touchControlsOn() ? createTouchControls(root) : null;
      window.addEventListener(TOUCH_EVENT, syncTouch);
      clearUi();

      ui = layer(root, 'hud world-ui');
      prompt = el('div', 'walk-prompt');
      prompt.append(el('span', 'key', 'E'), el('span', '', t('world.talk')));
      prompt.style.display = 'none';
      promptShown = false;

      const box = el('div', 'world-compass');
      arrow = el('div', 'world-compass-arrow');
      label = el('div', 'world-compass-label');
      box.append(arrow, label);

      const bar = el('div', 'world-bar');
      const gear = button('', cb.onSettings, 'icon gear');
      gear.title = t('settings.title');
      gear.setAttribute('aria-label', t('settings.title'));
      gear.appendChild(pixelIcon([...ICONS.gear], ICON_COLORS, 2));
      bar.append(button(t('skills.title'), cb.onSkills), gear);

      hint = el('div', 'walk-hint', t('world.hint'));
      ui.node.append(prompt, box, bar, hint);
      hintTimer = window.setTimeout(clearHint, 6000);

      wilds.show({ seed, hero: o.hero, at: pos });
      updateCompass();
    },

    stop() {
      gate = null;
      gateFired = false;
      nearNpc = false;
      if (!on) return;
      on = false;
      input.clear();
      window.removeEventListener(TOUCH_EVENT, syncTouch);
      touch?.dispose();
      touch = null;
      window.removeEventListener('keydown', onCameraKeyDown);
      window.removeEventListener('keydown', onTalkKey);
      window.removeEventListener('keyup', onCameraKeyUp);
      window.removeEventListener('blur', clearCameraKeys);
      clearCameraKeys();
      clearUi();
      wilds.hide();
    },

    setMission(next) {
      gate = next ? { ...next } : null;
      gateFired = false;
      wilds.setGate(gate);
    },

    get seed() {
      return seed;
    },

    get gate() {
      return gate;
    },

    get pos() {
      return pos;
    },
  };
}
