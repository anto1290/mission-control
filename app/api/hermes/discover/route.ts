import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

// Combined discovery: health + capabilities + models + skills + toolsets
export async function GET() {
  try {
    const client = getHermesClient();
    if (!client.configured) {
      return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    }
    const result = await client.discoverAll();
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 503 });
  }
}
