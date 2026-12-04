import { describe, expect, it } from 'vitest';
import { NPC_CHAT, NPC_GREETINGS } from '../ai/fallback';
import { BOSS_STEPS, BossMoveSchema, ContractSchema, OracleLineSchema } from '../ai/schemas';
import { CATALOG } from '../core/dungeon';
import en from './cache/en.json';
import kk from './cache/kk.json';
import ru from './cache/ru.json';
import enI18n from '../i18n/en.json';
import kkI18n from '../i18n/kk.json';
import ruI18n from '../i18n/ru.json';

const caches = { en, kk, ru } as const;
const i18n = { en: enI18n, kk: kkI18n, ru: ruI18n } as Record<string, Record<string, string>>;
const langs = ['en', 'kk', 'ru'] as const;

// "No exploit steps" guard. The English pattern is the agreed one; the Cyrillic
// pattern covers the same ideas in Russian and Kazakh (JS \b does not match Cyrillic).
const BANNED_EN = /\b(run|execute|payload|exploit code|inject .* into)\b/i;
const BANNED_CYR = /(выполни|запусти|эксплойт|полезн\w+ нагрузк|внедри|орында|іске қос|эксплойт)/i;

function allText(lang: (typeof langs)[number]): string[] {
  const c = caches[lang];
  return [
    ...c.contracts.flatMap((x) => [x.name, x.story, x.worry]),
    ...c.oracle.map((x) => x.text),
    ...c.boss.map((x) => x.line),
  ];
}

describe('offline content cache', () => {
  for (const lang of langs) {
    it(`${lang}: every entry matches its schema`, () => {
      const c = caches[lang];
      for (const x of c.contracts) expect(ContractSchema.safeParse(x).success, x.companyId).toBe(true);
      for (const x of c.oracle) expect(OracleLineSchema.safeParse(x).success, x.text).toBe(true);
      for (const x of c.boss) expect(BossMoveSchema.safeParse(x).success, x.line).toBe(true);
    });

    it(`${lang}: contains no exploit steps`, () => {
      for (const text of allText(lang)) {
        expect(text, text).not.toMatch(BANNED_EN);
        expect(text, text).not.toMatch(BANNED_CYR);
      }
    });

    it(`${lang}: boss lines cycle phish, malware, steal, spread in order`, () => {
      caches[lang].boss.forEach((m, i) => expect(m.step, `boss[${i}]`).toBe(BOSS_STEPS[i % BOSS_STEPS.length]));
    });
  }

  it('all languages have the same number of contracts, Oracle lines and boss lines', () => {
    for (const key of ['contracts', 'oracle', 'boss'] as const) {
      expect(kk[key].length, key).toBe(en[key].length);
      expect(ru[key].length, key).toBe(en[key].length);
    }
  });
});

describe('NPC greetings', () => {
  for (const lang of langs) {
    it(`${lang}: lines are short, readable and contain no exploit steps`, () => {
      for (const line of NPC_GREETINGS[lang]) {
        expect(line.length, line).toBeGreaterThanOrEqual(3);
        expect(line.length, line).toBeLessThanOrEqual(280);
        expect(line, line).not.toMatch(BANNED_EN);
        expect(line, line).not.toMatch(BANNED_CYR);
      }
    });
  }
});

describe('NPC chat lines', () => {
  for (const lang of langs) {
    it(`${lang}: lines are short, readable and contain no exploit steps`, () => {
      expect(NPC_CHAT[lang].length).toBeGreaterThanOrEqual(4);
      for (const line of NPC_CHAT[lang]) {
        expect(line.length, line).toBeGreaterThanOrEqual(3);
        expect(line.length, line).toBeLessThanOrEqual(240);
        expect(line, line).not.toMatch(BANNED_EN);
        expect(line, line).not.toMatch(BANNED_CYR);
      }
    });
  }
});

describe('lesson keys', () => {
  it('every weak-spot lessonKey (and its title/real/fix) exists in en, kk and ru', () => {
    for (const spot of CATALOG) {
      for (const key of [spot.lessonKey, `${spot.lessonKey}.title`, `${spot.lessonKey}.real`, `${spot.lessonKey}.fix`]) {
        for (const lang of langs) expect(i18n[lang][key], `${lang}:${key}`).toBeTruthy();
      }
    }
  });

  it('lesson text in every language contains no exploit steps', () => {
    for (const lang of langs) {
      for (const spot of CATALOG) {
        for (const suffix of ['', '.title', '.real', '.fix']) {
          const text = i18n[lang][spot.lessonKey + suffix];
          expect(text, `${lang}:${spot.lessonKey}${suffix}`).not.toMatch(BANNED_EN);
          expect(text, `${lang}:${spot.lessonKey}${suffix}`).not.toMatch(BANNED_CYR);
        }
      }
    }
  });
});
