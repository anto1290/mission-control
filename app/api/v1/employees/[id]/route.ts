import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import * as yaml from 'js-yaml';

const prisma = new PrismaClient();

interface Params {
  id: string;
}

// GET /api/v1/employees/:id — Get Employee details
export async function GET(req: NextRequest, { params }: { params: Promise<Params> }) {
  try {
    const { id } = await params;
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: { department: true, assignments: { include: { task: true } } }
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    return NextResponse.json(employee);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/v1/employees/:id — Update Agent (Status, Model, Role, Description, Soul/Prompt)
export async function PATCH(req: NextRequest, { params }: { params: Promise<Params> }) {
  try {
    const { id } = await params;
    const body = await req.json();

    const {
      displayName,
      role,
      status, // 'active' | 'inactive'
      specialization, // Model (e.g. gpt-4o, claude-3-5-sonnet)
      availability, // Description
      systemPrompt // Soul / System Prompt
    } = body;

    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    // 1. Update in Database
    const updated = await prisma.employee.update({
      where: { id },
      data: {
        displayName: displayName || existing.displayName,
        role: role || existing.role,
        status: status !== undefined ? status : existing.status,
        specialization: specialization !== undefined ? specialization : existing.specialization,
        availability: availability !== undefined ? availability : existing.availability
      },
      include: { department: true }
    });

    // 2. Sync updated config & soul directly to Hermes container if running
    const profileCode = existing.employeeCode.toLowerCase().replace(/\s+/g, '_');
    const profileYaml = {
      name: profileCode,
      display_name: updated.displayName,
      role: updated.role,
      model: updated.specialization || 'default',
      description: updated.availability || '',
      system_prompt: systemPrompt || `You are ${updated.displayName}, working as ${updated.role} in Mission Control AI.`,
      status: updated.status
    };

    let syncedToHermes = false;
    try {
      const yamlStr = yaml.dump(profileYaml);
      execSync(`docker exec hermes-agent mkdir -p /opt/data/profiles/${profileCode}`);
      execSync(`docker exec -i hermes-agent sh -c "cat > /opt/data/profiles/${profileCode}/config.yaml"`, {
        input: yamlStr,
        encoding: 'utf-8'
      });
      syncedToHermes = true;
    } catch (e: any) {
      console.warn('Docker exec sync failed:', e.message);
    }

    return NextResponse.json({
      employee: updated,
      syncedToHermes,
      profileYaml
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
