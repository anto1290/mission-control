import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

// GET — list available Hermes skills
export async function GET() {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const skills = await client.listSkills();
    return NextResponse.json({ skills, count: skills.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
