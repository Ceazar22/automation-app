import type {ApiSettings} from './settings';
import {resolveApiSettings} from './settings';

export type ConnectionStatus = 'Connected' | 'Missing key' | 'Invalid key' | 'Insufficient credits' | 'API error';

type TestResult = {
  status: ConnectionStatus;
  message: string;
};

const classifyError = async (response: Response): Promise<TestResult> => {
  const body = await response.text();
  const lower = body.toLowerCase();

  if (response.status === 401 || response.status === 403) {
    return {status: 'Invalid key', message: 'The provider rejected the API key.'};
  }
  if (response.status === 402 || lower.includes('credit') || lower.includes('quota') || lower.includes('billing')) {
    return {status: 'Insufficient credits', message: 'The key works, but the account appears to need credits or billing.'};
  }
  const message = lower.includes('<!doctype') || lower.includes('<html')
    ? `Provider returned HTTP ${response.status}. The test endpoint may be unavailable or the API key cannot access it.`
    : body || `Provider returned HTTP ${response.status}.`;
  return {status: 'API error', message};
};

export const testClaude = async (sessionSettings?: Partial<ApiSettings>): Promise<TestResult> => {
  const settings = await resolveApiSettings(sessionSettings);
  if (!settings.anthropicApiKey) return {status: 'Missing key', message: 'Add an Anthropic Claude API key.'};

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': settings.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_TEST_MODEL || 'claude-haiku-4-5',
        max_tokens: 4,
        messages: [{role: 'user', content: 'Reply OK'}],
      }),
    });
    if (!response.ok) return classifyError(response);
    return {status: 'Connected', message: 'Claude connection works.'};
  } catch (error) {
    return {status: 'API error', message: error instanceof Error ? error.message : String(error)};
  }
};

export const testElevenLabs = async (sessionSettings?: Partial<ApiSettings>): Promise<TestResult> => {
  const settings = await resolveApiSettings(sessionSettings);
  if (!settings.elevenLabsApiKey) return {status: 'Missing key', message: 'Add an ElevenLabs API key.'};

  try {
    const response = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: {'xi-api-key': settings.elevenLabsApiKey},
    });
    if (response.status === 401 || response.status === 403) {
      return {
        status: 'Invalid key',
        message: 'ElevenLabs rejected the key or it is missing Voices: Read permission. Enable Voices Read and Text to Speech Access.',
      };
    }
    if (!response.ok) return classifyError(response);
    const data = (await response.json()) as {voices?: unknown[]};
    return {status: 'Connected', message: `ElevenLabs connection works. Found ${data.voices?.length ?? 0} voices.`};
  } catch (error) {
    return {status: 'API error', message: error instanceof Error ? error.message : String(error)};
  }
};

export const testHeyGen = async (sessionSettings?: Partial<ApiSettings>): Promise<TestResult> => {
  const settings = await resolveApiSettings(sessionSettings);
  if (!settings.heyGenApiKey) return {status: 'Missing key', message: 'Add a HeyGen API key.'};

  try {
    const response = await fetch('https://api.heygen.com/v3/users/me', {
      headers: {'x-api-key': settings.heyGenApiKey},
    });
    if (!response.ok) return classifyError(response);
    return {status: 'Connected', message: 'HeyGen connection works.'};
  } catch (error) {
    return {status: 'API error', message: error instanceof Error ? error.message : String(error)};
  }
};
