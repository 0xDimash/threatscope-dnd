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
  h: { onAccept(): void; onLeave(): void },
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
  const row = el('div', 'row');
  row.append(button(t('contract.accept'), h.onAccept, 'primary'), button(t('npc.leave'), h.onLeave));
  panel.appendChild(row);
  node.appendChild(panel);
  return { hide };
}

export function showThinking(root: HTMLElement): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  node.appendChild(el('div', 'panel npc-panel', t('npc.thinking')));
  return { hide };
}
