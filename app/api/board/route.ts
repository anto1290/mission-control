import { NextResponse } from 'next/server';
import {
  getTasks,
  getStats,
  getAssignees,
  getActiveWorkers,
  createTask,
  completeTask,
  reassignTask,
  updateTaskStatus,
  addComment,
  dispatchTasks,
} from '@/lib/api-remote';

// GET /api/board — board view (tasks grouped by column) + stats
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const board = searchParams.get('board') || undefined;
  try {
    const [boardData, stats, assignees, workers] = await Promise.all([
      getTasks(board),
      getStats(board).catch(() => null),
      getAssignees(board).catch(() => null),
      getActiveWorkers(board).catch(() => null),
    ]);
    // getAssignees may return { profiles: [...] } or a bare array
    const assigneeArr: any[] = Array.isArray(assignees) ? assignees : (assignees?.profiles || assignees?.assignees || []);
    return NextResponse.json({
      tasks: boardData.tasks.data,
      total: boardData.tasks.total,
      stats,
      assignees: assigneeArr,
      activeWorkers: workers,
      fetchedAt: boardData.fetchedAt,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || String(error) }, { status: 503 });
  }
}

// POST /api/board — action dispatch
// Body: { action: 'create'|'complete'|'reassign'|'status'|'comment'|'dispatch', ... }
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { searchParams } = new URL(request.url);
    const board = searchParams.get('board') || undefined;

    switch (body.action) {
      case 'create': {
        if (!body.title) return NextResponse.json({ error: 'title is required' }, { status: 400 });
        const result = await createTask(body, board);
        return NextResponse.json({ ok: true, result }, { status: 201 });
      }
      case 'complete': {
        if (!body.id) return NextResponse.json({ error: 'id is required' }, { status: 400 });
        const result = await completeTask(body.id, body.result, board);
        return NextResponse.json({ ok: true, result });
      }
      case 'reassign': {
        if (!body.id || !body.profile)
          return NextResponse.json({ error: 'id and profile are required' }, { status: 400 });
        const result = await reassignTask(body.id, body.profile, board, body.reason, body.reclaimFirst);
        return NextResponse.json({ ok: true, result });
      }
      case 'status': {
        if (!body.id || !body.status)
          return NextResponse.json({ error: 'id and status are required' }, { status: 400 });
        const result = await updateTaskStatus(body.id, body.status, board, body);
        return NextResponse.json({ ok: true, result });
      }
      case 'comment': {
        if (!body.id || !body.body)
          return NextResponse.json({ error: 'id and body are required' }, { status: 400 });
        const result = await addComment(body.id, String(body.body), board);
        return NextResponse.json({ ok: true, result });
      }
      case 'dispatch': {
        const result = await dispatchTasks(board, body.dryRun, body.max);
        return NextResponse.json({ ok: true, result });
      }
      default:
        return NextResponse.json({ error: `Unknown action: ${body.action}` }, { status: 400 });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message || String(error) }, { status: 503 });
  }
}