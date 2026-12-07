import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// GET — session metadata
export async function GET(_req: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    const session = await client.getSession(id);
    return NextResponse.json(session);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}

// PATCH — update title or end_reason
export async function PATCH(request: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    const body = await request.json();
    const result = await client.patchSession(id, body);
    return NextResponse.json({ ok: true, result });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}

// DELETE — delete a session
export async function DELETE(_req: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    await client.deleteSession(id);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
