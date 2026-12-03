import { describe, expect, it } from 'vitest';
import { CURSE_OF } from '../core/curses';
import { CATALOG } from '../core/dungeon';
import { SKILLS } from '../core/skills';
import { ROOM_ORDER } from '../core/types';
import en from './en.json';
import kk from './kk.json';
import ru from './ru.json';

const dicts = { en, kk, ru } as Record<string, Record<string, string>>;

/** Every string the screens build from game data must exist in all three languages. */
describe('i18n covers the game data', () => {
  const needed = [
    ...CATALOG.flatMap((c) => [c.lessonKey, `${c.lessonKey}.title`, `${c.lessonKey}.real`, `${c.lessonKey}.fix`]),
    ...Object.keys(SKILLS).map((id) => `skill.${id}`),
    ...Object.values(CURSE_OF).flatMap((c) => [`curse.${c}`, `curse.${c}.desc`]),
    ...ROOM_ORDER.map((r) => `room.${r}`),
    ...['detect', 'block', 'fix', 'recover'].map((c) => `card.${c}`),
    ...['apprentice', 'scout', 'warden', 'dungeonMaster'].map((r) => `rank.${r}`),
    ...['auto_recon', 'safe_rebuild', 'trusted_eye'].map((c) => `combo.${c}`),
    ...['guardian', 'scout', 'analyst'].flatMap((c) => [`hero.class.${c}`, `hero.class.${c}.desc`]),
    ...[1, 2, 3, 4, 5].map((i) => `end.habit.${i}`),
  ];

  for (const lang of Object.keys(dicts)) {
    it(`${lang} has every needed key`, () => {
      const missing = needed.filter((k) => dicts[lang][k] === undefined);
      expect(missing).toEqual([]);
    });
  }
});
