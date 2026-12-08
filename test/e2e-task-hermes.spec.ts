import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';

const prisma = new PrismaClient();

// Mock Hermes HTTP server (simple in-memory)
let hermesRuns: any[] = [];
const hermesServer = createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/v1/runs') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      const payload = JSON.parse(body);
      const run = { id: `run-${Date.now()}`, status: 'completed', output: 'ok', payload };
      hermesRuns.push(run);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(run));
    });
  } else if (req.method === 'GET' && req.url?.startsWith('/v1/runs/')) {
    const id = req.url.split('/v1/runs/')[1];
    const run = hermesRuns.find(r => r.id === id);
    if (run) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(run));
    } else {
      res.writeHead(404);
      res.end();
    }
  } else {
    res.writeHead(404);
    res.end();
  }
});
const HERMES_PORT = 8643;
hermesServer.listen(HERMES_PORT);

// Mock WebSocket event bus for office
const wss = new WebSocketServer({ port: 3002 });
wss.on('connection', (ws) => {
  ws.on('message', () => {});
});

describe('E2E Task → Delegate → Execute → Hermes → Office WS', () => {
  beforeAll(async () => {
    await prisma.$connect();
    await prisma.task.deleteMany({});
    await prisma.employee.deleteMany({});
    await prisma.project.deleteMany({});
  });

  afterAll(async () => {
    await prisma.$disconnect();
    hermesServer.close();
    wss.close();
  });

  it('creates project, employee, task, delegates, executes via Hermes, syncs status, broadcasts WS', async () => {
    // 1. Create project
    const project = await prisma.project.create({
      data: { code: 'E2E', name: 'E2E Test Project', status: 'ACTIVE' }
    });

    // 2. Create employee (PM)
    const pm = await prisma.employee.create({
      data: { employeeCode: 'pm-e2e', displayName: 'PM E2E', role: 'Project Manager', departmentId: (await prisma.department.findFirst())!.id }
    });

    // 3. Create task assigned to PM
    const task = await prisma.task.create({
      data: {
        projectId: project.id,
        title: 'E2E Task',
        description: 'Integration test task',
        status: 'READY',
        assignedId: pm.id,
        delegationMode: 'INDEPENDENT',
        acceptanceCriteria: 'Hermes run succeeds'
      }
    });

    // 4. Delegate task (independent) to Backend Engineer
    const be = await prisma.employee.create({
      data: { employeeCode: 'be-e2e', displayName: 'BE E2E', role: 'Backend Engineer', departmentId: (await prisma.department.findFirst())!.id }
    });
    await prisma.task.update({ where: { id: task.id }, data: { assignedId: be.id, status: 'ASSIGNED' } });

    // 5. Execute task via Hermes (call mock Hermes)
    const hermesUrl = `http://localhost:${HERMES_PORT}/v1/runs`;
    const execRes = await fetch(hermesUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: task.title,
        system_prompt: `You are ${be.displayName}, working as ${be.role}.`,
        metadata: { taskId: task.id, employeeId: be.id }
      })
    });
    expect(hermesRes.ok).toBe(true);
    const run = await hermesRes.json();
    expect(run.status).toBe('completed');

    // 6. Update task status to IN_PROGRESS then DONE
    await prisma.task.update({ where: { id: task.id }, data: { status: 'IN_PROGRESS' } });
    await prisma.task.update({ where: { id: task.id }, data: { status: 'DONE' } });

    // 7. Verify audit log
    const audit = await prisma.auditLog.findFirst({ where: { resource: task.id, action: 'TASK_CREATED' } });
    expect(audit).toBeTruthy();

    // 8. WebSocket broadcast event (simulate office WS client)
    const wsEventPromise = new Promise(resolve => {
      const ws = new WebSocket('ws://localhost:3002');
      ws.onopen = () => ws.send(JSON.stringify({ type: 'test' }));
      ws.onmessage = (msg) => {
        const evt = JSON.parse(msg.data);
        if (evt.type === 'task.executed') resolve(evt);
      };
    });

    // Simulate emit from backend (using lib/event-bus)
    const { emitEvent } = await import('../lib/event-bus');
    emitEvent('task.executed', { taskId: task.id, runId: run.id });

    const evt = await Promise.race([wsEventPromise, new Promise((_, rej) => setTimeout(() => rej(new Error('WS timeout')), 1000))]);
    expect(evt.type).toBe('task.executed');
    expect(evt.payload.taskId).toBe(task.id);
  });
});