import { t } from '../i18n';
import { getQuality, setQuality } from '../render/quality';
import type { Stage } from '../render/stage';
import { button, el, layer } from './dom';

/** A Quality: High / Low switch. The Settings screen (Task 10) can embed this button. */
export function qualityButton(): HTMLButtonElement {
  const b = button('', () => {
    setQuality(getQuality() === 'high' ? 'low' : 'high');
    paint();
  });
  const paint = (): void => {
    b.textContent = `${t('settings.quality')}: ${t(`settings.quality.${getQuality()}`)}`;
  };
  paint();
  return b;
}

const ASKED_KEY = 'tsdnd.qualityAsked';
const FRAMES = 120;
const SLOW_MS = 33;

/**
 * First launch: if the first 120 frames average above 33 ms, ask once
 * "Switch to Low for smoother play?". Asked at most once per machine.
 */
export function watchFrameTime(stage: Stage, root: HTMLElement): void {
  try {
    if (localStorage.getItem(ASKED_KEY)) return;
  } catch {
    // storage unavailable: still ask, just not remembered
  }
  if (getQuality() === 'low') return;

  let frames = 0;
  let total = 0;
  let done = false;
  stage.onFrame((_t, dt) => {
    if (done) return;
    // the first frames include shader compilation; skip a few
    if (frames++ < 10) return;
    total += dt * 1000;
    if (frames - 10 < FRAMES) return;
    done = true;
    if (total / FRAMES > SLOW_MS) ask(root);
  });
}

function ask(root: HTMLElement): void {
  try {
    localStorage.setItem(ASKED_KEY, '1');
  } catch {
    // ignore
  }
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col');
  const row = el('div', 'row');
  row.append(
    button(t('quality.no'), hide),
    button(
      t('quality.yes'),
      () => {
        setQuality('low');
        hide();
      },
      'primary grow',
    ),
  );
  panel.append(el('h2', '', t('quality.suggest')), row);
  node.appendChild(panel);
}
