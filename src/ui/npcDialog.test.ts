import { describe, expect, it } from 'vitest';
import { answerFor, type NpcDialogView } from './npcDialog';

const view = (over: Partial<NpcDialogView> = {}): NpcDialogView => ({
  greeting: 'Welcome.',
  company: { name: 'Aster Bank', story: 'A small bank.', worry: 'lost records' },
  brief: { marks: 4, risk: 'medium', lessonTitle: 'Phishing email', firstTime: true },
  ...over,
});

describe('answerFor', () => {
  it('repeats company, worry and mark count for the job question', () => {
    const a = answerFor('job', view());
    expect(a).toContain('Aster Bank');
    expect(a).toContain('lost records');
    expect(a).toContain('4');
  });

  it('keeps the job answer readable for a quick mission with no company', () => {
    const a = answerFor('job', view({ company: undefined, note: 'A small job.' }));
    expect(a).toContain('4');
    expect(a).not.toContain('undefined');
  });

  it('gives the long how-to the first time and the short one after', () => {
    const long = answerFor('how', view());
    const short = answerFor('how', view({ brief: { ...view().brief, firstTime: false } }));
    expect(long).not.toBe(short);
    expect(long.length).toBeGreaterThan(short.length);
  });

  it('names the lesson in the advice and falls back to a generic tip', () => {
    expect(answerFor('advice', view())).toContain('Phishing email');
    expect(answerFor('advice', view({ brief: { ...view().brief, lessonTitle: null } }))).toBeTruthy();
  });
});
