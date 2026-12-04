import type { Bridge } from '../bridge';
import type { Lang } from '../core/types';
import { isMuted, setMuted } from '../audio/sound';
import * as voice from '../audio/voice';
import { getLevel, setLevel } from '../board/level';
import { getLang, setLang, t } from '../i18n';
import { getRoundedVoxels, setRoundedVoxels } from '../render/look';
import { getQuality, setQuality } from '../render/quality';
import { getTheme, setTheme } from '../render/theme';
import { button, el, layer } from './dom';
import { getTouchScale, isTouchDevice, setTouchScale } from './touchControls';
import { isWalkEnabled, setWalkEnabled } from './walkMode';

export interface SettingsOptions {
  bridge: Bridge;
  offline: boolean;
  onOffline(offline: boolean): void;
  /** The text language was changed here: the screen behind should redraw. */
  onLang?(lang: Lang): void;
  onClose(): void;
}

/** True when the key lives in the Electron main process (the preload exposes window.bridge). */
const inElectron = (): boolean => typeof window !== 'undefined' && !!window.bridge;

type Tab = 'general' | 'audio' | 'graphics' | 'ai';
const TABS: Tab[] = ['general', 'audio', 'graphics', 'ai'];

/** One setting: label (and an optional note) on the left, the control on the right. */
function row(label: string, control: HTMLElement, note?: string): HTMLElement {
  const r = el('div', 'set-row');
  const text = el('div', 'set-text');
  text.appendChild(el('span', 'set-label', label));
  if (note) text.appendChild(el('small', 'set-note', note));
  r.append(text, control);
  return r;
}

/** An on/off switch. */
function toggle(on: boolean, label: string, onChange: (v: boolean) => void): HTMLButtonElement {
  const b = el('button', `switch${on ? ' on' : ''}`);
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.setAttribute('aria-label', label);
  b.append(el('i', 'knob'), el('span', 'switch-text', t(on ? 'settings.on' : 'settings.off')));
  b.addEventListener('click', () => onChange(!on));
  return b;
}

/** A row of choices, one active. */
function segmented<T extends string>(
  options: [T, string][],
  current: T,
  onPick: (v: T) => void,
  label: string,
): HTMLElement {
  const g = el('div', 'seg');
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', label);
  for (const [value, text] of options) {
    const b = el('button', `seg-btn${value === current ? ' active' : ''}`, text);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(value === current));
    b.addEventListener('click', () => onPick(value));
    g.appendChild(b);
  }
  return g;
}

/**
 * Settings, in tabs: General (language, theme, level), Audio, Graphics, AI.
 * The key is typed here, sent to the bridge and never shown or stored in the page.
 */
export function show(root: HTMLElement, o: SettingsOptions): { hide(): void } {
  const { node, hide: remove } = layer(root, 'center dim');
  let offline = o.offline;
  let tab: Tab = 'general';

  const status = el('p', 'tag set-status');
  const setStatus = (key: string): void => {
    status.textContent = t(key);
  };

  const refresh = async (): Promise<void> => {
    if (offline) return setStatus('settings.key.offline');
    const has = await o.bridge.hasKey().catch(() => false);
    setStatus(has ? 'settings.key.ok' : 'settings.key.none');
  };

  const LANGS: [Lang, string][] = [
    ['en', t('lang.en')],
    ['kk', t('lang.kk')],
    ['ru', t('lang.ru')],
  ];

  const general = (): HTMLElement[] => [
    row(
      t('settings.textLang'),
      segmented(LANGS, getLang(), (l) => {
        setLang(l);
        o.onLang?.(l);
        render();
      }, t('settings.textLang')),
    ),
    row(
      t('settings.theme'),
      segmented(
        [
          ['night', t('settings.theme.night')],
          ['day', t('settings.theme.day')],
        ],
        getTheme(),
        (v) => {
          setTheme(v);
          render();
        },
        t('settings.theme'),
      ),
    ),
    row(
      t('settings.level'),
      segmented(
        [
          ['normal', t('settings.level.normal')],
          ['easy', t('settings.level.easy')],
        ],
        getLevel(),
        (v) => {
          setLevel(v);
          render();
        },
        t('settings.level'),
      ),
      t('settings.levelNote'),
    ),
    row(
      t('settings.walk'),
      toggle(isWalkEnabled(), t('settings.walk'), (v) => {
        setWalkEnabled(v);
        render();
      }),
    ),
  ];

  const audio = (): HTMLElement[] => {
    const out: HTMLElement[] = [
      row(
        t('settings.sound'),
        toggle(!isMuted(), t('settings.sound'), (v) => {
          setMuted(!v);
          render();
        }),
      ),
      row(
        t('settings.voice'),
        toggle(voice.isVoiceOn(), t('settings.voice'), (v) => {
          voice.setVoiceOn(v);
          render();
        }),
      ),
    ];
    if (voice.isVoiceOn()) {
      const vol = el('input');
      vol.type = 'range';
      vol.min = '0';
      vol.max = '100';
      vol.value = String(Math.round(voice.getVolume() * 100));
      vol.setAttribute('aria-label', t('settings.volume'));
      const pct = el('b', 'set-pct', `${vol.value}%`);
      vol.addEventListener('input', () => {
        voice.setVolume(Number(vol.value) / 100);
        pct.textContent = `${vol.value}%`;
      });
      vol.addEventListener('change', () => void voice.play('orc_found'));
      const wrap = el('div', 'set-slider');
      wrap.append(vol, pct);
      out.push(
        row(t('settings.volume'), wrap),
        row(
          t('settings.voiceLang'),
          segmented<voice.VoiceLang>(
            [
              ['auto', t('settings.voiceLang.auto')],
              ...LANGS,
            ],
            voice.getVoiceLang(),
            (v) => {
              voice.setVoiceLang(v);
              render();
              void voice.play('orc_found');
            },
            t('settings.voiceLang'),
          ),
          t('settings.voiceLang.hint'),
        ),
      );
    }
    return out;
  };

  const graphics = (): HTMLElement[] => {
    const out: HTMLElement[] = [
      row(
        t('settings.quality'),
        segmented(
          [
            ['high', t('settings.quality.high')],
            ['low', t('settings.quality.low')],
          ],
          getQuality(),
          (v) => {
            setQuality(v);
            render();
          },
          t('settings.quality'),
        ),
      ),
      row(
        t('settings.rounded'),
        toggle(getRoundedVoxels(), t('settings.rounded'), (v) => {
          setRoundedVoxels(v);
          render();
        }),
        t('settings.roundedNote'),
      ),
    ];
    if (isTouchDevice()) {
      const size = el('input');
      size.type = 'range';
      size.min = '0.8';
      size.max = '1.8';
      size.step = '0.1';
      size.value = String(getTouchScale());
      size.setAttribute('aria-label', t('settings.touchScale'));
      size.addEventListener('input', () => setTouchScale(Number(size.value)));
      out.push(row(t('settings.touchScale'), size));
    }
    return out;
  };

  const ai = (): HTMLElement[] => {
    const out: HTMLElement[] = [
      row(
        t('settings.offline'),
        toggle(offline, t('settings.offline'), (v) => {
          offline = v;
          o.onOffline(offline);
          render();
        }),
        t('settings.offline.hint'),
      ),
      status,
    ];
    if (inElectron()) {
      const input = el('input');
      input.type = 'password';
      input.autocomplete = 'off';
      input.placeholder = t('settings.key.placeholder');
      const keyRow = el('div', 'row');
      keyRow.append(
        button(t('settings.key.save'), () => {
          const key = input.value.trim();
          input.value = '';
          if (!key) return;
          void o.bridge.setKey(key).then(refresh);
        }, 'primary'),
        button(t('settings.key.clear'), () => void o.bridge.clearKey().then(refresh)),
        button(t('settings.key.test'), () => void refresh()),
      );
      out.push(input, keyRow);
    } else {
      out.push(el('p', 'muted', t('settings.key.web')));
    }
    return out;
  };

  const BODY: Record<Tab, () => HTMLElement[]> = { general, audio, graphics, ai };

  const render = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel col settings-panel');
    const head = el('div', 'panel-head');
    const x = button('\u00d7', o.onClose, 'close', 'Escape');
    x.setAttribute('aria-label', t('btn.close'));
    head.append(el('h2', '', t('settings.title')), x);

    const tabs = el('div', 'set-tabs');
    tabs.setAttribute('role', 'tablist');
    TABS.forEach((id, i) => {
      const b = el('button', `set-tab${id === tab ? ' active' : ''}`, t(id === 'ai' ? 'settings.ai' : `settings.tab.${id}`));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === tab));
      b.dataset.key = String(i + 1); // keys 1 to 4 switch tabs
      b.addEventListener('click', () => {
        tab = id;
        render();
      });
      tabs.appendChild(b);
    });

    const body = el('div', 'set-body');
    body.append(...BODY[tab]());
    panel.append(head, tabs, body);
    node.appendChild(panel);
    if (tab === 'ai') void refresh();
  };
  render();

  node.addEventListener('click', (e) => {
    if (e.target === node) o.onClose();
  });
  return { hide: remove };
}
