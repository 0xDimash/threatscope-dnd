import { t } from '../i18n';
import { button, el, layer } from './dom';

export interface ContractView {
  name: string;
  story: string;
  worry: string;
}

export function show(root: HTMLElement, c: ContractView, onAccept: () => void): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col');
  panel.append(
    el('h2', '', t('contract.title')),
    el('h3', '', `${t('contract.company')}: ${c.name}`),
    el('p', '', c.story),
    el('p', 'muted', `${t('contract.worry')}: ${c.worry}`),
    button(t('contract.accept'), onAccept, 'primary', 'Enter'),
  );
  node.appendChild(panel);
  return { hide };
}
