// TODO: import Lang from core/types when Task 2 lands
export type Lang = 'en' | 'kk' | 'ru';

const WORDS = [
  'shield',
  'castle',
  'dragon',
  'wizard',
  'secret',
  'tunnel',
  'bridge',
  'ladder',
  'anchor',
  'falcon',
  'hammer',
  'beacon',
];

const HINT_TEMPLATES: Record<Lang, string> = {
  en: 'Each letter was moved {n} steps forward in the alphabet. Move it back.',
  kk: 'Әр әріп әліпбиде {n} қадам алға жылжытылды. Кері жылжытыңыз.',
  ru: 'Каждая буква сдвинута на {n} шагов вперёд по алфавиту. Сдвиньте обратно.',
};

function shiftWord(word: string, shift: number): string {
  return word
    .split('')
    .map((c) => String.fromCharCode(((c.charCodeAt(0) - 97 + shift) % 26) + 97))
    .join('')
    .toUpperCase();
}

export interface CipherPuzzle {
  cipher: string;
  answer: string;
  hint: (lang: Lang) => string;
}

export function cipherPuzzle(seed: number): CipherPuzzle {
  const s = Number.isFinite(seed) ? seed : 0;
  const index = Math.abs(Math.floor(s)) % WORDS.length;
  const shift = 1 + (Math.floor(Math.abs(s) / WORDS.length) % 5);
  const answer = WORDS[index];
  const cipher = shiftWord(answer, shift);
  return {
    cipher,
    answer,
    hint: (lang: Lang) =>
      HINT_TEMPLATES[lang].replace('{n}', String(shift)),
  };
}

export function checkCipherAnswer(input: string, answer: string): boolean {
  const trimmed = input.trim();
  if (trimmed === '') return false;
  return trimmed.toLowerCase() === answer.toLowerCase();
}
