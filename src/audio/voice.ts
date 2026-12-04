import type { Lang } from '../core/types';
import { getLang } from '../i18n';
import LINES from './voiceLines.json';

/**
 * Voice lines: recorded clips in public/audio/<lang>/<id>.<lang>.ogg.
 * On by default, switched off in Settings. A missing clip falls back to the English one,
 * and to silence (subtitles only for a moment) when that is missing too.
 */

const KEY_ON = 'tsdnd.voice';
const KEY_VOL = 'tsdnd.voiceVolume';

const read = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string): void => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // not remembered
  }
};

let enabled = read(KEY_ON) !== '0';
let volume = Math.min(1, Math.max(0, Number.parseFloat(read(KEY_VOL) ?? '0.9')));
if (Number.isNaN(volume)) volume = 0.9;

let current: HTMLAudioElement | null = null;
let chain: Promise<void> = Promise.resolve();
let token = 0;
let sub: HTMLElement | null = null;

export const isVoiceOn = (): boolean => enabled;
export const getVolume = (): number => volume;

export function setVoiceOn(on: boolean): void {
  enabled = on;
  write(KEY_ON, on ? '1' : '0');
  if (!on) stop();
}

export function setVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  write(KEY_VOL, String(volume));
  if (current) current.volume = volume;
}

export const hasLine = (id: string): boolean => id in (LINES as Record<string, unknown>);

function subtitle(text: string | null): void {
  if (!text) {
    sub?.classList.remove('show');
    return;
  }
  if (!sub) {
    sub = document.createElement('div');
    sub.className = 'voice-sub';
    sub.setAttribute('aria-live', 'polite');
    document.body.appendChild(sub);
  }
  sub.textContent = text;
  sub.classList.add('show');
}

const urlFor = (lang: Lang, id: string): string => `${import.meta.env.BASE_URL}audio/${lang}/${id}.${lang}.ogg`;

function run(id: string, mine: number): Promise<void> {
  return new Promise((resolve) => {
    if (!enabled || mine !== token) return resolve();
    const lang = getLang();
    const line = (LINES as Record<string, Record<Lang, string>>)[id];
    const a = new Audio();
    a.volume = volume;
    let fellBack = false;
    const finish = (): void => {
      if (current === a) {
        current = null;
        subtitle(null);
      }
      resolve();
    };
    a.addEventListener('ended', finish);
    a.addEventListener('error', () => {
      if (!fellBack && lang !== 'en') {
        fellBack = true;
        a.src = urlFor('en', id);
        a.play().catch(finish);
      } else {
        // no clip at all: keep the subtitle for a moment so the text is still readable
        window.setTimeout(finish, 2500);
      }
    });
    a.src = urlFor(lang, id);
    current = a;
    subtitle(line?.[lang] ?? null);
    a.play().catch(finish); // autoplay blocked: just skip
  });
}

/**
 * Play a voice line. By default it interrupts whatever is playing; with `queue` it waits for
 * the current line to end (and is dropped if something else interrupts in the meantime).
 */
export function play(id: string, opts: { queue?: boolean } = {}): Promise<void> {
  if (!opts.queue) {
    token++;
    stopCurrent();
    chain = Promise.resolve();
  }
  const mine = token;
  chain = chain.then(() => run(id, mine));
  return chain;
}

function stopCurrent(): void {
  if (current) {
    current.pause();
    current = null;
  }
  subtitle(null);
}

export function stop(): void {
  token++;
  stopCurrent();
  chain = Promise.resolve();
}
