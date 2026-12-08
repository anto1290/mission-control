import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getAuthUser } from '@/utils/auth';

export async function proxy(req: NextRequest) {
  const auth = await getAuthUser(req);
  const res = NextResponse.next();
  if (auth) {
    res.headers.set('x-actor-role', auth.role);
    res.headers.set('x-actor-id', auth.id);
  }
  return res;
}
export const config = {
  matcher: ['/api/v1/:path*']
};