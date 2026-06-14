import path from 'node:path';
import {writeFile} from 'node:fs/promises';
import {getProjectDir} from './project';
import {writeMockMp3} from './mock';
import {getSetting} from './settings';
import {isModelScene} from './commercial-scene';
import type {CommercialScript, GenerateInput} from './types';

type ElevenLabsVoice = {
  voice_id: string;
  name?: string;
};

const looksLikeApiKey = (value: string) => /^(sk_|sk-|hg_|heygen_|claude_|anthropic_)/i.test(value.trim());

const fetchAvailableVoiceIds = async (apiKey: string) => {
  const response = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: {'xi-api-key': apiKey},
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs voices request failed: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as {voices?: ElevenLabsVoice[]};
  return (data.voices ?? []).map((voice) => voice.voice_id).filter(Boolean);
};

export const generateVoices = async (
  projectId: string,
  script: CommercialScript,
  input: GenerateInput,
) => {
  const audioDir = path.join(getProjectDir(projectId), 'audio');
  const outputs: Record<string, string> = {};
  const apiKey = input.mockMode ? '' : await getSetting('elevenLabsApiKey', 'ELEVENLABS_API_KEY', input.sessionApiSettings);
  let fallbackVoiceIds: string[] = [];
  const voiceJobs = script.scenes.length
    ? script.scenes
        .filter(isModelScene)
        .filter((scene) => Boolean((scene.spokenScript || scene.dialogue).trim()))
        .map((scene) => ({
        key: scene.id,
        speaker: scene.speaker,
        text: scene.spokenScript || scene.dialogue,
        filename: `${scene.id}.mp3`,
        voiceEnv: scene.speaker === 'modelA' ? 'ELEVENLABS_MODEL_A_VOICE_ID' : 'ELEVENLABS_MODEL_B_VOICE_ID',
      }))
    : script.elevenLabs.map((voice) => ({
        key: voice.speaker,
        speaker: voice.speaker,
        text: voice.text,
        filename: voice.speaker === 'modelA' ? 'model-a.mp3' : 'model-b.mp3',
        voiceEnv: voice.voiceEnv,
      }));

  for (const voice of voiceJobs) {
    const voiceText = voice.text?.trim();
    const outputPath = path.join(audioDir, voice.filename);

    if (input.mockMode) {
      await writeMockMp3(outputPath);
      outputs[voice.key] = outputPath;
      continue;
    }

    const configuredVoiceId =
      voice.voiceEnv === 'ELEVENLABS_MODEL_A_VOICE_ID'
        ? await getSetting('elevenLabsModelAVoiceId', 'ELEVENLABS_MODEL_A_VOICE_ID', input.sessionApiSettings)
        : await getSetting('elevenLabsModelBVoiceId', 'ELEVENLABS_MODEL_B_VOICE_ID', input.sessionApiSettings);
    if (!apiKey) {
      throw new Error('ELEVENLABS_API_KEY is required when Mock mode is off.');
    }
    if (!voiceText) {
      throw new Error(`ElevenLabs skipped ${voice.key}: missing spokenScript. No ElevenLabs credits were used for this scene.`);
    }
    if (configuredVoiceId && looksLikeApiKey(configuredVoiceId)) {
      throw new Error(
        `${voice.speaker} ElevenLabs voice ID contains an API key. Remove it from the voice ID field; voice IDs are optional and can be auto-picked. No ElevenLabs credits were used.`,
      );
    }

    if (!configuredVoiceId && fallbackVoiceIds.length === 0) {
      fallbackVoiceIds = await fetchAvailableVoiceIds(apiKey);
    }

    const voiceId = configuredVoiceId || fallbackVoiceIds[voice.speaker === 'modelA' ? 0 : 1] || fallbackVoiceIds[0];
    if (!voiceId) {
      throw new Error('No ElevenLabs voices were found for this API key.');
    }

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {'content-type': 'application/json', 'xi-api-key': apiKey},
      body: JSON.stringify({
        text: voiceText,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {stability: 0.45, similarity_boost: 0.8},
      }),
    });

    if (!response.ok) {
      throw new Error(`ElevenLabs request failed for ${voice.key}: ${response.status} ${await response.text()}`);
    }

    await writeFile(outputPath, Buffer.from(await response.arrayBuffer()));
    outputs[voice.key] = outputPath;
    outputs[voice.speaker] ??= outputPath;
  }

  return outputs;
};
