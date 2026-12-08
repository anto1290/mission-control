import { describe, it, expect, vi } from 'vitest';
import { getAuthUser } from '../utils/auth.js';

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn().mockImplementation(() => ({
    employee: {
      findUnique: vi.fn()
    }
  }))
}));

describe('getAuthUser', () => {
  it('returns null when no token', async () => {
    const req = { cookies: { get: () => undefined }, headers: { get: () => null } } as any;
    const user = await getAuthUser(req);
    expect(user).toBeNull();
  });
});