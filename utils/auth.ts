import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export type AuthUser = { id: string; employeeCode: string; role: string };

export async function getAuthUser(req: NextRequest): Promise<AuthUser | null> {
  const token = req.cookies.get('auth_token')?.value || req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return null;
  // Stub: validate token (JWT verify or session DB). Demo: token == employeeCode
  const emp = await prisma.employee.findUnique({ where: { employeeCode: token } });
  if (!emp) return null;
  return { id: emp.id, employeeCode: emp.employeeCode, role: emp.role };
}