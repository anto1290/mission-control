import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import * as yaml from 'js-yaml';

const prisma = new PrismaClient();

// POST /api/v1/integrations/hermes/profiles/sync-v2 — Sync via Docker exec (reads profile config.yaml from Hermes container)
export async function POST() {
  try {
    // 1. List profiles folder in Hermes container
    let profileDirs: string[];
    try {
      const out = execSync('docker exec hermes-agent ls /opt/data/profiles', { encoding: 'utf-8' });
      profileDirs = out.trim().split('\n').filter(Boolean);
    } catch (e: any) {
      return NextResponse.json({
        synced: false,
        error: `Failed to list profiles in Hermes container: ${e.message}. Ensure container 'hermes-agent' exists and /opt/data/profiles is accessible.`
      }, { status: 502 });
    }

    if (profileDirs.length === 0) {
      return NextResponse.json({
        synced: true,
        importedCount: 0,
        updatedCount: 0,
        message: 'No profiles found in Hermes container'
      });
    }

    // 2. Ensure default Department
    let defaultDept = await prisma.department.findFirst({ where: { code: 'eng' } });
    if (!defaultDept) {
      const org = await prisma.organization.findFirst() || await prisma.organization.create({
        data: { code: 'noi', name: 'Nous Company' }
      });
      defaultDept = await prisma.department.create({
        data: { code: 'eng', name: 'Engineering', organizationId: org.id }
      });
    }

    let importedCount = 0;
    let updatedCount = 0;
    const importedEmployees = [];

    for (const dir of profileDirs) {
      // 3. Read config.yaml
      let config: any;
      try {
        const out = execSync(`docker exec hermes-agent cat /opt/data/profiles/${dir}/config.yaml`, { encoding: 'utf-8' });
        config = yaml.load(out);
      } catch (e: any) {
        console.warn(`Failed to read config for ${dir}:`, e.message);
        continue;
      }

      if (!config || !config.name) continue;

      const code = config.name?.toLowerCase().replace(/\s+/g, '_') || dir;
      const displayName = config.display_name || config.name || dir;
      const role = config.role || 'Agent Specialist';
      const model = config.model || 'default';

      const existing = await prisma.employee.findUnique({ where: { employeeCode: code } });

      if (existing) {
        const updated = await prisma.employee.update({
          where: { id: existing.id },
          data: {
            displayName: config.display_name || existing.displayName,
            role: config.role || existing.role,
            status: 'active'
          }
        });
        updatedCount++;
      } else {
        const created = await prisma.employee.create({
          data: {
            employeeCode: dir,
            displayName: config.display_name || dir,
            role: config.role || 'Agent Specialist',
            departmentId: (await prisma.department.findFirst({ where: { code: 'eng' } }))?.id || 1,
            status: 'active'
          }
        });
        importedCount++;
      }
    }

    return NextResponse.json({
      synced: true,
      importedCount,
      updatedCount,
      message: 'Synced from Hermes container filesystem'
    });

  } catch (error: any) {
    return NextResponse.json({
      synced: false,
      error: error.message
    }, { status: 502 });
  }
}