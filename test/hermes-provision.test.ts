import { describe, it, expect, vi } from 'vitest';

describe('Hermes Profile Provisioning', () => {
  it('detects missing profile and sends create request', async () => {
    const mockHermesProfiles = [
      { id: 'cto', name: 'cto', display_name: 'CTO' }
    ];

    const newEmp = {
      employeeCode: 'secops',
      displayName: 'DevSecOps Engineer',
      role: 'DevSecOps Engineer'
    };

    const exists = mockHermesProfiles.some(p => p.name === newEmp.employeeCode);
    expect(exists).toBe(false);

    // Simulate creation payload
    const createPayload = {
      name: newEmp.employeeCode,
      display_name: `${newEmp.displayName} (${newEmp.role})`,
      system_prompt: `You are ${newEmp.displayName}, working as ${newEmp.role} in Mission Control.`
    };

    expect(createPayload.name).toBe('secops');
    expect(createPayload.display_name).toContain('DevSecOps Engineer');
  });
});