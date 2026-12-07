import { NextResponse } from 'next/server';
import { addComment } from '@/lib/api-remote';

interface Params {
  id: string;
}

// POST /api/tasks/[id]/comments — add a comment to a task
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    if (!body.body || !String(body.body).trim()) {
      return NextResponse.json({ error: 'comment body is required' }, { status: 400 });
    }
    const { searchParams } = new URL(request.url);
    const board = searchParams.get('board') || undefined;
    const result = await addComment(id, String(body.body), board);
    return NextResponse.json({ ok: true, id, comment: result });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || String(error) }, { status: 503 });
  }
}