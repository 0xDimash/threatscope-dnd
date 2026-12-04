import type { Bridge } from '../bridge';
import { isMuted, setMuted } from '../audio/sound';
import * as voice from '../audio/voice';
import { getLevel, setLevel } from '../board/level';
import { t } from '../i18n';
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
  onClose(): void;
}

/** True when the key lives in the Electron main process (the preload exposes window.bridge). */
const inElectron = (): boolean => typeof window !== 'undefined' && !!window.bridge;

/**
 * Settings: graphics quality, offline mode, and the AI key.
 * The key is typed here, sent to the bridge and never shown or stored in the page.
 */
export function show(root: HTMLElement, o: SettingsOptions): { hide(): void } {
  const { node, hide: remove } = layer(root, 'center dim');
  let offline = o.offline;

  const status = el('p', 'tag');
  const setStatus = (key: string): void => {
    status.textContent = t(key);
  };

  const refresh = async (): Promise<void> => {
    if (offline) return setStatus('settings.key.offline');
    const has = await o.bridge.hasKey().catch(() => false);
    setStatus(has ? 'settings.key.ok' : 'settings.key.none');
  };

  const render = (): void => {
    node.replaceChildren();
    const panel = el('div', 'panel col');
    const head = el('div', 'panel-head');
    const x = button('×', o.onClose, 'close', 'Escape');
    x.setAttribute('aria-label', t('btn.close'));
    head.append(el('h2', '', t('settings.title')), x);
    panel.appendChild(head);

    panel.appendChild(
      button(`${t('settings.quality')}: ${t(`settings.quality.${getQuality()}`)}`, () => {
        setQuality(getQuality() === 'high' ? 'low' : 'high');
        render();
      }, '', '1'),
    );

    panel.appendChild(
      button(`${t('settings.walk')}: ${t(isWalkEnabled() ? 'settings.on' : 'settings.off')}`, () => {
        setWalkEnabled(!isWalkEnabled());
        render();
      }, '', '2'),
    );

    if (isTouchDevice()) {
      const size = el('input');
      size.type = 'range';
      size.min = '0.8';
      size.max = '1.8';
      size.step = '0.1';
      size.value = String(getTouchScale());
      size.setAttribute('aria-label', t('settings.touchScale'));
      size.addEventListener('input', () => setTouchScale(Number(size.value)));
      panel.append(el('p', 'tag', t('settings.touchScale')), size);
    }

    panel.appendChild(
      button(`${t('settings.sound')}: ${t(isMuted() ? 'settings.off' : 'settings.on')}`, () => {
        setMuted(!isMuted());
        render();
      }, '', '3'),
    );

    panel.appendChild(
      button(`${t('settings.voice')}: ${t(voice.isVoiceOn() ? 'settings.on' : 'settings.off')}`, () => {
        voice.setVoiceOn(!voice.isVoiceOn());
        render();
      }),
    );
    if (voice.isVoiceOn()) {
      const vol = el('input');
      vol.type = 'range';
      vol.min = '0';
      vol.max = '100';
      vol.value = String(Math.round(voice.getVolume() * 100));
      vol.setAttribute('aria-label', t('settings.volume'));
      vol.addEventListener('input', () => voice.setVolume(Number(vol.value) / 100));
      vol.addEventListener('change', () => void voice.play('orc_found'));
      panel.append(el('p', 'tag', t('settings.volume')), vol);
    }

    const off = button(`${t('settings.offline')}: ${t(offline ? 'settings.on' : 'settings.off')}`, () => {
      offline = !offline;
      o.onOffline(offline);
      render();
    }, '', '4');
    panel.append(off, el('p', 'tag', t('settings.offline.hint')));

    panel.appendChild(
      button(`${t('settings.theme')}: ${t(`settings.theme.${getTheme()}`)}`, () => {
        setTheme(getTheme() === 'night' ? 'day' : 'night');
        render();
      }, '', '5'),
    );
    panel.appendChild(
      button(`${t('settings.rounded')}: ${t(getRoundedVoxels() ? 'settings.on' : 'settings.off')}`, () => {
        setRoundedVoxels(!getRoundedVoxels());
        render();
      }, '', '6'),
    );
    panel.appendChild(el('p', 'muted', t('settings.roundedNote')));
    panel.appendChild(
      button(`${t('settings.level')}: ${t(`settings.level.${getLevel()}`)}`, () => {
        setLevel(getLevel() === 'normal' ? 'easy' : 'normal');
        render();
      }, '', '7'),
    );
    panel.appendChild(el('p', 'muted', t('settings.levelNote')));

    panel.append(el('h3', '', t('settings.ai')), status);
    if (inElectron()) {
      const input = el('input');
      input.type = 'password';
      input.autocomplete = 'off';
      input.placeholder = t('settings.key.placeholder');
      const row = el('div', 'row');
      row.append(
        button(t('settings.key.save'), () => {
          const key = input.value.trim();
          input.value = '';
          if (!key) return;
          void o.bridge.setKey(key).then(refresh);
        }, 'primary'),
        button(t('settings.key.clear'), () => void o.bridge.clearKey().then(refresh)),
        button(t('settings.key.test'), () => void refresh()),
      );
      panel.append(input, row);
    } else {
      panel.appendChild(el('p', 'tag', t('settings.key.web')));
    }
    node.appendChild(panel);
    void refresh();
  };
  render();

  node.addEventListener('click', (e) => {
    if (e.target === node) o.onClose();
  });
  return { hide: remove };
}
