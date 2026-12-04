import { t } from '../i18n';
import { aiRun } from './aiRun';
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
  const lesson = lessonBlock(lessonKey);
  const bonusLine = bonuses.length ? el('p', 'tag', bonuses.join('   ')) : null;
  const run = aiRun(['ag.lesson.review', 'ag.lesson.teach', 'ag.lesson.score'], {
    parts: bonusLine ? [lesson, bonusLine] : [lesson],
  });
  panel.append(el('h2', '', t('spot.reported')), run.strip, lesson);
  if (bonusLine) panel.appendChild(bonusLine);
  panel.append(button(t('btn.next'), onNext, 'primary', 'Enter'));
  node.appendChild(panel);
  return { hide: () => (run.stop(), hide()) };
}
