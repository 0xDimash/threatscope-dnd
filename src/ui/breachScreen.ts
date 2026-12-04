import { breachRoll, modsFor, type BoardStats, type Tier } from '../board/breach';
import type { Plan } from '../board/briefing';
import { t } from '../i18n';
import { aiRun } from './aiRun';
import { button, el, layer } from './dom';

/** The gate screen: show what the board earned, roll the d20, then name the tier and its effects. */
export interface BreachOptions {
  bonus: number;
  bonusLines: string[];
  roll(): Promise<number>;
  onDone(r: { roll: number; total: number; tier: Tier }): void;
}

/** Signed contribution so the screen never shows "-0". */
const signed = (n: number): string => (n > 0 ? `+${n}` : `${n}`);

export function bonusLines(
  s: BoardStats,
  tr: (k: string, p?: Record<string, string | number>) => string,
  plan: Plan = 'steady',
): string[] {
  const lines = [
    tr('breach.streak', { n: s.best, bonus: signed(Math.min(4, Math.floor(s.best / 3))) }),
    tr('breach.alarm', { n: s.alarm, bonus: signed(-Math.floor(s.alarm / 25)) }),
    tr('breach.hp', { n: s.hpLost, bonus: signed(-s.hpLost) }),
  ];
  if (plan !== 'steady') lines.push(tr('breach.plan', { plan: tr(`brief.plan.${plan}`) }));
  return lines;
}

/** Score the number the 3D dice landed on with the same bands as `breachRoll`. */
export function scoreRoll(roll: number, bonus: number): { roll: number; total: number; tier: Tier } {
  return breachRoll(() => (roll - 1) / 20, bonus);
}

export function show(root: HTMLElement, o: BreachOptions): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  let finished = false;
  let done: { roll: number; total: number; tier: Tier } | null = null;

  const lines = el('ul', 'breach-lines');
  o.bonusLines.forEach((line) => lines.appendChild(el('li', '', line)));
  const result = el('div', 'breach-result');
  const cont = button(t('breach.continue'), () => finish(), 'primary', 'Enter');
  cont.disabled = true;

  // the agents spin while the dice are still rolling
  const run = aiRun(['ag.breach.dice', 'ag.breach.bonus', 'ag.breach.fate'], { hold: true, parts: [lines] });
  const panel = el('div', 'panel col');
  panel.append(el('h2', '', t('breach.title')), run.strip, lines, result, cont);
  node.appendChild(panel);

  const render = (r: { roll: number; total: number; tier: Tier }): void => {
    const m = modsFor(r.tier);
    result.replaceChildren(
      el('div', 'breach-roll', `${r.roll} ${o.bonus < 0 ? '-' : '+'} ${Math.abs(o.bonus)} = ${r.total}`),
      el('div', `breach-tier ${r.tier}`, t(`breach.tier.${r.tier}`)),
      el('div', 'breach-effects', t('breach.effects', { tokens: m.tokens, xp: m.xpMult, alert: m.alert })),
    );
    run.finish();
    cont.disabled = false;
    cont.focus();
  };

  const finish = (): void => {
    if (finished || !done) return;
    finished = true;
    run.stop();
    hide();
    o.onDone(done);
  };

  void o
    .roll()
    .catch(() => 1 + Math.floor(Math.random() * 20))
    .then((roll) => {
      if (finished) return;
      done = scoreRoll(roll, o.bonus);
      render(done);
    });

  return { hide: () => (run.stop(), hide()) };
}
