import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// POST — fork a session (optional; not all API server versions support it).
// Body: { title?, source? }
export async function POST(request: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const result = await client.forkSession(id, body);
    return NextResponse.json(result, { status: 201 });
  } catch (e: any) {
    if (e?.status === 404 || e?.status === 405) {
      return NextResponse.json({ error: 'Session fork is not supported by this Hermes API version', unsupported: true }, { status: 501 });
    }
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
