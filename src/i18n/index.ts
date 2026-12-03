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

let lang: Lang = 'en';

export function setLang(l: Lang): void {
  lang = l;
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
