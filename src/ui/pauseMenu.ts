import { t } from '../i18n';
import { button, el, layer } from './dom';

export interface PauseOptions {
  onResume(): void;
  onSettings(): void;
  onExit(): void;
  onQuit(): void;
}

/**
 * Escape menu: continue, settings, leave to the title (start again) or close the game.
 * Escape resumes; S opens Settings; M goes to the title; Q quits.
 */
export function show(root: HTMLElement, o: PauseOptions): { hide(): void } {
  const { node, hide } = layer(root, 'center dim pause-layer');
  const panel = el('div', 'panel col pause-panel');

  panel.append(
    el('h2', '', t('pause.title')),
    el('p', 'muted', t('pause.hint')),
    button(t('pause.resume'), () => {
      hide();
      o.onResume();
    }, 'primary', 'Escape'),
    button(t('settings.title'), () => o.onSettings(), '', 'S'),
    button(t('pause.exit'), () => {
      hide();
      o.onExit();
    }, '', 'M'),
    button(t('pause.quit'), () => {
      hide();
      o.onQuit();
    }, 'danger', 'Q'),
  );

  node.appendChild(panel);
  return { hide };
}
