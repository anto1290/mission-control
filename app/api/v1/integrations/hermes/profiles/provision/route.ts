import { NextRequest, NextResponse } from 'next/server';

// POST /api/v1/integrations/hermes/profiles/provision — Ensure Hermes Profile exists for an Employee
export async function POST(req: NextRequest) {
  const hermesUrl = process.env.HERMES_API_URL || 'http://localhost:8642';
  const hermesToken = process.env.HERMES_API_TOKEN;

  if (!hermesToken) {
    return NextResponse.json({
      provisioned: false,
      status: 'UNCONFIGURED',
      message: 'HERMES_API_TOKEN is not configured'
    }, { status: 503 });
  }

  try {
    const body = await req.json();
    const { employeeCode, displayName, role, systemPrompt } = body;

    if (!employeeCode || !displayName) {
      return NextResponse.json({ error: 'employeeCode and displayName are required' }, { status: 400 });
    }

    const headers = {
      'Authorization': `Bearer ${hermesToken}`,
      'Content-Type': 'application/json'
    };

    // 1. Check existing profiles in Hermes
    const listRes = await fetch(`${hermesUrl}/api/profiles`, { headers });
    let existingProfiles: any[] = [];
    if (listRes.ok) {
      const data = await listRes.json();
      existingProfiles = Array.isArray(data) ? data : data.profiles || [];
    }

    const matchedProfile = existingProfiles.find(
      (p: any) => p.name === employeeCode || p.id === employeeCode || p.display_name === displayName
    );

    if (matchedProfile) {
      return NextResponse.json({
        provisioned: true,
        alreadyExisted: true,
        profile: matchedProfile
      });
    }

    // 2. Profile does not exist -> Create in Hermes
    const createPayload = {
      name: employeeCode,
      display_name: `${displayName} (${role || 'Agent'})`,
      system_prompt: systemPrompt || `You are ${displayName}, working as ${role || 'Agent'} in Mission Control.`,
      model: 'default'
    };

    const createRes = await fetch(`${hermesUrl}/api/profiles`, {
      method: 'POST',
      headers,
      body: JSON.stringify(createPayload)
    });

    if (!createRes.ok) {
      const errText = await createRes.text();
      return NextResponse.json({
        provisioned: false,
        status: `HTTP_${createRes.status}`,
        error: `Failed to create profile in Hermes: ${errText}`
      }, { status: createRes.status });
    }

    const newProfile = await createRes.json();

    return NextResponse.json({
      provisioned: true,
      alreadyExisted: false,
      profile: newProfile
    }, { status: 201 });

  } catch (error: any) {
    return NextResponse.json({
      provisioned: false,
      status: 'UNAVAILABLE',
      error: error.message
    }, { status: 502 });
  }
}
