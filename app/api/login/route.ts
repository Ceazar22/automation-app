import {NextResponse} from 'next/server';
import {createSessionValue, sessionCookieName} from '@/scripts/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const {password} = (await request.json()) as {password?: string};
  const expected = process.env.APP_PASSWORD || 'admin';

  if (password !== expected) {
    return NextResponse.json({error: 'Invalid password'}, {status: 401});
  }

  const response = NextResponse.json({ok: true});
  response.cookies.set(sessionCookieName, createSessionValue(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
