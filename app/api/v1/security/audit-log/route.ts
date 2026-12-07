import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Security RBAC Middleware Helper
export async function checkPermission(employeeId: string, requiredRole: string) {
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) return false;

  const rolesHierarchy: Record<string, number> = {
    'CTO': 100,
    'Project Manager': 80,
    'Product Manager': 80,
    'Solution Architect': 70,
    'DevSecOps Engineer': 70,
    'SOC Audit Engineer': 70,
    'Business Analyst': 50,
    'Backend Engineer': 50,
    'Frontend Engineer': 50,
    'Mobile Engineer': 50,
    'QA Engineer': 50,
    'UI/UX Designer': 50
  };

  const userLevel = rolesHierarchy[employee.role] || 0;
  const requiredLevel = rolesHierarchy[requiredRole] || 0;

  return userLevel >= requiredLevel;
}

// Security Audit Log Creator
export async function logAuditEvent(action: string, actorId: string, targetResource: string, metadata?: any) {
  // Ponytail: write directly to DB / audit table when audit schema is expanded
  console.log(`[SOC AUDIT LOG] ${new Date().toISOString()} | Actor: ${actorId} | Action: ${action} | Resource: ${targetResource}`, metadata || '');
}

// POST /api/v1/security/audit-log — Record security audit log entry
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, actorId, targetResource, metadata } = body;

    if (!action || !actorId) {
      return NextResponse.json({ error: 'action and actorId are required' }, { status: 400 });
    }

    await logAuditEvent(action, actorId, targetResource, metadata);

    return NextResponse.json({ ok: true, timestamp: new Date().toISOString() });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
