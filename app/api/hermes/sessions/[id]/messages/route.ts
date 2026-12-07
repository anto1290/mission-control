import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

interface Params { id: string }

// GET — message history for a session
// Query: ?include_compacted=true&inline_images=false
export async function GET(request: Request, { params }: { params: Promise<Params> }) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const includeCompacted = searchParams.get('include_compacted') === 'true';
    const inlineImages = searchParams.get('inline_images') !== 'false' ? undefined : false;
    const messages = await client.getSessionMessages(id, { includeCompacted, inlineImages });
    return NextResponse.json({ messages });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
