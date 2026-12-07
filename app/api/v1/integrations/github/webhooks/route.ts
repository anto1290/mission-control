import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

// POST /api/v1/integrations/github/webhooks — GitHub Webhook endpoint
export async function POST(req: NextRequest) {
  try {
    const secret = process.env.GITHUB_WEBHOOK_SECRET;
    const bodyText = await req.text();

    // Verify GitHub Webhook HMAC Signature if secret is configured
    if (secret) {
      const signature = req.headers.get('x-hub-signature-256');
      if (!signature) {
        return NextResponse.json({ error: 'Missing x-hub-signature-256 header' }, { status: 401 });
      }

      const hmac = crypto.createHmac('sha256', secret);
      const digest = 'sha256=' + hmac.update(bodyText).digest('hex');

      if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest))) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(bodyText);
    const eventType = req.headers.get('x-github-event');

    // Handle GitHub Issue events
    if (eventType === 'issues') {
      const { action, issue, repository } = payload;

      // Find or create matching Project
      let project = await prisma.project.findFirst({
        where: { code: repository.name }
      });

      if (!project) {
        project = await prisma.project.create({
          data: {
            code: repository.name,
            name: repository.full_name,
            status: 'ACTIVE'
          }
        });
      }

      // Map Issue status
      let taskStatus = 'BACKLOG';
      if (issue.state === 'closed') taskStatus = 'DONE';
      else if (issue.assignee) taskStatus = 'ASSIGNED';

      // Upsert Task from GitHub Issue
      const existingTask = await prisma.task.findFirst({
        where: { externalId: String(issue.id) }
      });

      if (existingTask) {
        await prisma.task.update({
          where: { id: existingTask.id },
          data: {
            title: issue.title,
            description: issue.body || '',
            status: taskStatus,
            externalUrl: issue.html_url
          }
        });
      } else {
        await prisma.task.create({
          data: {
            projectId: project.id,
            title: issue.title,
            description: issue.body || '',
            status: taskStatus,
            canonicalOwner: 'GITHUB',
            externalId: String(issue.id),
            externalUrl: issue.html_url,
            priority: 2
          }
        });
      }

      return NextResponse.json({ ok: true, processed: 'issues', action });
    }

    return NextResponse.json({ ok: true, ignoredEvent: eventType });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
