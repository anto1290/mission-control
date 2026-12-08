import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getAuthUser } from '@/utils/auth';
import { rateLimit } from '@/utils/rate-limit';
import { createAuditLog } from '@/utils/audit';
import { emitEvent } from '@/lib/event-bus';

const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
  const employees = await prisma.employee.findMany({ include: { department: true, assignments: { include: { task: true } } } });
  return NextResponse.json({ employees });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!rateLimit(`employee-create:${user.id}`)) return NextResponse.json({ error: 'Rate limited' }, { status: 429 });
  const body = await req.json();
  
  // 1. Create employee in Mission Control DB
  const created = await prisma.employee.create({ data: body });
  emitEvent('employee.created', created);
  await createAuditLog({ actorId: user.id, action: 'EMPLOYEE_CREATED', resource: created.id, meta: created });

  // 2. Automatically Provision Hermes Profile if runtime is reachable
  let hermesSync: any = { attempted: true, status: 'SKIPPED' };
  try {
    const origin = req.nextUrl.origin;
    const provRes = await fetch(`${origin}/api/v1/integrations/hermes/profiles/provision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        employeeCode: created.employeeCode,
        displayName: created.displayName,
        role: created.role,
        systemPrompt: `You are ${created.displayName}, working as ${created.role} in Mission Control AI.`
      })
    });
    if (provRes.ok) {
      hermesSync = await provRes.json();
    } else {
      hermesSync = { attempted: true, status: 'FAILED', httpStatus: provRes.status };
    }
  } catch (e: any) {
    hermesSync = { attempted: true, status: 'ERROR', error: e.message };
  }

  return NextResponse.json({
    employee: created,
    hermesProfileSync: hermesSync
  }, { status: 201 });
}