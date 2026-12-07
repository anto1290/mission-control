import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// POST — resolve an approval request for a run
// Body: { decision: 'approve' | 'deny', reason?: string }
export async function POST(request: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    const body = await request.json();
    if (!['approve', 'deny'].includes(body.decision)) {
      return NextResponse.json({ error: "decision must be 'approve' or 'deny'" }, { status: 400 });
    }
    await client.approveRun(id, body.decision, body.reason);
    return NextResponse.json({ ok: true, decision: body.decision });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
