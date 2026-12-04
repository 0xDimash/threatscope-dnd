import { describe, expect, it } from 'vitest';
import { clampProgress, createLoading } from './loading';

describe('clampProgress', () => {
  it('keeps values in 0..1 and treats junk as 0', () => {
    expect(clampProgress(-1)).toBe(0);
    expect(clampProgress(0.4)).toBe(0.4);
    expect(clampProgress(7)).toBe(1);
    expect(clampProgress(Number.NaN)).toBe(0);
  });
});

describe('createLoading', () => {
  it('does nothing and does not throw when the markup is missing', async () => {
    const doc = { getElementById: () => null } as unknown as Document;
    const l = createLoading(doc);
    l.progress(0.5, 'x');
    await expect(l.done()).resolves.toBeUndefined();
  });
});
