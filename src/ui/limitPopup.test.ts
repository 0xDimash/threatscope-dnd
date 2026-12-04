import { beforeEach, describe, expect, it } from 'vitest';
import { FREE_MESSAGES, resetMessages, takeMessage } from './limitPopup';

describe('AI message limit', () => {
  beforeEach(() => resetMessages());

  it('lets the free messages through, then refuses', () => {
    for (let i = 0; i < FREE_MESSAGES; i++) expect(takeMessage()).toBe(true);
    expect(takeMessage()).toBe(false);
    expect(takeMessage()).toBe(false);
  });

  it('resets', () => {
    while (takeMessage());
    resetMessages();
    expect(takeMessage()).toBe(true);
  });
});
