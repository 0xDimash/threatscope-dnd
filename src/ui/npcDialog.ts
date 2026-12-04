import type { Plan, Risk } from '../board/briefing';
import { t } from '../i18n';
import { aiRun, streamText } from './aiRun';
import { button, el, layer } from './dom';

export interface NpcDialogView {
  greeting: string;
  company?: { name: string; story: string; worry: string };
  note?: string;
  brief: { marks: number; risk: Risk; lessonTitle: string | null; firstTime: boolean };
}

export type BriefQuestion = 'job' | 'how' | 'advice';

export const QUESTIONS: BriefQuestion[] = ['job', 'how', 'advice'];
export const PLANS: Plan[] = ['careful', 'steady', 'bold'];

/** The canned briefing answers: no AI, no exploit steps. */
export function answerFor(q: BriefQuestion, v: NpcDialogView): string {
  switch (q) {
    case 'job':
      return v.company
        ? t('brief.answer.job', {
            company: v.company.name,
            worry: v.company.worry,
            marks: v.brief.marks,
          })
        : t('brief.answer.jobQuick', { marks: v.brief.marks });
    case 'how':
      return t(v.brief.firstTime ? 'brief.answer.howLong' : 'brief.answer.howShort');
    case 'advice':
      return v.brief.lessonTitle
        ? t('brief.answer.advice', { title: v.brief.lessonTitle })
        : t('brief.answer.adviceGeneric');
  }
}

export function show(
  root: HTMLElement,
  v: NpcDialogView,
  h: { onAccept(plan: Plan): void; onLeave(): void },
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col npc-panel');
  const head = el('div', 'row npc-head');
  head.append(el('h2', '', v.company ? `${t('npc.name')} · ${v.company.name}` : t('npc.name')));

  const stats = el('div', 'npc-brief-stats');
  const marks = el('b', '', t('brief.marks', { n: v.brief.marks }));
  const risk = el('b', `risk ${v.brief.risk}`, t('brief.risk', { risk: t(`brief.risk.${v.brief.risk}`) }));
  stats.append(marks, risk);
  head.append(stats);
  panel.append(head);

  // one info line shared by the plan hint and the question answers
  const info = el('p', 'muted npc-answer', '');
  const say = (text: string, strong = false): void => {
    info.classList.toggle('muted', !strong);
    streamText(info, text);
  };

  let plan: Plan = 'steady';
  const planBtns: HTMLButtonElement[] = [];
  const pick = (p: Plan, speak = true): void => {
    plan = p;
    planBtns.forEach((b, i) => {
      const on = PLANS[i] === p;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (speak) say(`${t(`brief.plan.${p}`)}: ${t(`brief.plan.${p}.hint`)}`);
  };
  const planRow = el('div', 'row npc-plans');
  PLANS.forEach((p, i) => {
    const b = button(t(`brief.plan.${p}`), () => pick(p), '', String(i + 1));
    planBtns.push(b);
    planRow.append(b);
  });
  panel.append(planRow);

  const qRow = el('div', 'row npc-questions');
  for (const q of QUESTIONS) {
    qRow.append(button(t(`brief.q.${q}`), () => say(answerFor(q, v), true), 'quiet'));
  }
  panel.append(info, qRow);
  pick('steady', false);

  // three agents run, then each unlocks a part of the brief
  const run = aiRun(['npc.agent.scout', 'npc.agent.analyst', 'npc.agent.planner'], {
    parts: [stats, planRow, info, qRow],
    onDone: () => pick(plan),
  });
  head.after(run.strip);

  const accept = button('✓', () => h.onAccept(plan), 'primary icon', 'A');
  accept.title = accept.ariaLabel = t('contract.accept');
  const leave = button('✕', h.onLeave, 'icon', 'Escape');
  leave.title = leave.ariaLabel = t('npc.leave');
  const row = el('div', 'row npc-actions');
  row.append(accept, leave);
  panel.append(row);
  node.appendChild(panel);
  accept.focus();

  return {
    hide() {
      run.stop();
      hide();
    },
  };
}

export function showThinking(root: HTMLElement): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const run = aiRun(['npc.agent.scout', 'npc.agent.analyst', 'npc.agent.planner'], { hold: true });
  const panel = el('div', 'panel npc-panel col');
  panel.append(el('p', '', t('npc.thinking')), run.strip);
  node.appendChild(panel);
  return { hide: () => (run.stop(), hide()) };
}
