import type { Ai } from '../ai/roles';
import type { LensAnswer } from '../ai/schemas';
import { askLens } from '../core/lens';
import type { Dungeon } from '../core/dungeon';
import type { Lang, RoomId } from '../core/types';
import { t } from '../i18n';
import { aiRun, streamText } from './aiRun';
import * as limitPopup from './limitPopup';
import { button, el, layer } from './dom';

export interface LensPanelOptions {
  ai: Ai;
  lang: Lang;
  getDungeon(): Dungeon;
  /** Called with the rooms the answer points at, so the map can pulse them. */
  onAnswer(rooms: RoomId[]): void;
  onClose(): void;
}

const ROOM_WORD = /\b(reception|server|vault|network)\b/gi;

/** Offline answers can carry a raw room id; show the translated room name instead. */
export function localizeRooms(text: string): string {
  return text.replace(ROOM_WORD, (m) => t(`room.${m.toLowerCase()}`));
}

/** Ask the Lens: a 300-character question, the answer, and a Real world card (honest). */
export function show(root: HTMLElement, o: LensPanelOptions): { hide(): void } {
  const { node, hide } = layer(root, 'lens-layer');
  const panel = el('div', 'panel col lens-panel');
  const input = el('input');
  input.type = 'text';
  input.maxLength = 300;
  input.placeholder = t('lens.placeholder');
  const answer = el('p', 'lens-answer muted', '');
  const real = el('div', 'panel real-card');
  real.style.display = 'none';
  real.append(
    el('span', 'tag', t('realworld.tag')),
    el('p', '', t('realworld.lensText')),
    el('p', 'tag', t('realworld.nextStep')),
  );

  let asking = false;
  let run: ReturnType<typeof aiRun> | null = null;
  const send = async (): Promise<void> => {
    if (asking) return;
    if (!limitPopup.takeMessage()) {
      limitPopup.show(root);
      return;
    }
    asking = true;
    answer.textContent = t('lens.thinking');
    answer.classList.add('muted');
    run?.stop();
    run?.strip.remove();
    run = aiRun(['ag.lens.scan', 'ag.lens.arcs', 'ag.lens.write'], { hold: true });
    answer.before(run.strip);
    let result: LensAnswer;
    try {
      result = await askLens(o.ai, o.lang, o.getDungeon(), input.value);
    } catch {
      result = { text: t('lens.locked'), highlightRooms: [] };
    }
    run.finish();
    answer.classList.remove('muted');
    streamText(answer, localizeRooms(result.text));
    o.onAnswer(result.highlightRooms);
    asking = false;
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') void send();
  });

  const row = el('div', 'row');
  row.append(input, button(t('btn.send'), () => void send(), 'primary', 'Enter'));
  input.style.flex = '1 1 12em';
  const actions = el('div', 'row');
  actions.append(
    button(t('realworld.tag'), () => {
      real.style.display = real.style.display === 'none' ? 'block' : 'none';
    }),
    button(t('btn.close'), o.onClose, 'grow', 'Escape'),
  );
  panel.append(el('h2', '', t('lens.title')), row, answer, real, actions);
  node.appendChild(panel);
  window.setTimeout(() => input.focus(), 50);
  return { hide: () => (run?.stop(), hide()) };
}
