import { describe, expect, it } from 'vitest';
import { cipherPuzzle, checkCipherAnswer, type Lang } from './cipher';

describe('cipherPuzzle', () => {
  it('cipher is a Caesar shift of answer', () => {
    const p = cipherPuzzle(1);
    let found = false;
    for (let shift = 1; shift <= 5; shift++) {
      const shifted = p.answer
        .split('')
        .map((c) => String.fromCharCode(((c.charCodeAt(0) - 97 + shift) % 26) + 97))
        .join('')
        .toUpperCase();
      if (shifted === p.cipher) {
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });

  it('same seed gives same puzzle', () => {
    const a = cipherPuzzle(42);
    const b = cipherPuzzle(42);
    expect(a.cipher).toBe(b.cipher);
    expect(a.answer).toBe(b.answer);
    expect(a.hint('en')).toBe(b.hint('en'));
  });

  it('seeds 0..11 give 12 different answer words', () => {
    const answers = new Set(
      Array.from({ length: 12 }, (_, i) => cipherPuzzle(i).answer),
    );
    expect(answers.size).toBe(12);
  });

  it('cipher has 6 letters and is uppercase', () => {
    const p = cipherPuzzle(0);
    expect(p.cipher).toHaveLength(6);
    expect(p.cipher).toBe(p.cipher.toUpperCase());
    expect(/[a-z]/.test(p.cipher)).toBe(false);
  });

  it('checkCipherAnswer trims, ignores case, rejects empty', () => {
    expect(checkCipherAnswer(' DragOn ', 'dragon')).toBe(true);
    expect(checkCipherAnswer('wrong', 'dragon')).toBe(false);
    expect(checkCipherAnswer('   ', 'dragon')).toBe(false);
    expect(checkCipherAnswer('', 'dragon')).toBe(false);
  });

  it('hint differs per language and contains the shift digit', () => {
    const p = cipherPuzzle(2);
    const en = p.hint('en');
    const kk = p.hint('kk');
    const ru = p.hint('ru');
    expect(en).not.toBe(kk);
    expect(en).not.toBe(ru);
    expect(kk).not.toBe(ru);
    const m = en.match(/\d/);
    expect(m).not.toBeNull();
    const digit = m![0];
    expect(en).toContain(digit);
    expect(kk).toContain(digit);
    expect(ru).toContain(digit);
  });

  it('hint never contains the answer', () => {
    for (let i = 0; i < 12; i++) {
      const p = cipherPuzzle(i);
      for (const lang of ['en', 'kk', 'ru'] as Lang[]) {
        expect(p.hint(lang).toLowerCase()).not.toContain(p.answer);
      }
    }
  });

  it('special seeds do not throw', () => {
    expect(() => cipherPuzzle(-5)).not.toThrow();
    expect(() => cipherPuzzle(1e9)).not.toThrow();
    expect(() => cipherPuzzle(NaN)).not.toThrow();
    expect(() => cipherPuzzle(Infinity)).not.toThrow();
  });
});
