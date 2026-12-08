import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import * as yaml from 'js-yaml';

const prisma = new PrismaClient();

// POST /api/v1/integrations/hermes/profiles/push — Push a Mission Control Employee to Hermes profile
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { employeeId } = body;

    if (!employeeId) {
      return NextResponse.json({ error: 'employeeId is required' }, { status: 400 });
    }

    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: { department: true }
    });

    if (!emp) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    const profileCode = emp.employeeCode.toLowerCase().replace(/\s+/g, '_');
    const profileYaml = {
      name: profileCode,
      display_name: emp.displayName,
      role: emp.role,
      department: emp.department?.name || 'Engineering',
      system_prompt: `You are ${emp.displayName}, working as ${emp.role} in Mission Control AI.`
    };

    const yamlStr = yaml.dump(profileYaml);

    // Write directly into Hermes container /opt/data/profiles/<code_name>/config.yaml
    let pushedToContainer = false;
    try {
      execSync(`docker exec hermes-agent mkdir -p /opt/data/profiles/${profileCode}`);
      execSync(`docker exec -i hermes-agent sh -c "cat > /opt/data/profiles/${profileCode}/config.yaml"`, {
        input: yamlStr,
        encoding: 'utf-8'
      });
      pushedToContainer = true;
    } catch (e: any) {
      console.warn('Docker exec push failed:', e.message);
    }

    return NextResponse.json({
      pushed: true,
      pushedToContainer,
      profileCode,
      yaml: profileYaml
    });

  } catch (error: any) {
    return NextResponse.json({
      pushed: false,
      error: error.message
    }, { status: 500 });
  }
}
