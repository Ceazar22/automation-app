import {NextResponse} from 'next/server';
import {requireAuth} from '@/scripts/lib/auth';
import {clearApiSettings, getMaskedApiSettings, mergeAndSaveApiSettings} from '@/scripts/lib/settings';

export const runtime = 'nodejs';

const idFields = new Set([
  'elevenLabsModelAVoiceId',
  'elevenLabsModelBVoiceId',
  'heyGenModelAAvatarId',
  'heyGenModelBAvatarId',
]);

const looksLikeApiKey = (value: unknown) => typeof value === 'string' && /^(sk_|sk-|hg_|heygen_|claude_|anthropic_)/i.test(value.trim());

const validateSettings = (settings: Record<string, unknown>) => {
  for (const [key, value] of Object.entries(settings)) {
    if (idFields.has(key) && looksLikeApiKey(value)) {
      return 'Speaker voice/avatar fields are IDs, not API keys. Save the API key only in its provider API key field.';
    }
  }
  return '';
};

export async function GET() {
  if (!(await requireAuth())) {
    return NextResponse.json({error: 'Unauthorized'}, {status: 401});
  }

  return NextResponse.json({settings: await getMaskedApiSettings()});
}

export async function POST(request: Request) {
  if (!(await requireAuth())) {
    return NextResponse.json({error: 'Unauthorized'}, {status: 401});
  }

  const settings = await request.json();
  const validationError = validateSettings(settings);
  if (validationError) {
    return NextResponse.json({error: validationError}, {status: 400});
  }

  await mergeAndSaveApiSettings(settings);
  return NextResponse.json({ok: true, settings: await getMaskedApiSettings()});
}

export async function DELETE(request: Request) {
  if (!(await requireAuth())) {
    return NextResponse.json({error: 'Unauthorized'}, {status: 401});
  }

  const body = (await request.json()) as {keys?: string[]};
  await clearApiSettings((body.keys ?? []) as Parameters<typeof clearApiSettings>[0]);
  return NextResponse.json({ok: true, settings: await getMaskedApiSettings()});
}
