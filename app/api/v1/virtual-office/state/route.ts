import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// GET /api/v1/virtual-office/state — DB-driven Employee activity & workstation binding
export async function GET() {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        department: true,
        assignments: {
          include: {
            task: true
          }
        }
      }
    });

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
        department: emp.department.name,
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
