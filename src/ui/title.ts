import type { Lang } from '../core/types';
import { setLang, t } from '../i18n';
import { button, el, ICON_COLORS, ICONS, layer, pixelIcon } from './dom';

export interface TitleHandle {
  hide(): void;
}

export interface TitleOptions {
  lang: Lang;
  onLang(l: Lang): void;
  onNew(): void;
  onQuick(): void;
  onSettings(): void;
  onIntro?(key: 'find' | 'fix' | 'level'): void;
}

/** Title: language, three pictures (FIND / FIX / LEVEL UP), Quick Mission above New Game. */
export function show(root: HTMLElement, opts: TitleOptions): TitleHandle {
  const { node, hide } = layer(root, 'center');
  let lang = opts.lang;

  const render = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel title-wrap');

    const langs = el('div', 'langs');
    (['en', 'kk', 'ru'] as Lang[]).forEach((l) => {
      langs.appendChild(
        button(t(`lang.${l}`), () => {
          lang = l;
          setLang(l);
          opts.onLang(l);
          render();
        }, l === lang ? 'active' : ''),
      );
    });

    const pics = el('div', 'three');
    (
      [
        ['find', 'intro.find'],
        ['fix', 'intro.fix'],
        ['level', 'intro.level'],
      ] as const
    ).forEach(([icon, key]) => {
      const pic = el('div', 'pic');
      pic.style.cursor = 'pointer';
      pic.addEventListener('click', () => opts.onIntro?.(icon));
      pic.appendChild(pixelIcon([...ICONS[icon]], ICON_COLORS));
      pic.appendChild(el('h3', '', t(`${key}.title`)));
      pic.appendChild(el('p', '', t(`${key}.text`)));
      pics.appendChild(pic);
    });

    const actions = el('div', 'actions');
    actions.appendChild(button(t('title.quick'), opts.onQuick, 'primary'));
    actions.appendChild(button(t('title.start'), opts.onNew));

    panel.append(
      langs,
      el('h1', '', t('title.name')),
      el('p', 'tagline', t('title.tagline')),
      pics,
      actions,
      button(t('settings.title'), opts.onSettings),
    );
    node.appendChild(panel);
  };
  render();
  return { hide };
}
