import { contextBridge, ipcRenderer } from 'electron';

const bridge = {
  ai: (role: string, payload: unknown): Promise<unknown> =>
    ipcRenderer.invoke('bridge:ai', role, payload),
  hasKey: (): Promise<boolean> => ipcRenderer.invoke('bridge:hasKey'),
  setKey: (key: string): Promise<void> => ipcRenderer.invoke('bridge:setKey', key),
  clearKey: (): Promise<void> => ipcRenderer.invoke('bridge:clearKey'),
};

contextBridge.exposeInMainWorld('bridge', bridge);
