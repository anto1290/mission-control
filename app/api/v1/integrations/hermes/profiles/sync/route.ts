import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import * as yaml from 'js-yaml';

// Helper to safely extract string model name from string or object model field in config.yaml
function parseModelName(modelField: any): string {
  if (!modelField) return 'gpt-4o';
  if (typeof modelField === 'string') return modelField;
  if (typeof modelField === 'object') {
    return modelField.default || modelField.name || modelField.model || JSON.stringify(modelField);
  }
  return String(modelField);
}

const prisma = new PrismaClient();

// POST /api/v1/integrations/hermes/profiles/sync — Deep Sync Soul, Model, and Config from Hermes to DB
export async function POST(req: NextRequest) {
  const hermesUrl = process.env.HERMES_API_URL || 'http://localhost:8642';
  const hermesToken = process.env.HERMES_API_TOKEN;

  try {
    const detectedProfiles = new Map<string, any>();

    // 1. Try reading profiles directly from Hermes Docker container config.yaml (Deep Sync)
    try {
      const out = execSync('docker exec hermes-agent ls /opt/data/profiles', { encoding: 'utf-8' });
      const dirs = out.trim().split('\n').filter(Boolean);

      for (const dir of dirs) {
        const profileCode = dir.trim();
        try {
          const yamlOut = execSync(`docker exec hermes-agent cat /opt/data/profiles/${profileCode}/config.yaml`, { encoding: 'utf-8' });
          const parsed: any = yaml.load(yamlOut);
          if (parsed) {
            detectedProfiles.set(profileCode, {
              code: profileCode,
              displayName: parsed.display_name || parsed.name || profileCode,
              role: parsed.role || 'Agent Specialist',
              model: parsed.model || 'gpt-4o',
              description: parsed.description || '',
              systemPrompt: parsed.system_prompt || '',
              status: parsed.status || 'active'
            });
          }
        } catch {
          detectedProfiles.set(profileCode, {
            code: profileCode,
            displayName: profileCode.charAt(0).toUpperCase() + profileCode.slice(1),
            role: 'Agent Specialist',
            model: 'gpt-4o',
            status: 'active'
          });
        }
      }
    } catch (e: any) {
      console.warn('Docker exec deep sync failed, falling back to API:', e.message);
    }

    // 2. API Fallback if Docker exec wasn't available or yielded nothing
    if (detectedProfiles.size === 0 && hermesToken) {
      const headers = { 'Authorization': `Bearer ${hermesToken}` };
      try {
        const res = await fetch(`${hermesUrl}/api/profiles/sessions`, { headers });
        if (res.ok) {
          const sessions = await res.json();
          const list = Array.isArray(sessions) ? sessions : sessions.data || [];
          for (const s of list) {
            if (s.profile && !detectedProfiles.has(s.profile)) {
              detectedProfiles.set(s.profile, {
                code: s.profile,
                displayName: s.profile.charAt(0).toUpperCase() + s.profile.slice(1),
                role: 'Agent Specialist',
                model: 'gpt-4o',
                status: 'active'
              });
            }
          }
        }
      } catch {}
    }

    if (detectedProfiles.size === 0) {
      detectedProfiles.set('default', {
        code: 'default',
        displayName: 'AI Assistant',
        role: 'AI Assistant',
        model: 'gpt-4o',
        status: 'active'
      });
    }

    // Ensure default Department exists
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
    const syncResults = [];

    for (const [code, info] of Array.from(detectedProfiles.entries())) {
      const existing = await prisma.employee.findUnique({ where: { employeeCode: code } });

      if (existing) {
        const updated = await prisma.employee.update({
          where: { id: existing.id },
          data: {
            displayName: info.displayName || existing.displayName,
            role: info.role || existing.role,
            specialization: info.model || existing.specialization, // Model Sync
            availability: info.description || info.systemPrompt || existing.availability, // Soul / Description Sync
            status: info.status || existing.status
          }
        });
        updatedCount++;
        syncResults.push(updated);
      } else {
        const created = await prisma.employee.create({
          data: {
            employeeCode: code,
            displayName: info.displayName,
            role: info.role,
            specialization: info.model || 'gpt-4o',
            availability: info.description || info.systemPrompt || '',
            departmentId: defaultDept.id,
            status: info.status || 'active'
          }
        });
        importedCount++;
        syncResults.push(created);
      }
    }

    return NextResponse.json({
      synced: true,
      importedCount,
      updatedCount,
      totalHermesProfiles: detectedProfiles.size,
      employees: syncResults
    });

  } catch (error: any) {
    return NextResponse.json({
      synced: false,
      error: `Sync failed: ${error.message}`
    }, { status: 502 });
  }
}

// GET /api/v1/integrations/hermes/profiles/sync
export async function GET() {
  const hermesUrl = process.env.HERMES_API_URL || 'http://localhost:8642';
  return NextResponse.json({
    url: hermesUrl,
    configured: !!process.env.HERMES_API_TOKEN
  });
}
