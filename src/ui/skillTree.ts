import { CURSE_OF } from '../core/curses';
import type { Hero } from '../core/hero';
import { activeCombos, canLearn, SKILLS } from '../core/skills';
import { t } from '../i18n';
import { button, el, iconStat, layer } from './dom';

export interface SkillTreeOptions {
  getHero(): Hero;
  onLearn(id: string): void;
  onClose(): void;
}

/** Spellbook (AI magic) and Guard Runes (habits). Real terms only as small tags. */
export function show(root: HTMLElement, o: SkillTreeOptions): { refresh(): void; hide(): void } {
  const { node, hide } = layer(root, 'center dim');

  const card = (h: Hero, id: string): HTMLElement => {
    const s = SKILLS[id];
    const learned = h.skills.includes(id);
    const can = canLearn(h, id);
    const c = el('div', `skill${learned ? ' learned' : ''}${!learned && !can ? ' locked' : ''}`);
    c.appendChild(el('b', '', t(`skill.${id}`)));
    const cost = el('div', 'costs');
    if (s.kind === 'spell') cost.appendChild(iconStat('token', t('skills.castCost', { cost: s.tokenCost }), `${s.tokenCost}×`));
    else cost.appendChild(el('small', '', t('skills.free')));
    if (!learned) cost.appendChild(iconStat('star', t('skills.learnCost'), '1'));
    c.appendChild(cost);
    const missing = s.requires.filter((r) => !h.skills.includes(r)).map((r) => t(`skill.${r}`));
    if (!learned && missing.length) c.appendChild(el('small', '', t('skills.needs', { skills: missing.join(', ') })));
    if (!learned && h.level < s.minLevel) c.appendChild(el('small', '', t('skills.minLevel', { level: s.minLevel })));
    const curse = CURSE_OF[id];
    if (curse) c.appendChild(el('span', 'curse', t('skills.curse', { curse: t(`curse.${curse}`) })));
    if (learned) {
      c.appendChild(el('small', '', t('skills.learned')));
    } else {
      const b = button(t('btn.learn'), () => o.onLearn(id), can ? 'primary' : '');
      b.disabled = !can;
      c.appendChild(b);
    }
    return c;
  };

  const render = (): void => {
    const h = o.getHero();
    node.replaceChildren();
    const panel = el('div', 'panel col');
    const head = el('div', 'panel-head');
    const x = button('×', o.onClose, 'close');
    x.setAttribute('aria-label', t('btn.close'));
    head.append(el('h2', '', t('skills.title')), iconStat('star', t('skills.points', { points: h.skillPoints }), h.skillPoints), x);
    panel.append(head, el('p', 'tag', t('skills.how')));
    const ids = Object.keys(SKILLS);
    (
      [
        ['skills.spells', 'spell'],
        ['skills.runes', 'rune'],
      ] as const
    ).forEach(([key, kind]) => {
      panel.appendChild(el('h3', '', t(key)));
      const grid = el('div', 'skills-grid');
      ids.filter((id) => SKILLS[id].kind === kind).forEach((id) => grid.appendChild(card(h, id)));
      panel.appendChild(grid);
    });
    const combos = activeCombos(h);
    if (combos.length) {
      panel.appendChild(el('h3', '', t('skills.combos')));
      panel.appendChild(el('p', '', combos.map((c) => t(`combo.${c}`)).join(' · ')));
    }
    panel.appendChild(button(t('btn.close'), o.onClose, 'primary'));
    node.appendChild(panel);
  };
  render();
  node.addEventListener('click', (e) => {
    if (e.target === node) o.onClose();
  });
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') o.onClose();
  };
  window.addEventListener('keydown', onKey);
  return {
    refresh: render,
    hide: () => {
      window.removeEventListener('keydown', onKey);
      hide();
    },
  };
}
