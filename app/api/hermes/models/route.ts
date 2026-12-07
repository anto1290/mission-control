import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

// GET — list Hermes models (OpenAI-compatible)
export async function GET() {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const models = await client.listModels();
    return NextResponse.json({ models });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
