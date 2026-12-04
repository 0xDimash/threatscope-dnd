import type { Plan, Risk } from '../board/briefing';
import { t } from '../i18n';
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
  h: { onAccept(plan: Plan): void; onLeave(): void; onAsk?(question: string): Promise<string> },
): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  const panel = el('div', 'panel col npc-panel');
  panel.append(el('h2', '', t('npc.name')), el('p', '', v.greeting));
  if (v.company) {
    panel.append(
      el('h3', '', `${t('contract.company')}: ${v.company.name}`),
      el('p', '', v.company.story),
      el('p', 'muted', `${t('contract.worry')}: ${v.company.worry}`),
    );
  } else if (v.note) {
    panel.append(el('p', 'muted', v.note));
  }

  const stats = el('div', 'row npc-brief-stats');
  stats.append(
    el('b', '', t('brief.marks', { n: v.brief.marks })),
    el('b', `risk ${v.brief.risk}`, t('brief.risk', { risk: t(`brief.risk.${v.brief.risk}`) })),
  );
  const brief = el('div', 'npc-brief');
  brief.append(stats, el('p', 'muted', t('brief.instruction')));
  panel.append(brief);

  const answer = el('p', 'muted npc-answer', '');
  const qRow = el('div', 'row npc-questions');
  QUESTIONS.forEach((q, i) => {
    qRow.append(
      button(
        t(`brief.q.${q}`),
        () => {
          answer.textContent = answerFor(q, v);
          answer.classList.remove('muted');
        },
        '',
        String(i + 1),
      ),
    );
  });
  panel.append(qRow, answer);

  let plan: Plan = 'steady';
  const planHint = el('p', 'muted npc-plan-hint', '');
  const planBtns: HTMLButtonElement[] = [];
  const pick = (p: Plan): void => {
    plan = p;
    planBtns.forEach((b, i) => {
      const on = PLANS[i] === p;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    planHint.textContent = t(`brief.plan.${p}.hint`);
  };
  const planRow = el('div', 'row npc-plans');
  planRow.append(el('span', 'muted', `${t('brief.plan')}:`));
  for (const p of PLANS) {
    const b = button(t(`brief.plan.${p}`), () => pick(p), '', p[0].toUpperCase());
    planBtns.push(b);
    planRow.append(b);
  }
  panel.append(planRow, planHint);
  pick('steady');

  const ask = h.onAsk;
  let first: HTMLElement | null = null;
  if (ask) {
    const input = el('input');
    input.type = 'text';
    input.maxLength = 200;
    input.placeholder = t('npc.askPlaceholder');
    const reply = el('p', 'muted npc-reply', '');
    let asking = false;
    const send = async (): Promise<void> => {
      const question = input.value.trim();
      if (asking || !question) return;
      asking = true;
      input.disabled = true;
      askBtn.disabled = true;
      reply.textContent = t('npc.thinking');
      try {
        reply.textContent = await ask(question);
        reply.classList.remove('muted');
      } catch {
        reply.textContent = '';
      }
      asking = false;
      input.disabled = false;
      askBtn.disabled = false;
    };
    const askBtn = button(t('npc.ask'), () => void send(), 'primary');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void send();
    });
    input.style.flex = '1 1 12em';
    const chatRow = el('div', 'row npc-ask');
    chatRow.append(input, askBtn);
    panel.append(chatRow, reply);
    first = input;
  }

  const accept = button(t('contract.accept'), () => h.onAccept(plan), 'primary', 'A');
  const row = el('div', 'row');
  row.append(accept, button(t('npc.leave'), h.onLeave, '', 'Escape'));
  panel.append(row);
  node.appendChild(panel);
  (first ?? accept).focus();

  return { hide };
}

export function showThinking(root: HTMLElement): { hide(): void } {
  const { node, hide } = layer(root, 'center dim');
  node.appendChild(el('div', 'panel npc-panel', t('npc.thinking')));
  return { hide };
}
