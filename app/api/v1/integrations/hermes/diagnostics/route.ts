import { NextRequest, NextResponse } from 'next/server';
// import Hermes client real; ponytail: only fetch basic for now
export async function GET() {
  const url = process.env.HERMES_API_URL;
  const token = process.env.HERMES_API_TOKEN;
  if (!url || !token) return NextResponse.json({ status:'UNCONFIGURED', url:null });
  try {
    const r = await fetch(url+'/health', { headers:{ Authorization:`Bearer ${token}` } });
    const ok = r.ok && (await r.json()).status==='ready';
    return NextResponse.json({ status: ok?'READY':'DEGRADED', code:r.status, url });
  } catch(e) { return NextResponse.json({ status:'UNAVAILABLE', error:(e as Error).message }); }
}