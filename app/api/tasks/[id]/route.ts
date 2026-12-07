import { NextResponse } from 'next/server';
import {
  getTaskDetail,
  reassignTask,
  updateTaskStatus,
  completeTask,
} from '@/lib/api-remote';

interface Params {
  id: string;
}

// GET /api/tasks/[id] — full task detail (comments, runs, diagnostics)
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const board = searchParams.get('board') || undefined;
  try {
    const detail = await getTaskDetail(id, board);
    return NextResponse.json(detail);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || String(error) }, { status: 503 });
  }
}

// PATCH /api/tasks/[id] — update task status / assignee
// Body: { status?, assignee?, result?, reclaimFirst?, reason? }
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { searchParams } = new URL(request.url);
    const board = searchParams.get('board') || undefined;

    // Assignee change
    if (body.assignee !== undefined || body.reclaimFirst) {
      await reassignTask(
        id,
        body.assignee ?? null,
        board,
        body.reason,
        body.reclaimFirst,
      );
    }

    // Status change (use completeTask for 'done', updateTaskStatus for others)
    if (body.status) {
      if (body.status === 'done') {
        await completeTask(id, body.result, board);
      } else {
        const extra: Record<string, any> = {};
        if (body.result) extra.result = body.result;
        await updateTaskStatus(id, body.status, board, extra);
      }
    }

    return NextResponse.json({ ok: true, id });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || String(error) }, { status: 503 });
  }
}