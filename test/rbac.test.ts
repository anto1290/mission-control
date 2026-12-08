import { describe, it, expect } from 'vitest';
import { canAudit, canApprove, canManageTask } from '../utils/rbac.js';

describe('RBAC checks', () => {
  it('SOC Audit Engineer can audit', () => {
    expect(canAudit({ role: 'SOC Audit Engineer' })).toBe(true);
    expect(canAudit({ role: 'CTO' })).toBe(true);
    expect(canAudit({ role: 'QA Engineer' })).toBe(false);
  });
  it('CTO and PM can manage task', () => {
    expect(canManageTask({ role: 'CTO' })).toBe(true);
    expect(canManageTask({ role: 'Project Manager' })).toBe(true);
    expect(canManageTask({ role: 'Frontend Engineer' })).toBe(false);
  });
  it('Only approve role can approve', () => {
    expect(canApprove({ role: 'CTO' })).toBe(true);
    expect(canApprove({ role: 'SOC Audit Engineer' })).toBe(true);
    expect(canApprove({ role: 'Product Manager' })).toBe(true);
    expect(canApprove({ role: 'Business Analyst' })).toBe(false);
  });
});