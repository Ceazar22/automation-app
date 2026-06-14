import {NextResponse} from 'next/server';
import {sessionCookieName} from '@/scripts/lib/auth';

export const runtime = 'nodejs';

export async function POST() {
  const response = NextResponse.json({ok: true});
  response.cookies.delete(sessionCookieName);
  return response;
}
