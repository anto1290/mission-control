import { NextRequest, NextResponse } from 'next/server';

// GET /api/v1/integrations/github/diagnostics — Diagnostics & Health check
export async function GET() {
  const token = process.env.GITHUB_TOKEN;
  const secretConfigured = !!process.env.GITHUB_WEBHOOK_SECRET;

  if (!token) {
    return NextResponse.json({
      status: 'UNCONFIGURED',
      webhookSecretConfigured: secretConfigured,
      message: 'GITHUB_TOKEN environment variable is missing'
    });
  }

  try {
    const res = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `token ${token}`,
        'User-Agent': 'Mission-Control-AI'
      }
    });

    if (!res.ok) {
      return NextResponse.json({
        status: 'DEGRADED',
        code: res.status,
        webhookSecretConfigured: secretConfigured,
        message: `GitHub API returned status HTTP ${res.status}`
      });
    }

    const userData = await res.json();
    return NextResponse.json({
      status: 'READY',
      user: userData.login,
      webhookSecretConfigured: secretConfigured
    });

  } catch (error: any) {
    return NextResponse.json({
      status: 'UNAVAILABLE',
      error: error.message
    }, { status: 500 });
  }
}
