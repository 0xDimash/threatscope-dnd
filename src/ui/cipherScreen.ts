import type { Lang } from '../core/types';
import { t } from '../i18n';
import { checkCipherAnswer, cipherPuzzle } from './cipher';
import { button, el, layer } from './dom';

/** The vault door: decode the word (Дешифровка). The door opens when the answer matches. */
export function show(
  root: HTMLElement,
  seed: number,
  lang: Lang,
  onDone: (solved: boolean) => void,
  onWrong?: () => void,
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const puzzle = cipherPuzzle(seed);
  const panel = el('div', 'panel col');
  const word = el('h1', '', puzzle.cipher);
  word.style.letterSpacing = '0.3em';
  const input = el('input');
  input.type = 'text';
  input.placeholder = t('cipher.placeholder');
  input.autocomplete = 'off';
  const msg = el('p', 'muted', puzzle.hint(lang));

  const submit = (): void => {
    if (checkCipherAnswer(input.value, puzzle.answer)) {
      msg.textContent = t('cipher.open');
      window.setTimeout(() => onDone(true), 700);
    } else {
      msg.textContent = t('cipher.wrong');
      onWrong?.();
    }
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });

  const row = el('div', 'row');
  row.append(button(t('btn.skip'), () => onDone(false), '', 'Escape'), button(t('btn.send'), submit, 'primary grow', 'Enter'));
  panel.append(el('h2', '', t('cipher.title')), el('p', '', t('cipher.prompt')), word, input, msg, row);
  node.appendChild(panel);
  window.setTimeout(() => input.focus(), 50);
  return { hide };
}
