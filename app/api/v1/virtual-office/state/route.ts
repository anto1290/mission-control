import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// GET /api/v1/virtual-office/state — DB-driven Employee activity + Hermes Sync Fallback
export async function GET() {
  try {
    let employees = await prisma.employee.findMany({
      include: {
        department: true,
        assignments: {
          include: {
            task: true
          }
        }
      }
    });

    // Auto-sync fallback: If less than 12 employees or new Hermes profiles exist, trigger sync
    const hermesUrl = process.env.HERMES_API_URL || 'http://localhost:8642';
    const hermesToken = process.env.HERMES_API_TOKEN;

    if (hermesToken) {
      try {
        const syncRes = await fetch(`${hermesUrl}/api/profiles`, {
          headers: { 'Authorization': `Bearer ${hermesToken}` }
        });
        if (syncRes.ok) {
          const raw = await syncRes.json();
          const profiles = Array.isArray(raw) ? raw : raw.profiles || [];

          // If Hermes has profile codes not in DB, auto-upsert them
          const dbCodes = new Set(employees.map(e => e.employeeCode));
          const missingProfiles = profiles.filter((p: any) => {
            const code = p.name || p.id || p.display_name?.toLowerCase().replace(/\s+/g, '_');
            return code && !dbCodes.has(code);
          });

          if (missingProfiles.length > 0) {
            let defaultDept = await prisma.department.findFirst();
            if (defaultDept) {
              for (const p of missingProfiles) {
                const code = p.name || p.id || p.display_name?.toLowerCase().replace(/\s+/g, '_');
                const displayName = p.display_name || p.name || 'Hermes Agent';
                const role = p.role || 'Agent Specialist';
                await prisma.employee.create({
                  data: {
                    employeeCode: code,
                    displayName,
                    role,
                    departmentId: defaultDept.id,
                    status: 'active'
                  }
                });
              }
              // Re-fetch updated list
              employees = await prisma.employee.findMany({
                include: { department: true, assignments: { include: { task: true } } }
              });
            }
          }
        }
      } catch {}
    }

    const activeState = employees.map((emp) => {
      const currentTask = emp.assignments[0]?.task;
      let status = 'idle';
      let animationState = 'idle';

      if (currentTask) {
        if (currentTask.status === 'IN_PROGRESS') {
          status = 'working';
          animationState = 'typing';
        } else if (currentTask.status === 'REVIEW') {
          status = 'reviewing';
          animationState = 'thinking';
        } else if (currentTask.status === 'ASSIGNED') {
          status = 'assigned';
          animationState = 'sitting';
        }
      }

      return {
        id: emp.id,
        employeeCode: emp.employeeCode,
        displayName: emp.displayName,
        role: emp.role,
        department: emp.department?.name || 'Workspace',
        status,
        animationState,
        activeTask: currentTask ? {
          id: currentTask.id,
          title: currentTask.title,
          status: currentTask.status
        } : null
      };
    });

    return NextResponse.json({
      timestamp: new Date().toISOString(),
      employees: activeState
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

