import { NextResponse } from 'next/server';

// Server-side only: the Hermes bearer token is read from the server
// environment. It never reaches the client bundle.
const HERMES_API_URL = process.env.HERMES_API_URL || 'https://iyxfrf42-hermes.adacode.ai';
const HERMES_API_TOKEN = process.env.HERMES_API_TOKEN || '';

export async function GET() {
  if (!HERMES_API_TOKEN) {
    return NextResponse.json({
      authenticated: false,
      reason: 'HERMES_API_TOKEN not configured on server',
    });
  }

  try {
    const response = await fetch(`${HERMES_API_URL}/api/auth/me`, {
      headers: { 'Authorization': `Bearer ${HERMES_API_TOKEN}` },
    });

    if (!response.ok) {
      return NextResponse.json({
        authenticated: false,
        reason: `Hermes returned HTTP ${response.status}`,
      }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json({ authenticated: true, ...data });
  } catch (error) {
    return NextResponse.json(
      { authenticated: false, reason: 'Failed to reach Hermes auth endpoint' },
      { status: 503 },
    );
  }
}
