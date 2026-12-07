import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

interface Params {
  id: string;
}

// POST /api/v1/tasks/:id/execute — Execute task via Hermes API
export async function POST(req: NextRequest, { params }: { params: Promise<Params> }) {
  try {
    const { id } = await params;
    const task = await prisma.task.findUnique({
      where: { id },
      include: { assignments: { include: { employee: true } } }
    });

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const hermesUrl = process.env.HERMES_API_URL;
    const hermesToken = process.env.HERMES_API_TOKEN;

    if (!hermesUrl || !hermesToken) {
      return NextResponse.json({
        error: 'HERMES_API_URL or HERMES_API_TOKEN is not configured',
        status: 'UNCONFIGURED'
      }, { status: 503 });
    }

    // Prepare execution payload for Hermes
    const assignee = task.assignments[0]?.employee;
    const systemPrompt = assignee 
      ? `You are ${assignee.displayName}, working as ${assignee.role} in Mission Control AI.`
      : 'You are an AI assistant in Mission Control AI.';

    const runPayload = {
      prompt: `${task.title}\n\n${task.description || ''}\n\nAcceptance Criteria:\n${task.acceptanceCriteria || 'None specified'}`,
      system_prompt: systemPrompt,
      metadata: {
        taskId: task.id,
        projectId: task.projectId,
        employeeId: assignee?.id
      }
    };

    // Trigger Hermes run
    const res = await fetch(`${hermesUrl}/v1/runs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${hermesToken}`,
        'Idempotency-Key': `task-exec-${task.id}-${Date.now()}`
      },
      body: JSON.stringify(runPayload)
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({
        error: `Hermes execution request failed: HTTP ${res.status}`,
        details: errText
      }, { status: res.status });
    }

    const runData = await res.json();

    // Update Task status to IN_PROGRESS
    const updatedTask = await prisma.task.update({
      where: { id },
      data: { status: 'IN_PROGRESS' }
    });

    return NextResponse.json({
      message: 'Task execution started on Hermes agent',
      task: updatedTask,
      run: runData
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
