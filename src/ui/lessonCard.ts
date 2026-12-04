import { t } from '../i18n';
import { button, el, layer } from './dom';

/** One lesson as a block: plain sentence, the real-world tag and the fix. */
export function lessonBlock(lessonKey: string): HTMLElement {
  const box = el('div', 'skill');
  box.append(
    el('h3', '', t(`${lessonKey}.title`)),
    el('p', '', t(lessonKey)),
    el('p', '', ''),
  );
  const real = box.lastElementChild as HTMLElement;
  real.append(el('span', 'tag', `${t('realworld.tag')}: ${t(`${lessonKey}.real`)}`));
  box.append(el('p', '', `${t('spot.fix')}: ${t(`${lessonKey}.fix`)}`));
  return box;
}

export function show(
  root: HTMLElement,
  lessonKey: string,
  bonuses: string[],
  onNext: () => void,
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col');
  panel.append(el('h2', '', t('spot.reported')), lessonBlock(lessonKey));
  if (bonuses.length) panel.appendChild(el('p', 'tag', bonuses.join('   ')));
  panel.append(button(t('btn.next'), onNext, 'primary', 'Enter'));
  node.appendChild(panel);
  return { hide };
}
