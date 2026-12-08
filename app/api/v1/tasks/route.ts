import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getAuthUser } from '@/utils/auth';
import { rateLimit } from '@/utils/rate-limit';
import { createAuditLog } from '@/utils/audit';
import { emitEvent } from '@/lib/event-bus';

const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const status = searchParams.get('status');
    const assignedId = searchParams.get('assignedId');

    const where: any = {};
    if (projectId) where.projectId = projectId;
    if (status) where.status = status;
    if (assignedId) where.assignedId = assignedId;

    const tasks = await prisma.task.findMany({
      where,
      include: {
        project: true,
        parentTask: true,
        subtasks: true,
        assignments: { include: { employee: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ tasks });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!rateLimit(`task-create:${user.id}`)) return NextResponse.json({ error: 'Rate limited' }, { status: 429 });
  const body = await req.json();
  const {
    projectId,
    parentTaskId,
    title,
    description,
    status = 'BACKLOG',
    priority = 1,
    canonicalOwner = 'MISSION_CONTROL',
    externalId,
    externalUrl,
    assignedId,
    delegationMode = 'INDEPENDENT',
    acceptanceCriteria
  } = body;

  if (!projectId || !title) {
    return NextResponse.json({ error: 'projectId and title are required' }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: {
      projectId,
      parentTaskId,
      title,
      description: description || '',
      status,
      priority,
      canonicalOwner,
      externalId,
      externalUrl,
      assignedId,
      delegationMode,
      acceptanceCriteria,
      assignments: assignedId ? {
        create: { employeeId: assignedId }
      } : undefined
    },
    include: {
      project: true,
      parentTask: true,
      subtasks: true,
      assignments: { include: { employee: true } }
    }
  });

  emitEvent('task.created', task);
  await createAuditLog({ actorId: user.id, action: 'TASK_CREATED', resource: task.id, meta: task });
  return NextResponse.json(task, { status: 201 });
}
