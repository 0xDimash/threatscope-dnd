import { t } from '../i18n';
import { aiRun, streamText } from './aiRun';
import { button, el, layer } from './dom';

export interface ContractView {
  name: string;
  story: string;
  worry: string;
}

export function show(root: HTMLElement, c: ContractView, onAccept: () => void): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col');
  const company = el('h3', '', `${t('contract.company')}: ${c.name}`);
  const story = el('p', '', '');
  story.style.minHeight = '4em';
  const worry = el('p', 'muted', `${t('contract.worry')}: ${c.worry}`);
  const accept = button(t('contract.accept'), onAccept, 'primary', 'Enter');
  const run = aiRun(['ag.contract.scribe', 'ag.contract.analyst', 'ag.contract.legal'], {
    parts: [company, worry, accept],
    onDone: () => streamText(story, c.story),
  });
  panel.append(el('h2', '', t('contract.title')), run.strip, company, story, worry, accept);
  node.appendChild(panel);
  return { hide: () => (run.stop(), hide()) };
}
