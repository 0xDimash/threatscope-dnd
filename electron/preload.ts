import { contextBridge } from 'electron';

// Placeholder: Task 10 replaces this with the full Bridge (ai, hasKey, setKey, clearKey).
contextBridge.exposeInMainWorld('bridge', { platform: 'electron' });
