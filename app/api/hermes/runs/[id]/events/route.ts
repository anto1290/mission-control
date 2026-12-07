import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// GET — SSE event stream for a run
export async function GET(_req: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) {
      return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    }
    const { id } = await params;
    const res = await client.streamRunEvents(id);
    return res;
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
