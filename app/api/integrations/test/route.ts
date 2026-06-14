import {NextResponse} from 'next/server';
import {requireAuth} from '@/scripts/lib/auth';
import {testClaude, testElevenLabs, testHeyGen} from '@/scripts/lib/connection-tests';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!(await requireAuth())) {
    return NextResponse.json({error: 'Unauthorized'}, {status: 401});
  }

  const body = (await request.json()) as {service?: string; sessionApiSettings?: Record<string, string>};
  const sessionSettings = body.sessionApiSettings;

  if (body.service === 'claude') {
    return NextResponse.json(await testClaude(sessionSettings));
  }
  if (body.service === 'elevenlabs') {
    return NextResponse.json(await testElevenLabs(sessionSettings));
  }
  if (body.service === 'heygen') {
    return NextResponse.json(await testHeyGen(sessionSettings));
  }

  return NextResponse.json({error: 'Unknown service'}, {status: 400});
}
