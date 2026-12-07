import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

// GET — list available toolsets
export async function GET() {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const toolsets = await client.listToolsets();
    return NextResponse.json({ toolsets, count: toolsets.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
