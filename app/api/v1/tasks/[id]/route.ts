import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

interface Params {
  id: string;
}

// GET /api/v1/tasks/:id — get task details
export async function GET(req: NextRequest, { params }: { params: Promise<Params> }) {
  try {
    const { id } = await params;
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        project: true,
        parentTask: true,
        subtasks: { include: { assignments: { include: { employee: true } } } },
        assignments: { include: { employee: true } }
      }
    });

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json(task);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/v1/tasks/:id — update task
export async function PATCH(req: NextRequest, { params }: { params: Promise<Params> }) {
  try {
    const { id } = await params;
    const body = await req.json();

    const {
      title,
      description,
      status,
      priority,
      assignedId,
      delegationMode,
      acceptanceCriteria,
      externalId,
      externalUrl
    } = body;

    const task = await prisma.task.update({
      where: { id },
      data: {
        title,
        description,
        status,
        priority,
        assignedId,
        delegationMode,
        acceptanceCriteria,
        externalId,
        externalUrl,
        assignments: assignedId ? {
          deleteMany: {},
          create: { employeeId: assignedId }
        } : undefined
      },
      include: {
        project: true,
        assignments: { include: { employee: true } }
      }
    });

    return NextResponse.json(task);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
