import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

interface Params {
  id: string;
}

// Delegation Policy Matrix
// Defines subtask routing based on parent task specialization requirements
const DELEGATION_FLOWS: Record<string, Array<{ role: string; specialization?: string }>> = {
  'CTO': [
    { role: 'Solution Architect' },
    { role: 'DevSecOps Engineer' }
  ],
  'Project Manager': [
    { role: 'Business Analyst' },
    { role: 'Solution Architect' },
    { role: 'QA Engineer' }
  ],
  'Product Manager': [
    { role: 'Business Analyst' },
    { role: 'UI/UX Designer' }
  ],
  'Business Analyst': [
    { role: 'Solution Architect' }
  ],
  'Solution Architect': [
    { role: 'Backend Engineer' },
    { role: 'Frontend Engineer' }
  ]
};

// POST /api/v1/tasks/:id/delegate — Delegation Policy Execution
export async function POST(req: NextRequest, { params }: { params: Promise<Params> }) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const { mode = 'HIERARCHICAL', targetEmployeeId } = body;

    const parentTask = await prisma.task.findUnique({
      where: { id },
      include: { assignments: { include: { employee: true } } }
    });

    if (!parentTask) {
      return NextResponse.json({ error: 'Parent task not found' }, { status: 404 });
    }

    const currentAssignee = parentTask.assignments[0]?.employee;

    // Independent Direct Delegation to specific employee
    if (mode === 'INDEPENDENT' && targetEmployeeId) {
      const targetEmp = await prisma.employee.findUnique({ where: { id: targetEmployeeId } });
      if (!targetEmp) {
        return NextResponse.json({ error: 'Target employee not found' }, { status: 404 });
      }

      const updatedTask = await prisma.task.update({
        where: { id },
        data: {
          assignedId: targetEmp.id,
          delegationMode: 'INDEPENDENT',
          status: 'ASSIGNED',
          assignments: {
            deleteMany: {},
            create: { employeeId: targetEmp.id }
          }
        },
        include: { assignments: { include: { employee: true } } }
      });

      return NextResponse.json({
        message: 'Independent delegation complete',
        task: updatedTask
      });
    }

    // Hierarchical Delegation based on Role & Policy
    if (!currentAssignee) {
      return NextResponse.json({ error: 'Parent task must be assigned to an employee before hierarchical delegation' }, { status: 400 });
    }

    const nextRoles = DELEGATION_FLOWS[currentAssignee.role] || [];
    if (nextRoles.length === 0) {
      return NextResponse.json({ message: 'No delegation flow defined for current assignee role', task: parentTask });
    }

    // Create child tasks based on role policy
    const createdSubtasks = [];
    for (const flow of nextRoles) {
      // Find candidate employee matching role
      const candidate = await prisma.employee.findFirst({
        where: { role: flow.role }
      });

      if (candidate) {
        const subtask = await prisma.task.create({
          data: {
            projectId: parentTask.projectId,
            parentTaskId: parentTask.id,
            title: `[Subtask] ${flow.role}: ${parentTask.title}`,
            description: `Delegated from ${currentAssignee.displayName} (${currentAssignee.role})`,
            status: 'ASSIGNED',
            priority: parentTask.priority,
            canonicalOwner: parentTask.canonicalOwner,
            assignedId: candidate.id,
            delegationMode: 'HIERARCHICAL',
            assignments: {
              create: { employeeId: candidate.id }
            }
          },
          include: { assignments: { include: { employee: true } } }
        });
        createdSubtasks.push(subtask);
      }
    }

    // Update parent status
    const updatedParent = await prisma.task.update({
      where: { id },
      data: { status: 'IN_PROGRESS', delegationMode: 'HIERARCHICAL' },
      include: { subtasks: true }
    });

    return NextResponse.json({
      message: `Hierarchical delegation created ${createdSubtasks.length} subtasks`,
      parentTask: updatedParent,
      subtasks: createdSubtasks
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
