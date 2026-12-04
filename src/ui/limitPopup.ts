import { play } from '../audio/sound';
import { t } from '../i18n';
import { button, el, layer } from './dom';

/**
 * The AI chat boxes (Ask the Lens, Ask Mira) are limited: the first message goes through,
 * every message after it shows the "limit reached" pop-up with a subscription offer.
 * The count lives in memory only, so a page reload starts fresh.
 */
export const FREE_MESSAGES = 1;

let used = 0;

/** Spend one AI message. False means the free messages are used up and the pop-up should show. */
export function takeMessage(): boolean {
  if (used >= FREE_MESSAGES) return false;
  used += 1;
  return true;
}

/** For tests and for a "new session" reset. */
export function resetMessages(): void {
  used = 0;
}

export function show(root: HTMLElement): { hide(): void } {
  // the chat input is still focused: let go of it, so Enter and Escape reach the pop-up
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  play('gateLocked');

  const { node, hide } = layer(root, 'center dim limit-layer');
  const panel = el('div', 'panel col limit-panel');
  panel.setAttribute('role', 'alertdialog');
  node.appendChild(panel);
  node.addEventListener('click', (e) => {
    if (e.target === node) hide();
  });
  const later = button(t('limit.later'), hide, 'limit-later', 'Escape');

  /** The "Enter API key" screen. Whatever is typed is thrown away, and the answer is always the same. */
  const keyScreen = (): void => {
    panel.setAttribute('aria-label', t('limit.key.title'));
    const input = el('input');
    input.type = 'password';
    input.autocomplete = 'off';
    input.placeholder = t('limit.key.placeholder');
    input.setAttribute('aria-label', t('limit.key.placeholder'));
    const status = el('p', 'limit-note', '');
    let checking = false;
    const submit = (): void => {
      if (checking || !input.value.trim()) return;
      checking = true;
      input.value = ''; // never kept, never sent
      input.disabled = true;
      activate.disabled = true;
      status.className = 'limit-note';
      status.textContent = t('limit.key.checking');
      window.setTimeout(() => {
        if (!node.isConnected) return;
        checking = false;
        input.disabled = false;
        activate.disabled = false;
        status.className = 'limit-note bad';
        status.textContent = t('limit.key.failed');
        play('gateLocked');
        input.focus();
      }, 1300);
    };
    const activate = button(t('limit.key.activate'), submit, 'primary gold limit-buy', 'Enter');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    panel.replaceChildren(
      el('h2', 'limit-title', t('limit.key.title')),
      el('p', '', t('limit.key.hint')),
      input,
      activate,
      status,
      later,
    );
    input.focus();
  };

  const meter = el('div', 'limit-meter');
  meter.append(el('span', 'limit-meter-bar'), el('b', '', t('limit.meter', { n: 0, total: FREE_MESSAGES })));
  const buy = button(t('limit.buy'), keyScreen, 'primary gold limit-buy', 'Enter');
  panel.setAttribute('aria-label', t('limit.title'));
  panel.append(el('h2', 'limit-title', t('limit.title')), meter, el('p', '', t('limit.text')), buy, later);
  buy.focus();
  return { hide };
}
