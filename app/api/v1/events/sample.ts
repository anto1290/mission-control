// Minimal in-process event bus for demo: push to listener array
import { NextRequest, NextResponse } from 'next/server';
let events: any[] = [];
export async function POST(req: NextRequest) {
  const body = await req.json();
  // In a real app, broadcast to WS, persist to audit, etc
  events.push({ ...body, timestamp: Date.now() });
  return NextResponse.json({ ok: true });
}
export async function GET() {
  return NextResponse.json(events);
}