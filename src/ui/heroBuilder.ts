import { createHero, type Hero, type HeroLook } from '../core/hero';
import type { HeroClass } from '../core/types';
import { t } from '../i18n';
import type { World } from '../render/rooms';
import { OUTFIT_COLORS, SKIN_TONES } from '../render/palette';
import { button, el } from './dom';

export interface HeroEditorOptions {
  world: World;
  /** Enter in the name field. */
  onSubmit(): void;
  onClass?(c: HeroClass): void;
}

export interface HeroEditor {
  /** Stable container: put it on a screen once, call refresh() after a language change. */
  node: HTMLElement;
  refresh(): void;
  hero(): Hero;
}

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** Hero in 20 seconds: name, class, two look picks. The 3D hero updates live. */
export function createHeroEditor(opts: HeroEditorOptions): HeroEditor {
  const node = el('div', 'panel col hero-editor');
  let name = '';
  let cls: HeroClass = 'scout';
  const look: HeroLook = { skin: 0, hair: 0, color: 0 };

  const preview = (): void => opts.world.showPreview(cls, look);

  let open = false;

  const render = (): void => {
    node.replaceChildren();

    // simple first: just the class, and a button that drops the rest down
    node.appendChild(el('h2', '', t('hero.classLabel')));
    const classes = el('div', 'classes');
    (['guardian', 'scout', 'analyst'] as HeroClass[]).forEach((c, i) => {
      const b = button('', () => {
        cls = c;
        opts.onClass?.(c);
        preview();
        render();
      }, c === cls ? 'active' : '', String(i + 1));
      b.append(el('span', '', t(`hero.class.${c}`)), el('small', '', t(`hero.class.${c}.desc`)));
      classes.appendChild(b);
    });
    node.appendChild(classes);

    const more = el('div', `editor-more${open ? ' open' : ''}`);
    const inner = el('div', 'editor-more-inner col');
    const toggle = button(t('hero.customize'), () => {
      open = !open;
      more.classList.toggle('open', open);
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (open) window.setTimeout(() => input.focus(), 260);
    }, `drop${open ? ' open' : ''}`, 'C');
    toggle.setAttribute('aria-expanded', String(open));
    node.appendChild(toggle);

    inner.appendChild(el('h3', '', t('hero.nameLabel')));
    const input = el('input');
    input.type = 'text';
    input.maxLength = 16;
    input.placeholder = 'Aru';
    input.value = name;
    input.addEventListener('input', () => (name = input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') opts.onSubmit();
    });
    inner.appendChild(input);

    const rows: Array<[keyof HeroLook, string, number[]]> = [
      ['skin', 'hero.look.skin', SKIN_TONES],
      ['color', 'hero.look.outfit', OUTFIT_COLORS],
    ];
    rows.forEach(([field, key, colors]) => {
      const row = el('div', 'swatches');
      row.appendChild(el('label', '', t(key)));
      colors.forEach((c, i) => {
        const s = el('button', `swatch${look[field] === i ? ' active' : ''}`);
        s.type = 'button';
        s.style.background = hex(c);
        s.setAttribute('aria-label', `${t(key)} ${i + 1}`);
        s.addEventListener('click', () => {
          look[field] = i;
          preview();
          render();
        });
        row.appendChild(s);
      });
      inner.appendChild(row);
    });
    more.appendChild(inner);
    node.appendChild(more);
  };
  preview();
  render();
  return {
    node,
    refresh: render,
    hero: () => createHero(name.trim() || 'Aru', cls, { ...look }),
  };
}
