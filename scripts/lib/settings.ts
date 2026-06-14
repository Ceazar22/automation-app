import {randomBytes, createCipheriv, createDecipheriv, createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

export type ApiSettings = {
  anthropicApiKey: string;
  elevenLabsApiKey: string;
  heyGenApiKey: string;
  elevenLabsModelAVoiceId: string;
  elevenLabsModelBVoiceId: string;
  heyGenModelAAvatarId: string;
  heyGenModelBAvatarId: string;
};

const emptySettings: ApiSettings = {
  anthropicApiKey: '',
  elevenLabsApiKey: '',
  heyGenApiKey: '',
  elevenLabsModelAVoiceId: '',
  elevenLabsModelBVoiceId: '',
  heyGenModelAAvatarId: '',
  heyGenModelBAvatarId: '',
};

const dataDir = path.join(process.cwd(), 'data');
const settingsPath = path.join(dataDir, 'api-settings.enc');

const key = () =>
  createHash('sha256')
    .update(process.env.APP_SECRET || process.env.APP_PASSWORD || 'prompt-to-commercial-local-secret')
    .digest();

const encrypt = (value: ApiSettings) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
};

const decrypt = (value: string): ApiSettings => {
  const [ivRaw, tagRaw, encryptedRaw] = value.split('.');
  if (!ivRaw || !tagRaw || !encryptedRaw) return emptySettings;

  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(ivRaw, 'base64'));
  decipher.setAuthTag(Buffer.from(tagRaw, 'base64'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(encryptedRaw, 'base64')), decipher.final()]);
  return {...emptySettings, ...JSON.parse(decrypted.toString('utf8'))};
};

export const readApiSettings = async (): Promise<ApiSettings> => {
  try {
    return decrypt(await readFile(settingsPath, 'utf8'));
  } catch {
    return emptySettings;
  }
};

export const saveApiSettings = async (settings: ApiSettings) => {
  await mkdir(dataDir, {recursive: true});
  await writeFile(settingsPath, encrypt({...emptySettings, ...settings}), 'utf8');
};

export const mergeAndSaveApiSettings = async (settings: Partial<ApiSettings>) => {
  const current = await readApiSettings();
  const next = {...current};
  for (const [key, value] of Object.entries(settings) as Array<[keyof ApiSettings, string | undefined]>) {
    if (typeof value === 'string' && value.trim()) {
      next[key] = value.trim();
    }
  }
  await saveApiSettings(next);
};

export const clearApiSettings = async (keys: Array<keyof ApiSettings>) => {
  const current = await readApiSettings();
  const next = {...current};
  for (const key of keys) {
    next[key] = '';
  }
  await saveApiSettings(next);
};

export const getSetting = async (name: keyof ApiSettings, envName: string, sessionSettings?: Partial<ApiSettings>) => {
  if (sessionSettings?.[name]) {
    return sessionSettings[name]?.trim() ?? '';
  }
  const settings = await readApiSettings();
  return settings[name]?.trim() || process.env[envName]?.trim() || '';
};

export const resolveApiSettings = async (sessionSettings?: Partial<ApiSettings>): Promise<ApiSettings> => ({
  anthropicApiKey: await getSetting('anthropicApiKey', 'ANTHROPIC_API_KEY', sessionSettings),
  elevenLabsApiKey: await getSetting('elevenLabsApiKey', 'ELEVENLABS_API_KEY', sessionSettings),
  heyGenApiKey: await getSetting('heyGenApiKey', 'HEYGEN_API_KEY', sessionSettings),
  elevenLabsModelAVoiceId: await getSetting('elevenLabsModelAVoiceId', 'ELEVENLABS_MODEL_A_VOICE_ID', sessionSettings),
  elevenLabsModelBVoiceId: await getSetting('elevenLabsModelBVoiceId', 'ELEVENLABS_MODEL_B_VOICE_ID', sessionSettings),
  heyGenModelAAvatarId: await getSetting('heyGenModelAAvatarId', 'HEYGEN_MODEL_A_AVATAR_ID', sessionSettings),
  heyGenModelBAvatarId: await getSetting('heyGenModelBAvatarId', 'HEYGEN_MODEL_B_AVATAR_ID', sessionSettings),
});

export const hasRequiredRealKeys = async (
  sessionSettings?: Partial<ApiSettings>,
  options: {useHeyGen: boolean; speakerCount: 1 | 2} = {useHeyGen: true, speakerCount: 2},
) => {
  return (await getMissingRealRequirements(sessionSettings, options)).length === 0;
};

const looksLikeApiKey = (value: string) => /^(sk_|sk-|hg_|heygen_|claude_|anthropic_)/i.test(value.trim());

export const getMissingRealRequirements = async (
  sessionSettings?: Partial<ApiSettings>,
  options: {useHeyGen: boolean; speakerCount: 1 | 2} = {useHeyGen: true, speakerCount: 2},
) => {
  const settings = await resolveApiSettings(sessionSettings);
  const missing: string[] = [];

  if (!settings.anthropicApiKey) missing.push('Claude / Anthropic API key');
  if (!settings.elevenLabsApiKey) missing.push('ElevenLabs API key');
  if (settings.elevenLabsModelAVoiceId && looksLikeApiKey(settings.elevenLabsModelAVoiceId)) {
    missing.push('valid ElevenLabs Speaker A voice ID, or leave it blank');
  }
  if (settings.elevenLabsModelBVoiceId && looksLikeApiKey(settings.elevenLabsModelBVoiceId)) {
    missing.push('valid ElevenLabs Speaker B voice ID, or leave it blank');
  }

  if (options.useHeyGen) {
    if (!settings.heyGenApiKey) missing.push('HeyGen API key');
    if (!settings.heyGenModelAAvatarId || looksLikeApiKey(settings.heyGenModelAAvatarId)) {
      missing.push('valid HeyGen Speaker A avatar ID');
    }
    if (options.speakerCount === 2 && (!settings.heyGenModelBAvatarId || looksLikeApiKey(settings.heyGenModelBAvatarId))) {
      missing.push('valid HeyGen Speaker B avatar ID');
    }
    if (!process.env.PUBLIC_BASE_URL) missing.push('PUBLIC_BASE_URL tunnel URL');
  }

  return missing;
};

export const getMaskedApiSettings = async () => {
  const settings = await readApiSettings();
  return Object.fromEntries(
    Object.entries(settings).map(([name, value]) => [name, value ? `${value.slice(0, 4)}...${value.slice(-4)}` : '']),
  );
};
