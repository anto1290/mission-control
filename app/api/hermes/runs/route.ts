import { NextResponse } from 'next/server';
import { getHermesClient } from '@/lib/hermes-api';

// GET — run list is not exposed by the upstream Hermes API server.
// There is no GET /v1/runs (list) endpoint; only POST /v1/runs (create) and
// GET /v1/runs/{run_id} (single) exist. We return an explicit "unsupported"
// marker so the UI shows an honest empty/unsupported state rather than
// fabricating a run history. Individual runs can still be tracked by ID.
export async function GET() {
  const client = getHermesClient();
  if (!client.configured) {
    return NextResponse.json({ runs: [], unsupported: true, noUpstreamList: true }, { status: 503 });
  }
  return NextResponse.json({
    runs: [],
    unsupported: true,
    noUpstreamList: true,
    reason: 'No GET /v1/runs (list) endpoint in this Hermes API server version; track runs by ID.',
  });
}

// POST — create a new Hermes run with idempotency key
// Body: { input, sessionId?, instructions?, model?, provider? }
export async function POST(request: Request) {
  try {
    const client = getHermesClient();
    if (!client.configured) {
      return NextResponse.json({ error: 'HERMES_API_TOKEN not configured' }, { status: 503 });
    }
    const body = await request.json();
    if (!body.input || typeof body.input !== 'string') {
      return NextResponse.json({ error: 'input is required' }, { status: 400 });
    }
    const result = await client.createRun(body.input, {
      sessionId: body.sessionId,
      instructions: body.instructions,
      conversationHistory: body.conversationHistory,
      previousResponseId: body.previousResponseId,
      model: body.model,
      provider: body.provider,
      idempotencyKey: body.idempotencyKey,
    });
    return NextResponse.json(result, { status: result.replayed ? 200 : 202 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
