import type { Bridge } from '../bridge';
import { t } from '../i18n';
import { button, el, layer } from './dom';
import { getVolume, isVoiceOn, play, setVoiceOn, setVolume } from '../audio/voice';
import { qualityButton } from './qualityControl';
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
    const x = button('×', o.onClose, 'close');
    x.setAttribute('aria-label', t('btn.close'));
    head.append(el('h2', '', t('settings.title')), x);
    panel.appendChild(head);

    panel.appendChild(qualityButton());

    const voiceBtn = button('', () => {
      setVoiceOn(!isVoiceOn());
      render();
    });
    voiceBtn.textContent = `${t('settings.voice')}: ${t(isVoiceOn() ? 'settings.on' : 'settings.off')}`;
    panel.appendChild(voiceBtn);
    if (isVoiceOn()) {
      const vol = el('input');
      vol.type = 'range';
      vol.min = '0';
      vol.max = '100';
      vol.value = String(Math.round(getVolume() * 100));
      vol.setAttribute('aria-label', t('settings.volume'));
      vol.addEventListener('input', () => setVolume(Number(vol.value) / 100));
      vol.addEventListener('change', () => void play('orc_found'));
      panel.append(el('p', 'tag', t('settings.volume')), vol);
    }

    const walk = button('', () => {
      setWalkEnabled(!isWalkEnabled());
      render();
    });
    walk.textContent = `${t('settings.walk')}: ${t(isWalkEnabled() ? 'settings.on' : 'settings.off')}`;
    panel.appendChild(walk);

    const off = button('', () => {
      offline = !offline;
      o.onOffline(offline);
      render();
    });
    off.textContent = `${t('settings.offline')}: ${t(offline ? 'settings.on' : 'settings.off')}`;
    panel.append(off, el('p', 'tag', t('settings.offline.hint')));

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
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') o.onClose();
  };
  window.addEventListener('keydown', onKey);
  return {
    hide: () => {
      window.removeEventListener('keydown', onKey);
      remove();
    },
  };
}
