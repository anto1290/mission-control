import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

export async function GET() {
  try {
    const client = getHermesClient();
    if (!client.configured) {
      return NextResponse.json({
        level: 'unavailable',
        error: 'HERMES_API_TOKEN not configured on server',
        liveness: 'unknown',
        readiness: null,
        checkedAt: new Date().toISOString(),
      });
    }
    const health = await client.checkHealth();
    return NextResponse.json(health);
  } catch (e: any) {
    return NextResponse.json(
      { level: 'unavailable', liveness: 'down', readiness: null, error: e.message, checkedAt: new Date().toISOString() },
      { status: 503 },
    );
  }
}
