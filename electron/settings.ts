import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

export function keyFilePath(): string {
  return path.join(app.getPath('userData'), 'ai-key.bin');
}

export function getKey(): string | null {
  const file = keyFilePath();

  try {
    if (!fs.existsSync(file)) return null;
    const data = fs.readFileSync(file);
    return safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(data)
      : data.toString('utf8');
  } catch {
    return null;
  }
}

export function setKey(key: string): void {
  if (key.length === 0) {
    clearKey();
    return;
  }

  const data = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(key)
    : Buffer.from(key, 'utf8');

  fs.mkdirSync(path.dirname(keyFilePath()), { recursive: true });
  fs.writeFileSync(keyFilePath(), data, { mode: 0o600 });
}

export function clearKey(): void {
  try {
    fs.rmSync(keyFilePath(), { force: true });
  } catch {
    // A missing or locked file is already the state we want.
  }
}
