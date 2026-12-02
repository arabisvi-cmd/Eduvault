import { describe, expect, it } from 'vitest';
import { TRASH_RETENTION_DAYS, trashPurgeCutoffIso } from './handler.js';

describe('trash retention', () => {
  it('computes purge cutoff at retention boundary', () => {
    const now = Date.UTC(2026, 5, 1, 12, 0, 0);
    const cutoff = trashPurgeCutoffIso(now, TRASH_RETENTION_DAYS);
    const expected = new Date(now - TRASH_RETENTION_DAYS * 86400000).toISOString();
    expect(cutoff).toBe(expected);
  });
});