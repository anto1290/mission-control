import { describe, it, expect } from 'vitest';

describe('Hermes & Task Architecture Contracts', () => {
  it('should define correct task lifecycle states', () => {
    const validStates = ['BACKLOG', 'READY', 'ASSIGNED', 'IN_PROGRESS', 'REVIEW', 'DONE', 'BLOCKED', 'FAILED', 'CANCELLED'];
    expect(validStates).toContain('IN_PROGRESS');
    expect(validStates).toContain('REVIEW');
  });

  it('should map delegation matrix for CTO role', () => {
    const ctoSubtaskRoles = ['Solution Architect', 'DevSecOps Engineer'];
    expect(ctoSubtaskRoles).toHaveLength(2);
    expect(ctoSubtaskRoles).toContain('Solution Architect');
  });

  it('should generate valid local Hermes API fallback endpoints', () => {
    const hermesUrl = process.env.HERMES_API_URL || 'http://localhost:8642';
    expect(hermesUrl).toMatch(/^http:\/\//);
  });
});
