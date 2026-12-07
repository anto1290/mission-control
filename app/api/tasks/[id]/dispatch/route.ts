import { NextResponse } from 'next/server';
import { dispatchTasks } from '@/lib/api-remote';

interface Params {
  id: string;
}

// POST /api/tasks/[id]/dispatch — trigger dispatch for ready tasks
// Body: { board?, dryRun?, max? }
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const board = body.board || undefined;
    const dryRun = body.dryRun ?? false;
    const max = body.max ?? undefined;
    const result = await dispatchTasks(board, dryRun, max);
    return NextResponse.json({ ok: true, ...result });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || String(error) }, { status: 503 });
  }
}