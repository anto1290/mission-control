import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

// GET — list all scheduled jobs
export async function GET() {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const jobs = await client.listJobs();
    return NextResponse.json({ jobs, total: jobs.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}

// POST — create a scheduled job
// Body: { name?, prompt?, schedule?, skills?, provider? }
export async function POST(request: Request) {
  try {
    const client = getHermesClient();
    if (!client.configured) return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    const body = await request.json();
    const result = await client.createJob(body);
    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
