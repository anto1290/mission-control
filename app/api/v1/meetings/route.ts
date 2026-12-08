import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getAuthUser } from '@/utils/auth';
import { rateLimit } from '@/utils/rate-limit';
import { createAuditLog } from '@/utils/audit';
import { emitEvent } from '@/lib/event-bus';

const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const organizerId = searchParams.get('organizerId');
  const where = organizerId ? { organizerId } : {};
  const meetings = await prisma.meeting.findMany({
    where, include: { organizer: true, participants: { include: { employee: true } } },
    orderBy: { scheduledAt: 'asc' }
  });
  return NextResponse.json({ meetings });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!rateLimit(`meeting-create:${user.id}`)) return NextResponse.json({ error: 'Rate limited' }, { status: 429 });
  const body = await req.json();
  const { title, scheduledAt, organizerId, participantIds } = body;
  if (!title || !scheduledAt || !organizerId) return NextResponse.json({ error: 'title, scheduledAt, organizerId required' }, { status: 400 });
  const meeting = await prisma.meeting.create({
    data: {
      title,
      scheduledAt: new Date(scheduledAt),
      organizerId,
      participants: {
        create: (participantIds || []).map((employeeId: string) => ({ employeeId }))
      }
    },
    include: { organizer: true, participants: { include: { employee: true } } }
  });
  emitEvent('meeting.created', meeting);
  await createAuditLog({ actorId: user.id, action: 'MEETING_CREATED', resource: meeting.id, meta: meeting });
  return NextResponse.json(meeting, { status: 201 });
}