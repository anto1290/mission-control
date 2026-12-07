import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// POST — run one synchronous agent turn in a session
// Body: { input, model?, provider?, instructions?, idempotencyKey? }
// Query: ?stream=true  → SSE response
export async function POST(request: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) {
      return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    }
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const stream = searchParams.get('stream') === 'true';
    const body = await request.json().catch(() => ({}));

    if (stream) {
      const res = await client.sessionChatStream(id, body);
      return res;
    }

    const data = await client.sessionChat(id, body);
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
