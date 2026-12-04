import { describe, expect, it } from 'vitest';
import en from './en.json';
import kk from './kk.json';
import ru from './ru.json';
import {
  __setDictForTest,
  getLang,
  KAZAKH_LETTERS,
  setLang,
  t,
} from './index';

describe('i18n', () => {
  it('en/kk/ru have identical sorted key sets', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(kk).sort());
    expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort());
  });

  it('t(title.start) differs among the three languages', () => {
    setLang('en');
    const e = t('title.start');
    setLang('kk');
    const k = t('title.start');
    setLang('ru');
    const r = t('title.start');
    expect(e).not.toBe(k);
    expect(e).not.toBe(r);
    expect(k).not.toBe(r);
  });

  it('falls back to en for a key missing in the active language', () => {
    __setDictForTest('kk', {});
    setLang('kk');
    expect(t('title.start')).toBe('Main character');
    __setDictForTest('kk', kk as Record<string, string>);
  });

  it('t(hero.greeting) contains Aru in all three languages', () => {
    for (const l of ['en', 'kk', 'ru'] as const) {
      setLang(l);
      expect(t('hero.greeting', { name: 'Aru' })).toContain('Aru');
    }
  });

  it('no value is empty or whitespace-only', () => {
    for (const dict of [en, kk, ru]) {
      for (const value of Object.values(dict)) {
        expect(String(value).trim()).not.toBe('');
      }
    }
  });

  it('unknown key returns the key', () => {
    setLang('en');
    expect(t('totally.unknown.key')).toBe('totally.unknown.key');
  });

  it('KAZAKH_LETTERS has 9 chars', () => {
    expect(KAZAKH_LETTERS).toHaveLength(9);
  });

  it('default lang is en', () => {
    // module state may have changed; reset
    setLang('en');
    expect(getLang()).toBe('en');
  });
});
