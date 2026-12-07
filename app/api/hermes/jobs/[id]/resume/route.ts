import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// POST — resume a paused scheduled job
export async function POST(_req: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    await client.resumeJob(id);
    return NextResponse.json({ ok: true, paused: false });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
