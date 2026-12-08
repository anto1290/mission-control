import { describe, it, expect } from 'vitest';
import { rateLimit } from '../utils/rate-limit.js';

describe('rateLimit', () => {
  it('allows under limit', () => {
    const ok = rateLimit('test-key', 5);
    expect(ok).toBe(true);
  });

  it('blocks over limit', () => {
    for (let i = 0; i < 5; i++) rateLimit('burst-test', 3);
    const blocked = rateLimit('burst-test', 3);
    expect(blocked).toBe(false);
  });
});