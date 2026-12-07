import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// GET — poll run status (reconciliation after SSE disconnect)
export async function GET(_req: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    const run = await client.getRun(id);
    return NextResponse.json(run);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}

// DELETE — stop a running run (POST /stop; DELETE on the route is a convenience)
export async function DELETE(_req: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    await client.stopRun(id);
    // A stop request does NOT mean the run has completed.
    // The actual terminal state is observed via the events stream or by re-polling GET.
    return NextResponse.json({ ok: true, note: 'stop requested; terminal state will be confirmed by event stream or re-poll' });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
