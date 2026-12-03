export type Quality = 'high' | 'low';

export interface QualitySettings {
  bloom: boolean;
  bloomScale: number;
  grain: boolean;
  particles: number;
  scanlines: boolean;
}

export const QUALITY: Record<Quality, QualitySettings> = {
  high: { bloom: true, bloomScale: 1, grain: true, particles: 600, scanlines: true },
  low: { bloom: true, bloomScale: 0.5, grain: false, particles: 0, scanlines: false },
};

export function parseQuality(v: unknown): Quality {
  return v === 'low' ? 'low' : 'high';
}

let memory: Quality = 'high';
let loaded = false;

function readStored(): Quality | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem('tsdnd.quality');
    if (raw === null) return null;
    return parseQuality(raw);
  } catch {
    return null;
  }
}

export function getQuality(): Quality {
  if (!loaded) {
    const stored = readStored();
    if (stored !== null) memory = stored;
    loaded = true;
  }
  return memory;
}

export function setQuality(q: Quality): void {
  memory = q;
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('tsdnd.quality', q);
    }
  } catch {
    // keep in-memory value
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('quality-changed', { detail: q }));
  }
}
