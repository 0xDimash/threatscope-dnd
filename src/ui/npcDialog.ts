import { t } from '../i18n';
import { button, el, layer } from './dom';

export interface NpcDialogView {
  greeting: string;
  company?: { name: string; story: string; worry: string };
  note?: string;
}

export function show(
  root: HTMLElement,
  v: NpcDialogView,
  h: { onAccept(): void; onLeave(): void; onAsk?(question: string): Promise<string> },
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col npc-panel');
  panel.append(el('h2', '', t('npc.name')), el('p', '', v.greeting));
  if (v.company) {
    panel.append(
      el('h3', '', `${t('contract.company')}: ${v.company.name}`),
      el('p', '', v.company.story),
      el('p', 'muted', `${t('contract.worry')}: ${v.company.worry}`),
    );
  } else if (v.note) {
    panel.append(el('p', 'muted', v.note));
  }
  const ask = h.onAsk;
  let first: HTMLElement | null = null;
  if (ask) {
    const input = el('input');
    input.type = 'text';
    input.maxLength = 200;
    input.placeholder = t('npc.askPlaceholder');
    const reply = el('p', 'muted npc-reply', '');
    let asking = false;
    const send = async (): Promise<void> => {
      const question = input.value.trim();
      if (asking || !question) return;
      asking = true;
      input.disabled = true;
      askBtn.disabled = true;
      reply.textContent = t('npc.thinking');
      try {
        reply.textContent = await ask(question);
        reply.classList.remove('muted');
      } catch {
        reply.textContent = '';
      }
      asking = false;
      input.disabled = false;
      askBtn.disabled = false;
    };
    const askBtn = button(t('npc.ask'), () => void send(), 'primary');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void send();
    });
    input.style.flex = '1 1 12em';
    const chatRow = el('div', 'row npc-ask');
    chatRow.append(input, askBtn);
    panel.append(chatRow, reply);
    first = input;
  }
  const accept = button(t('contract.accept'), h.onAccept, 'primary');
  const row = el('div', 'row');
  row.append(accept, button(t('npc.leave'), h.onLeave));
  panel.appendChild(row);
  node.appendChild(panel);

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      h.onLeave();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  (first ?? accept).focus();

  return {
    hide() {
      window.removeEventListener('keydown', onKeyDown);
      hide();
    },
  };
}

export function showThinking(root: HTMLElement): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  node.appendChild(el('div', 'panel npc-panel', t('npc.thinking')));
  return { hide };
}
