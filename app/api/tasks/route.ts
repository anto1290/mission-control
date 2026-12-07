import { NextResponse } from 'next/server';
import {
  getTasks,
  createTask,
  getAssignees,
  getStats,
  getActiveWorkers,
} from '@/lib/api-remote';

// GET /api/tasks — full board + stats + active workers
// Query params: ?board=<slug>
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

// POST /api/tasks — create a new task
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.title || !String(body.title).trim()) {
      return NextResponse.json({ error: 'title is required' }, { status: 400 });
    }
    const { searchParams } = new URL(request.url);
    const board = searchParams.get('board') || undefined;
    const result = await createTask(body, board);
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || String(error) }, { status: 503 });
  }
}
