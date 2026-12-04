import type { BossResult, DefenseCard } from '../core/boss';
import { resolveBoss } from '../core/boss';
import type { Dungeon } from '../core/dungeon';
import { play } from '../audio/sound';
import { t } from '../i18n';
import { button, el, layer } from './dom';

const CARDS: DefenseCard[] = ['detect', 'block', 'fix', 'recover'];

/**
 * Boss: the bad hacker attacks. You build a response algorithm (detect, block, fix, recover)
 * from skill cards. The result is computed by the core (resolveBoss), the screen only shows it.
 */
export function show(
  root: HTMLElement,
  dungeon: Dungeon,
  onDone: (algorithm: DefenseCard[]) => void,
  onResult?: (r: BossResult) => void,
): { hide(): void } {
  const { node, hide } = layer(root, 'center');
  const chosen: DefenseCard[] = [];
  let finished = false;

  const renderBuild = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel col');
    panel.append(el('h2', '', t('boss.title')), el('p', '', t('boss.algorithm')));
    const slots = el('div', 'slots');
    for (let i = 0; i < CARDS.length; i++) {
      const c = chosen[i];
      const s = el('div', `slot${c ? ' filled' : ''}`, c ? t(`card.${c}`) : t('boss.slot', { n: i + 1 }));
      slots.appendChild(s);
    }
    panel.appendChild(slots);
    const cards = el('div', 'cards');
    CARDS.forEach((c, i) => {
      const b = button(t(`card.${c}`), () => {
        if (chosen.length < CARDS.length && !chosen.includes(c)) chosen.push(c);
        renderBuild();
      }, '', String(i + 1));
      b.disabled = chosen.includes(c);
      cards.appendChild(b);
    });
    panel.append(cards, el('p', 'muted', t('boss.tip')));
    const row = el('div', 'row');
    row.append(
      button(t('boss.clear'), () => {
        chosen.length = 0;
        renderBuild();
      }),
      (() => {
        const b = button(t('boss.play'), renderResult, 'primary grow', 'Enter');
        b.disabled = chosen.length < CARDS.length;
        return b;
      })(),
    );
    panel.appendChild(row);
    node.appendChild(panel);
  };

  const renderResult = (): void => {
    finished = true;
    const r = resolveBoss(dungeon, chosen);
    onResult?.(r);
    if (r.hits.length > 0) play('hit');
    node.replaceChildren();
    const panel = el('div', 'panel col');
    panel.appendChild(el('h2', '', r.victory ? t('boss.won') : t('boss.lost')));
    if (r.hits.length === 0) panel.appendChild(el('p', '', t('boss.noHits')));
    else {
      const ul = el('ul', 'hits');
      r.hits.forEach((h) => ul.appendChild(el('li', '', t('boss.hit', { room: t(`room.${h.room}`), damage: h.damage }))));
      panel.appendChild(ul);
    }
    panel.appendChild(el('p', '', `${t('hud.integrity')}: ${r.integrity}`));
    const bar = el('div', `bar${r.victory ? '' : ' bad'}`);
    const fill = el('i');
    fill.style.width = `${r.integrity}%`;
    bar.appendChild(fill);
    panel.append(bar, button(t('btn.next'), () => onDone([...chosen]), 'primary', 'Enter'));
    node.appendChild(panel);
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Backspace' || e.repeat || finished || chosen.length === 0) return;
    const layers = document.querySelectorAll('.layer:not(.hud):not(.world-ui)');
    if (layers[layers.length - 1] !== node) return;
    e.preventDefault();
    chosen.pop();
    renderBuild();
  };
  window.addEventListener('keydown', onKey);

  renderBuild();
  return {
    hide: () => {
      window.removeEventListener('keydown', onKey);
      hide();
    },
  };
}
