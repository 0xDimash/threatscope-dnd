import { createHero, type Hero, type HeroLook } from '../core/hero';
import type { HeroClass } from '../core/types';
import { t } from '../i18n';
import type { World } from '../render/rooms';
import { OUTFIT_COLORS, SKIN_TONES } from '../render/palette';
import { button, el, layer } from './dom';

export interface HeroBuilderOptions {
  world: World;
  onPlay(hero: Hero): void;
  onBack(): void;
  onClass?(c: HeroClass): void;
}

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** Hero in 20 seconds: name, class, three look picks. The 3D hero updates live. */
export function show(root: HTMLElement, opts: HeroBuilderOptions): { hide(): void } {
  const { node, hide } = layer(root, 'builder');
  let name = '';
  let cls: HeroClass = 'scout';
  const look: HeroLook = { skin: 0, hair: 0, color: 0 };

  const preview = (): void => opts.world.showPreview(cls, look);
  const play = (): void => opts.onPlay(createHero(name.trim() || 'Aru', cls, { ...look }));

  const render = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel col');
    panel.appendChild(el('h2', '', t('hero.nameLabel')));
    const input = el('input');
    input.type = 'text';
    input.maxLength = 16;
    input.placeholder = 'Aru';
    input.value = name;
    input.addEventListener('input', () => (name = input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') play();
    });
    panel.appendChild(input);

    panel.appendChild(el('h3', '', t('hero.classLabel')));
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
    panel.appendChild(classes);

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
      panel.appendChild(row);
    });

    const actions = el('div', 'row');
    actions.append(
      button(t('btn.back'), opts.onBack, '', 'Escape'),
      button(t('btn.play'), play, 'primary grow', 'Enter'),
    );
    panel.appendChild(actions);
    node.appendChild(panel);
  };
  preview();
  render();
  return { hide };
}
