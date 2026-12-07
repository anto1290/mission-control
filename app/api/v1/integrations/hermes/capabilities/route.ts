import { NextRequest, NextResponse } from 'next/server';

// GET /api/v1/integrations/hermes/capabilities — Live Capability Discovery
export async function GET() {
  const hermesUrl = process.env.HERMES_API_URL || 'http://localhost:8642';
  const hermesToken = process.env.HERMES_API_TOKEN;

  if (!hermesToken) {
    return NextResponse.json({
      configured: false,
      error: 'HERMES_API_TOKEN is not configured in .env'
    }, { status: 503 });
  }

  try {
    const headers = { 'Authorization': `Bearer ${hermesToken}` };

    // Parallel fetch to Hermes discovery endpoints
    const [healthRes, capsRes, modelsRes, skillsRes] = await Promise.allSettled([
      fetch(`${hermesUrl}/health`, { headers }),
      fetch(`${hermesUrl}/v1/capabilities`, { headers }),
      fetch(`${hermesUrl}/v1/models`, { headers }),
      fetch(`${hermesUrl}/v1/skills`, { headers })
    ]);

    const health = healthRes.status === 'fulfilled' && healthRes.value.ok ? await healthRes.value.json() : null;
    const capabilities = capsRes.status === 'fulfilled' && capsRes.value.ok ? await capsRes.value.json() : null;
    const models = modelsRes.status === 'fulfilled' && modelsRes.value.ok ? await modelsRes.value.json() : [];
    const skills = skillsRes.status === 'fulfilled' && skillsRes.value.ok ? await skillsRes.value.json() : [];

    return NextResponse.json({
      configured: true,
      url: hermesUrl,
      health: health || { status: healthRes.status === 'fulfilled' ? `HTTP ${healthRes.value.status}` : 'UNREACHABLE' },
      capabilities: capabilities || { status: 'UNSUPPORTED_OR_OFFLINE' },
      models,
      skills
    });

  } catch (error: any) {
    return NextResponse.json({
      configured: true,
      url: hermesUrl,
      error: error.message,
      status: 'UNREACHABLE'
    }, { status: 502 });
  }
}
