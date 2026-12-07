import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

// GET — list sessions
// Query: ?limit=20&offset=0&source=&include_children=true
export async function GET(request: Request) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit') ? Number(searchParams.get('limit')) : undefined;
    const offset = searchParams.get('offset') ? Number(searchParams.get('offset')) : undefined;
    const source = searchParams.get('source') || undefined;
    const includeChildren = searchParams.get('include_children') === 'true' ? true : undefined;
    const sessions = await client.listSessions({ limit, offset, source, includeChildren });
    return NextResponse.json({ sessions, total: sessions.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}

// POST — create a new session (only when the upstream supports it).
// The dashboard spec (openapi.json) exposes GET /api/sessions (list) only;
// creation may not be supported. Surface 501 when upstream returns a 405/404.
export async function POST(request: Request) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const body = await request.json().catch(() => ({}));
    const result = await client.createSession(body);
    return NextResponse.json(result, { status: 201 });
  } catch (e: any) {
    // 404/405 from upstream = endpoint unsupported → 501 Not Implemented.
    if (e?.status === 404 || e?.status === 405) {
      return NextResponse.json({ error: 'Session create is not supported by this Hermes API version', unsupported: true }, { status: 501 });
    }
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
