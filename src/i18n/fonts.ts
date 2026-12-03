import regularUrl from '../assets/fonts/NotoSans-Regular.ttf?url';
import boldUrl from '../assets/fonts/NotoSans-Bold.ttf?url';
import { KAZAKH_LETTERS } from './index';

export const UI_FONT = '"Noto Sans", system-ui, sans-serif';

/** Loads the bundled Noto Sans (covers Latin, Cyrillic and Kazakh letters). */
export async function loadFonts(): Promise<void> {
  const faces = [
    new FontFace('Noto Sans', `url(${regularUrl})`, { weight: '400' }),
    new FontFace('Noto Sans', `url(${boldUrl})`, { weight: '700' }),
  ];
  await Promise.all(
    faces.map(async (f) => {
      await f.load();
      document.fonts.add(f);
    }),
  );
}

/** Debug view (#glyphs): shows the 9 Kazakh letters in the HUD font. */
export function showGlyphCheck(): void {
  const el = document.createElement('div');
  el.id = 'glyph-check';
  el.style.cssText = `position:fixed;inset:0;display:grid;place-items:center;background:#070b16;color:#2de2e6;font:700 72px ${UI_FONT};letter-spacing:.15em;z-index:10`;
  el.textContent = KAZAKH_LETTERS.toUpperCase() + ' ' + KAZAKH_LETTERS;
  document.body.appendChild(el);
}
