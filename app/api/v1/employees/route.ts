import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// Temporarily, in-mem event; ponytail: swap to websocket/event-bus for large scale
const listeners: ((event:any)=>void)[] = [];

export async function GET(req: NextRequest) {
  const employees = await prisma.employee.findMany({ include: { department:true, assignments:true } });
  return NextResponse.json({ employees });
}
export async function POST(req: NextRequest) {
  const body = await req.json();
  const created = await prisma.employee.create({ data: body });
  listeners.forEach(fn=>fn({ type:'employee.created', employee: created }))
  return NextResponse.json(created, { status: 201 });
}
// Simple subscribe for demo
export function onEmployeeEvent(fn: (event:any)=>void) { listeners.push(fn); }