import { rankForLevel } from '../core/progression';
import type { GameState } from '../core/game';
import { t } from '../i18n';
import { button, el, layer } from './dom';
import { lessonBlock } from './lessonCard';

export function show(root: HTMLElement, state: GameState, onRetry: () => void, retryLabel?: string): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col');
  const spots = state.dungeon?.spots ?? [];
  const reported = spots.filter((s) => s.decision === 'reported').length;
  const sold = spots.filter((s) => s.decision === 'sold').length;

  panel.append(
    el('h1', '', state.won ? t('end.won') : t('end.lost')),
    el('p', '', t('end.stats', { reported, sold })),
    el('p', 'tag', t('end.rank', { rank: t(`rank.${rankForLevel(state.hero.level)}`) })),
  );

  if (state.lessons.length) {
    panel.appendChild(el('h3', '', t('end.lesson')));
    const box = el('div', 'end-lessons');
    state.lessons.forEach((k) => box.appendChild(lessonBlock(k)));
    panel.appendChild(box);
  }

  panel.appendChild(el('h3', '', t('end.habits')));
  const ul = el('ul', 'end-habits');
  for (let i = 1; i <= 5; i++) ul.appendChild(el('li', '', t(`end.habit.${i}`)));
  panel.append(ul, el('p', 'muted', `${t('end.scope')} ${t('end.learnMore')}`), button(retryLabel ?? t('btn.retry'), onRetry, 'primary end-retry', 'Enter'));
  node.appendChild(panel);
  return { hide };
}
