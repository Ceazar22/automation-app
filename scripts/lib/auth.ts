import {createHmac, timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';

const cookieName = 'ptc_session';

const secret = () => process.env.APP_SECRET || process.env.APP_PASSWORD || 'prompt-to-commercial-local-secret';

const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('hex');

export const createSessionValue = () => {
  const value = `local-user.${Date.now()}`;
  return `${value}.${sign(value)}`;
};

export const isValidSession = (session?: string) => {
  if (!session) return false;
  const parts = session.split('.');
  if (parts.length < 3) return false;
  const signature = parts.pop();
  const value = parts.join('.');
  const expected = sign(value);
  if (!signature || signature.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
};

export const requireAuth = async () => {
  const session = (await cookies()).get(cookieName)?.value;
  return isValidSession(session);
};

export const sessionCookieName = cookieName;
