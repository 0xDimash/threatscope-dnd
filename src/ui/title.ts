import type { Hero } from '../core/hero';
import type { Lang } from '../core/types';
import type { HeroClass } from '../core/types';
import { getLang, setLang, t } from '../i18n';
import type { World } from '../render/rooms';
import { play } from '../audio/sound';
import { button, el, ICON_COLORS, ICONS, layer, pixelIcon } from './dom';
import { createHeroEditor } from './heroBuilder';

export interface TitleHandle {
  hide(): void;
  /** Redraw after the text language was changed elsewhere (Settings). */
  refresh(): void;
}

export interface TitleOptions {
  lang: Lang;
  world: World;
  onLang(l: Lang): void;
  /** Play: start the mission with the hero that is set up on this screen. */
  onPlay(hero: Hero): void;
  onClass?(c: HeroClass): void;
  onSettings(): void;
  onIntro?(key: 'find' | 'fix' | 'level'): void;
}

/**
 * Title: the name, the hero editor (the 3D hero updates live beside it), Play and Settings.
 * The game explanation (FIND / FIX / LEVEL UP) hides behind a "?" button.
 */
export function show(root: HTMLElement, opts: TitleOptions): TitleHandle {
  const { node, hide: remove } = layer(root, 'title-layer');
  // poking the 3D hero (click it) gives a little chirp
  const onPoke = (): void => play('find');
  window.addEventListener('hero-poke', onPoke);
  const hide = (): void => {
    window.removeEventListener('hero-poke', onPoke);
    remove();
  };
  let lang = opts.lang;

  const editor = createHeroEditor({
    world: opts.world,
    onSubmit: () => opts.onPlay(editor.hero()),
    onClass: opts.onClass,
  });

  const render = (): void => {
    node.replaceChildren();

    const langs = el('div', 'langs title-langs');
    (['en', 'kk', 'ru'] as Lang[]).forEach((l) => {
      langs.appendChild(
        button(t(`lang.${l}`), () => {
          lang = l;
          setLang(l);
          opts.onLang(l);
          editor.refresh();
          render();
        }, l === lang ? 'active' : ''),
      );
    });

    const head = el('div', 'title-hero');
    const logo = el('img', 'title-logo');
    logo.src = `${import.meta.env.BASE_URL}logo/mark.svg`;
    logo.alt = '';
    head.append(logo, el('h1', 'title-name', t('title.name')), el('p', 'title-tagline', t('title.tagline')));

    const actions = el('div', 'row title-actions');
    // Settings is a small gear icon, so Play gets the room; its key (S) still works
    const gear = button('', opts.onSettings, 'gear-btn');
    gear.dataset.key = 'S';
    gear.title = t('settings.title');
    gear.setAttribute('aria-label', t('settings.title'));
    gear.appendChild(pixelIcon([...ICONS.gear], ICON_COLORS, 4));
    actions.append(button(t('btn.play'), () => opts.onPlay(editor.hero()), 'primary grow play-btn', 'Enter'), gear);

    const column = el('div', 'title-column col');
    column.append(head, editor.node, actions);

    const info = button('?', () => toggleInfo(), 'info-btn', 'I');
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

    node.append(langs, column, info);
  };
  render();
  return {
    hide,
    refresh() {
      lang = getLang();
      editor.refresh();
      render();
    },
  };
}
