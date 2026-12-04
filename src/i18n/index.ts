import en from './en.json';
import kk from './kk.json';
import ru from './ru.json';

import type { Lang } from '../core/types';

export type { Lang };

export const KAZAKH_LETTERS = 'әғқңөұүһі';

const dicts: Record<Lang, Record<string, string>> = {
  en: en as Record<string, string>,
  kk: kk as Record<string, string>,
  ru: ru as Record<string, string>,
};

const LANG_KEY = 'tsdnd.lang';

/** The language the player picked on an earlier visit, if any. */
export function savedLang(): Lang | null {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_KEY) : null;
    return v === 'en' || v === 'kk' || v === 'ru' ? v : null;
  } catch {
    return null;
  }
}

let lang: Lang = savedLang() ?? 'en';

export function setLang(l: Lang): void {
  lang = l;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_KEY, l);
  } catch {
    // not remembered
  }
}

export function getLang(): Lang {
  return lang;
}

export function __setDictForTest(l: Lang, dict: Record<string, string>): void {
  dicts[l] = dict;
}

export function t(key: string, params?: Record<string, string | number>): string {
  let value = dicts[lang]?.[key];
  if (value === undefined) {
    value = dicts.en?.[key];
  }
  if (value === undefined) {
    return key;
  }
  if (!params) {
    return value;
  }
  return value.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) {
      return String(params[name]);
    }
    return match;
  });
}
