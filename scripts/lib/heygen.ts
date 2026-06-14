import path from 'node:path';
import {writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {getProjectDir} from './project';
import {getSetting} from './settings';
import {isModelScene} from './commercial-scene';
import type {CommercialScript, GenerateInput, Scene} from './types';

const execFileAsync = promisify(execFile);

type HeyGenCreateResponse = {
  data?: {
    video_id?: string;
    id?: string;
    status?: string;
  };
};

type HeyGenVideoResponse = {
  data?: {
    id?: string;
    status?: string;
    video_url?: string;
    failure_code?: string;
    failure_message?: string;
  };
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const localVideoUrl = (projectId: string, sceneId: string) => `/generated/${projectId}/videos/${sceneId}.mp4`;
const looksLikeApiKey = (value: string) => /^(sk_|sk-|hg_|heygen_|claude_|anthropic_)/i.test(value.trim());

const readHeyGenError = async (response: Response) => {
  const body = await response.text();
  try {
    const data = JSON.parse(body) as {error?: {message?: string; param?: string; code?: string}};
    const error = data.error;
    if (error?.param) return `HeyGen ${error.code ?? 'error'}: ${error.message ?? 'Invalid request'} (${error.param})`;
    if (error?.message) return `HeyGen ${error.code ?? 'error'}: ${error.message}`;
  } catch {
    // Fall through to the raw response body.
  }
  return `HeyGen request failed: ${response.status} ${body}`;
};

const downloadVideo = async (url: string, outputPath: string) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not download HeyGen video: ${response.status} ${await response.text()}`);
  }
  await writeFile(outputPath, Buffer.from(await response.arrayBuffer()));
};

const normalizeVideoForRemotion = async (inputPath: string) => {
  const outputPath = inputPath.replace(/\.mp4$/i, '.remotion.mp4');
  try {
    await execFileAsync('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      inputPath,
      '-vf',
      'fps=30,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '20',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-movflags',
      '+faststart',
      outputPath,
    ]);
    return outputPath;
  } catch {
    return inputPath;
  }
};

const pollHeyGenVideo = async (apiKey: string, videoId: string) => {
  const attempts = Number(process.env.HEYGEN_POLL_ATTEMPTS ?? 90);
  const intervalMs = Number(process.env.HEYGEN_POLL_INTERVAL_MS ?? 10000);

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const response = await fetch(`https://api.heygen.com/v3/videos/${videoId}`, {
      headers: {'x-api-key': apiKey},
    });

    if (!response.ok) {
      throw new Error(await readHeyGenError(response));
    }

    const data = (await response.json()) as HeyGenVideoResponse;
    const video = data.data;
    if (video?.video_url) return video.video_url;
    if (video?.failure_code || video?.failure_message || video?.status === 'failed') {
      throw new Error(`HeyGen video failed: ${video.failure_message || video.failure_code || 'unknown failure'}`);
    }

    await sleep(intervalMs);
  }

  throw new Error(`Timed out waiting for HeyGen video ${videoId}.`);
};

export const generateHeyGenVideos = async (
  projectId: string,
  script: CommercialScript,
  input: GenerateInput,
  audioUrls: Record<string, string>,
): Promise<Scene[]> => {
  const scenes: Scene[] = [];

  for (const scene of script.scenes) {
    const outputPath = path.join(getProjectDir(projectId), 'videos', `${scene.id}.mp4`);

    if (!isModelScene(scene)) {
      scenes.push(scene);
      continue;
    }

    if (!(scene.spokenScript || scene.dialogue).trim()) {
      scenes.push({...scene, needsHeyGen: false});
      continue;
    }

    if (input.mockMode || !input.useHeyGen) {
      await writeFile(outputPath, 'MOCK VIDEO PLACEHOLDER\n', 'utf8');
      scenes.push(scene);
      continue;
    }

    const apiKey = await getSetting('heyGenApiKey', 'HEYGEN_API_KEY', input.sessionApiSettings);
    const avatarId =
      scene.speaker === 'modelA'
        ? await getSetting('heyGenModelAAvatarId', 'HEYGEN_MODEL_A_AVATAR_ID', input.sessionApiSettings)
        : await getSetting('heyGenModelBAvatarId', 'HEYGEN_MODEL_B_AVATAR_ID', input.sessionApiSettings);
    if (!apiKey || !avatarId) {
      throw new Error('HEYGEN_API_KEY and avatar IDs are required when real HeyGen mode is enabled.');
    }
    if (looksLikeApiKey(avatarId)) {
      throw new Error(`${scene.speaker} HeyGen avatar ID contains an API key. Paste a real HeyGen avatar ID instead.`);
    }
    const audioUrl = audioUrls[scene.id] || audioUrls[scene.speaker];
    if (!audioUrl?.startsWith('http')) {
      throw new Error(
        `HeyGen skipped ${scene.id}: public audio URL is missing. Set PUBLIC_BASE_URL to your public app URL before real HeyGen mode. No HeyGen credits were used for this scene.`,
      );
    }

    const response = await fetch('https://api.heygen.com/v3/videos', {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-api-key': apiKey},
      body: JSON.stringify({
        type: 'avatar',
        avatar_id: avatarId,
        title: `${script.brand.name} ${scene.id}`,
        aspect_ratio: input.format,
        resolution: '1080p',
        output_format: 'mp4',
        audio_url: audioUrl,
        background: {type: 'color', value: '#f8fafc'},
      }),
    });

    if (!response.ok) {
      throw new Error(`HeyGen request failed for ${scene.id}: ${await readHeyGenError(response)}`);
    }

    const data = (await response.json()) as HeyGenCreateResponse;
    const videoId = data.data?.video_id || data.data?.id;
    if (!videoId) {
      throw new Error(`HeyGen did not return a video_id: ${JSON.stringify(data)}`);
    }

    const videoUrl = await pollHeyGenVideo(apiKey, videoId);
    await downloadVideo(videoUrl, outputPath);
    const safeVideoPath = await normalizeVideoForRemotion(outputPath);
    const safeSceneId = path.basename(safeVideoPath, '.mp4');
    scenes.push({...scene, videoUrl: localVideoUrl(projectId, safeSceneId)});
  }

  return scenes;
};
