import type { Lang } from '../core/types';
import { getLevel, setLevel, type Level } from '../board/level';
import { getLang, setLang, t } from '../i18n';
import { button, el, layer } from './dom';

const KEY = 'tsdnd.welcomed';

/** True until the player has pressed Start on the welcome screen once. */
export function isFirstRun(): boolean {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(KEY) !== '1';
  } catch {
    return true;
  }
}

function markSeen(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, '1');
  } catch {
    // shown again next time
  }
}

/**
 * The hello screen of a first visit: pick the language and the level, then go on to the title.
 * Both can be changed later in Settings.
 */
export function show(root: HTMLElement, o: { onLang?(l: Lang): void; onDone(): void }): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');

  const seg = <T extends string>(options: [T, string][], current: T, pick: (v: T) => void, label: string): HTMLElement => {
    const g = el('div', 'seg');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', label);
    for (const [v, text] of options) {
      const b = el('button', `seg-btn${v === current ? ' active' : ''}`, text);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(v === current));
      b.addEventListener('click', () => pick(v));
      g.appendChild(b);
    }
    return g;
  };

  const render = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel col welcome-panel');
    const level = getLevel();
    const start = button(t('welcome.start'), () => {
      markSeen();
      hide();
      o.onDone();
    }, 'primary', 'Enter');
    panel.append(
      el('h2', '', t('welcome.title')),
      el('p', 'muted', t('welcome.sub')),
      el('div', 'set-label', t('settings.textLang')),
      seg<Lang>([['en', t('lang.en')], ['kk', t('lang.kk')], ['ru', t('lang.ru')]], getLang(), (l) => {
        setLang(l);
        o.onLang?.(l);
        render();
      }, t('settings.textLang')),
      el('div', 'set-label', t('settings.level')),
      seg<Level>([['easy', t('settings.level.easy')], ['normal', t('settings.level.normal')]], level, (v) => {
        setLevel(v);
        render();
      }, t('settings.level')),
      el('p', 'muted', t(level === 'easy' ? 'welcome.easyNote' : 'welcome.hardNote')),
      start,
    );
    node.appendChild(panel);
    start.focus();
  };
  render();
  return { hide };
}
