import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

export async function GET() {
  try {
    const client = getHermesClient();
    if (!client.configured) {
      return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    }
    const caps = await client.getCapabilities();
    return NextResponse.json(caps);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 503 });
  }
}
