export type Role =
  | 'CTO'
  | 'Project Manager'
  | 'Product Manager'
  | 'Business Analyst'
  | 'Solution Architect'
  | 'UI/UX Designer'
  | 'Backend Engineer'
  | 'Frontend Engineer'
  | 'Mobile Engineer'
  | 'QA Engineer'
  | 'DevSecOps Engineer'
  | 'SOC Audit Engineer';

export function canAudit(actor: { role: Role }) {
  return actor.role === 'SOC Audit Engineer' || actor.role === 'CTO';
}
export function canApprove(actor: { role: Role }) {
  return actor.role === 'CTO' || actor.role === 'SOC Audit Engineer' || actor.role === 'Product Manager';
}
export function canManageTask(actor: { role: Role }) {
  return actor.role === 'CTO' || actor.role === 'Project Manager' || actor.role === 'Solution Architect';
}
