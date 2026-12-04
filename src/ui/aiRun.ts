import { t } from '../i18n';
import { el } from './dom';

/** "The AI is working" look shared by the screens: a strip of agent chips, then parts unlock and text streams in. */
const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const typers = new WeakMap<HTMLElement, number>();

/** Type text into an element like a model reply: fast chunks and a blinking caret. */
export function streamText(target: HTMLElement, text: string): void {
  const prev = typers.get(target);
  if (prev !== undefined) window.clearInterval(prev);
  if (reduced()) {
    target.textContent = text;
    target.classList.remove('typing');
    return;
  }
  const step = Math.max(3, Math.ceil(text.length / 60)); // long texts still finish in about a second
  let n = 0;
  target.classList.add('typing');
  const id = window.setInterval(() => {
    if (!target.isConnected) {
      window.clearInterval(id);
      return;
    }
    n += step;
    target.textContent = text.slice(0, n);
    if (n >= text.length) {
      window.clearInterval(id);
      target.classList.remove('typing');
    }
  }, 16);
  typers.set(target, id);
}

export interface AiRunOptions {
  /** Parts of the screen that stay dimmed (shimmering) until their agent is done. */
  parts?: HTMLElement[];
  /** Wait for finish() instead of a fixed timeline: for screens that really wait on something. */
  hold?: boolean;
  onDone?(): void;
}

export interface AiRun {
  /** Put this where the agents should show. Append it in the same tick. */
  strip: HTMLElement;
  /** With `hold`: the real work is done, let the agents finish. */
  finish(): void;
  stop(): void;
}

export function aiRun(agentKeys: string[], o: AiRunOptions = {}): AiRun {
  const n = agentKeys.length;
  const strip = el('div', 'ai-strip');
  const title = el('p', 'npc-agents-title', t('npc.agents.run', { n }));
  const row = el('div', 'npc-agents');
  const chips = agentKeys.map((k, i) => {
    const chip = el('span', 'agent-chip');
    chip.style.animationDelay = `${i * 110}ms`;
    chip.append(el('i', 'agent-spin'), el('span', '', t(k)));
    row.append(chip);
    return chip;
  });
  strip.append(title, row);

  const calm = reduced();
  const parts = o.parts ?? [];
  const timers: number[] = [];
  const at = (ms: number, fn: () => void): void => {
    if (calm) fn();
    else timers.push(window.setTimeout(() => strip.isConnected && fn(), ms));
  };
  if (!calm) for (const p of parts) p.classList.add('gen-wait');

  let settled = false;
  const settle = (first: number, step: number): void => {
    if (settled) return;
    settled = true;
    chips.forEach((c, i) => at(first + i * step, () => c.classList.add('done')));
    parts.forEach((p, j) => at(first + Math.min(j, n - 1) * step + Math.max(0, j - n + 1) * 150, () => p.classList.remove('gen-wait')));
    at(first + (n - 1) * step + Math.max(0, parts.length - n) * 150 + 120, () => {
      title.textContent = t('npc.agents.done', { n });
      title.classList.add('done');
      o.onDone?.();
    });
    // the banner is only for the wait: show "done" for a moment, then fold it away
    const end = first + (n - 1) * step + Math.max(0, parts.length - n) * 150 + 120;
    at(end + 700, () => strip.classList.add('leaving'));
    at(end + 1000, () => {
      strip.hidden = true;
    });
  };

  const born = Date.now();
  if (o.hold && !calm) {
    // spin until the caller says the work is done
  } else {
    settle(450, 220);
  }
  return {
    strip,
    finish() {
      settle(Math.max(0, 450 - (Date.now() - born)), 90);
    },
    stop() {
      timers.forEach((id) => window.clearTimeout(id));
    },
  };
}
