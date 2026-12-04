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

/**
 * Title: the name, one short line, and the buttons (Quick Mission, Main character, Settings).
 * The game explanation (FIND / FIX / LEVEL UP) hides behind a "?" button.
 */
export function show(root: HTMLElement, opts: TitleOptions): TitleHandle {
  const { node, hide: remove } = layer(root, 'center title-layer');
  let lang = opts.lang;

  // The title drifts a little against the mouse. Cheap, and the screen feels alive.
  const onMove = (e: MouseEvent): void => {
    const x = (e.clientX / window.innerWidth - 0.5) * 2;
    const y = (e.clientY / window.innerHeight - 0.5) * 2;
    node.style.setProperty('--px', x.toFixed(3));
    node.style.setProperty('--py', y.toFixed(3));
  };
  window.addEventListener('mousemove', onMove);
  const hide = (): void => {
    window.removeEventListener('mousemove', onMove);
    remove();
  };

  const render = (): void => {
    node.replaceChildren();

    const langs = el('div', 'langs title-langs');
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

    const hero = el('div', 'title-hero');
    const icons = el('div', 'title-icons');
    (['find', 'fix', 'level'] as const).forEach((icon, i) => {
      const c = pixelIcon([...ICONS[icon]], ICON_COLORS, 5);
      c.style.setProperty('--i', String(i));
      icons.appendChild(c);
    });
    hero.append(icons, el('h1', 'title-name', t('title.name')), el('p', 'title-tagline', t('title.tagline')));

    const actions = el('div', 'actions title-actions');
    actions.append(
      button(t('title.quick'), opts.onQuick, 'primary', '1'),
      button(t('title.start'), opts.onNew, '', '2'),
      button(t('settings.title'), opts.onSettings, '', '3'),
    );

    const info = button('?', () => toggleInfo(), 'info-btn', '4');
    info.setAttribute('aria-label', t('title.info'));
    info.title = t('title.info');

    let panel: HTMLElement | null = null;
    const toggleInfo = (): void => {
      if (panel) {
        panel.remove();
        panel = null;
        info.classList.remove('open');
        return;
      }
      info.classList.add('open');
      panel = el('div', 'panel info-panel');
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
      panel.append(el('h2', '', t('title.info')), pics);
      node.appendChild(panel);
    };

    node.append(langs, hero, actions, info);
  };
  render();
  return { hide };
}
