import {existsSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {isModelScene} from './commercial-scene';
import {getProjectDir} from './project';
import type {Caption, CommercialProps, Scene} from './types';

const execFileAsync = promisify(execFile);

const readMediaDuration = async (filePath: string) => {
  if (!filePath || !existsSync(filePath)) return 0;

  try {
    const {stdout} = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const duration = Number(stdout.trim());
    return Number.isFinite(duration) && duration > 0 ? duration : 0;
  } catch {
    return 0;
  }
};

export const getAudioDuration = (filePath: string) => readMediaDuration(filePath);

export const getVideoDuration = (filePathOrUrl: string) => readMediaDuration(filePathOrUrl);

export const applyTimingPadding = (duration: number) => {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const padding = duration >= 8 ? 1 : 0.65;
  return duration + padding;
};

type SceneAssets = {
  audioDurationSeconds?: number;
  videoDurationSeconds?: number;
};

export const calculateSceneDuration = (scene: Scene, assets: SceneAssets = {}) => {
  const planned = Number(scene.plannedDurationSeconds ?? scene.durationSeconds ?? scene.end - scene.start);
  if (!isModelScene(scene)) return Math.max(3, planned || 4);

  const base = Math.max(planned || 0, assets.audioDurationSeconds || 0, assets.videoDurationSeconds || 0);
  return Math.max(1, applyTimingPadding(base));
};

export const retimeScenesFromAssets = async (
  projectId: string,
  scenes: Scene[],
  audioPaths: Record<string, string>,
) => {
  const projectDir = getProjectDir(projectId);
  let cursor = 0;

  const timedScenes: Scene[] = [];
  for (const scene of scenes) {
    const audioPath = audioPaths[scene.id] || audioPaths[scene.speaker];
    const videoPath = path.join(projectDir, 'videos', `${scene.id}.mp4`);
    const actualAudioDurationSeconds = isModelScene(scene) && audioPath ? await getAudioDuration(audioPath) : 0;
    const actualVideoDurationSeconds = isModelScene(scene) ? await getVideoDuration(videoPath) : 0;
    if (isModelScene(scene) && audioPath && actualAudioDurationSeconds === 0) {
      console.warn(`Warning: Could not detect audio duration for ${scene.id}. Falling back to planned duration.`);
    }
    if (isModelScene(scene) && actualVideoDurationSeconds === 0 && scene.videoUrl) {
      console.warn(`Warning: Could not detect HeyGen video duration for ${scene.id}. Falling back to audio or planned duration.`);
    }
    const finalDurationSeconds = calculateSceneDuration(scene, {
      audioDurationSeconds: actualAudioDurationSeconds,
      videoDurationSeconds: actualVideoDurationSeconds,
    });
    const start = cursor;
    const end = start + finalDurationSeconds;

    timedScenes.push({
      ...scene,
      plannedDurationSeconds: scene.plannedDurationSeconds ?? scene.durationSeconds ?? scene.end - scene.start,
      actualAudioDurationSeconds,
      actualVideoDurationSeconds,
      finalDurationSeconds,
      durationSeconds: finalDurationSeconds,
      start,
      end,
    });
    cursor = end;
  }

  return timedScenes;
};

export const captionsFromScenes = (scenes: Scene[]): Caption[] =>
  scenes.map((scene) => ({
    start: scene.start,
    end: scene.end,
    speaker: scene.speaker,
    text: scene.overlayText || scene.caption,
  }));

export const applyTimedScenesToProps = (props: CommercialProps, scenes: Scene[]): CommercialProps => {
  const durationSeconds = scenes.length ? Math.max(...scenes.map((scene) => scene.end)) : props.durationSeconds;

  return {
    ...props,
    durationSeconds,
    scenes,
    captions: captionsFromScenes(scenes),
  };
};
