import path from 'node:path';
import {isModelScene, sanitizeOverlayText, stripProductionLanguage} from './commercial-scene';
import {getProjectDir} from './project';
import type {AdRole, CommercialFormat, CommercialProps, RenderManifest, RenderManifestScene, Scene} from './types';

const sizeForFormat = (format: CommercialFormat) => {
  if (format === '16:9') return {width: 1920, height: 1080};
  if (format === '1:1') return {width: 1080, height: 1080};
  return {width: 1080, height: 1920};
};

const localAudioUrl = (projectId: string, sceneId: string) => `/generated/${projectId}/audio/${sceneId}.mp3`;
const localVideoUrl = (projectId: string, sceneId: string) => `/generated/${projectId}/videos/${sceneId}.mp4`;

const sceneAudioPublicUrl = (projectId: string, scene: Scene, audioUrls: Record<string, string>) =>
  audioUrls[scene.id] || audioUrls[scene.speaker] || localAudioUrl(projectId, scene.id);

const sceneAudioLocalPath = (projectId: string, scene: Scene, audioPaths: Record<string, string>) =>
  audioPaths[scene.id] || audioPaths[scene.speaker] || '';

const sceneVideoLocalPath = (projectId: string, scene: Scene) => path.join(getProjectDir(projectId), 'videos', `${scene.id}.mp4`);

const brollType = (value: unknown): RenderManifestScene['broll']['type'] => {
  const raw = String(value ?? '').toLowerCase();
  if (raw.includes('website')) return 'website';
  if (raw.includes('product')) return 'product';
  if (raw.includes('testimonial')) return 'testimonial';
  if (raw.includes('feature')) return 'feature_cards';
  if (raw.includes('before')) return 'before_after';
  if (raw.includes('process')) return 'process';
  if (raw.includes('end')) return 'end_card';
  if (raw.includes('model')) return 'model';
  if (raw.includes('image')) return 'image';
  if (raw.includes('video')) return 'video';
  if (raw.includes('generated')) return 'generated';
  return 'placeholder';
};

const heygenVisualDuration = (sceneType: Scene['sceneType'], finalDurationSeconds: number) => {
  if (sceneType === 'hook') return Math.min(3, finalDurationSeconds);
  if (sceneType === 'cta' || sceneType === 'offer') return Math.min(3.5, finalDurationSeconds);
  if (sceneType === 'model' || sceneType === 'solution') return Math.min(4, finalDurationSeconds);
  return 0;
};

const adRoleForScene = (sceneType: Scene['sceneType'], index: number): AdRole => {
  if (sceneType === 'hook') return 'attention';
  if (sceneType === 'problem') return 'pain';
  if (sceneType === 'solution' || sceneType === 'benefit') return 'desire';
  if (sceneType === 'proof') return 'proof';
  if (sceneType === 'offer' || sceneType === 'cta') return 'action';
  return index === 0 ? 'attention' : index === 1 ? 'pain' : index === 2 ? 'desire' : index === 3 ? 'proof' : 'action';
};

export const calculateFinalSceneDuration = (scene: Scene) => {
  const planned = Number(scene.plannedDurationSeconds ?? scene.durationSeconds ?? scene.end - scene.start);
  if (!isModelScene(scene)) return Math.max(3, planned || 4);
  const base = Math.max(planned || 0, scene.actualAudioDurationSeconds || 0, scene.actualVideoDurationSeconds || 0);
  const padding = base >= 8 ? 1 : 0.65;
  return Math.max(1, base + padding);
};

export const buildRenderManifest = (
  projectId: string,
  props: CommercialProps,
  scenes: Scene[],
  audioPaths: Record<string, string>,
  audioUrls: Record<string, string>,
): RenderManifest => {
  const {width, height} = sizeForFormat(props.format);
  let cursor = 0;

  const manifestScenes: RenderManifestScene[] = scenes.map((scene, index) => {
    const sceneType = scene.sceneType ?? (index === 0 ? 'hook' : index === 1 ? 'problem' : index === 2 ? 'solution' : index === 3 ? 'proof' : 'cta');
    const modelScene = isModelScene({...scene, sceneType});
    const finalDurationSeconds = calculateFinalSceneDuration({...scene, sceneType});
    const overlayText = sanitizeOverlayText(scene.overlayText || scene.caption || scene.productOverlay || props.brandName);
    const startTimeSeconds = cursor;
    const endTimeSeconds = startTimeSeconds + finalDurationSeconds;
    const overlayStart = Math.min(0.4, Math.max(0, finalDurationSeconds - 0.2));
    const overlayEnd = Math.max(overlayStart + 0.1, finalDurationSeconds - 0.25);
    const sceneId = scene.id || `scene-${index + 1}`;

    cursor = endTimeSeconds;

    const hasHeyGenVideo = modelScene && Boolean(scene.videoUrl) && Boolean(scene.actualVideoDurationSeconds);
    const shownHeyGenSeconds = hasHeyGenVideo ? heygenVisualDuration(sceneType, finalDurationSeconds) : 0;
    const hasDetectedAudio = modelScene && Boolean(scene.actualAudioDurationSeconds);

    return {
      sceneId,
      sceneNumber: scene.sceneNumber ?? index + 1,
      sceneType,
      adRole: scene.adRole ?? adRoleForScene(sceneType, index),
      adAngle: scene.adAngle ?? 'problem_solution',
      startTimeSeconds,
      endTimeSeconds,
      finalDurationSeconds,
      plannedDurationSeconds: scene.plannedDurationSeconds ?? scene.durationSeconds ?? scene.end - scene.start,
      heygenVisualDurationSeconds: shownHeyGenSeconds,
      spokenScript: modelScene ? stripProductionLanguage(scene.spokenScript || scene.dialogue || '') : '',
      overlayText,
      visualDescription: stripProductionLanguage(scene.visualDescription || ''),
      cameraDirection: stripProductionLanguage(scene.cameraDirection || ''),
      needsVoice: modelScene && Boolean((scene.spokenScript || scene.dialogue || '').trim()),
      needsHeyGen: modelScene,
      needsBroll: !modelScene,
      audio: {
        localPath: modelScene ? sceneAudioLocalPath(projectId, scene, audioPaths) : '',
        publicUrl: hasDetectedAudio ? sceneAudioPublicUrl(projectId, scene, audioUrls) : '',
        durationSeconds: modelScene ? scene.actualAudioDurationSeconds ?? 0 : 0,
      },
      heygen: {
        videoUrl: hasHeyGenVideo ? scene.videoUrl || localVideoUrl(projectId, sceneId) : '',
        localPath: hasHeyGenVideo ? sceneVideoLocalPath(projectId, scene) : '',
        durationSeconds: hasHeyGenVideo ? scene.actualVideoDurationSeconds ?? 0 : 0,
      },
      broll: {
        type: brollType(scene.brollType),
        url: '',
        durationSeconds: modelScene ? Math.max(0, finalDurationSeconds - shownHeyGenSeconds) : finalDurationSeconds,
        elements: Array.isArray(scene.brollElements) && scene.brollElements.length
          ? scene.brollElements.map(String)
          : modelScene
            ? ['brand card', 'benefit visual', 'motion background']
            : ['website mockup', 'product card', 'benefit icons'],
        motionDirection: stripProductionLanguage(scene.motionDirection || scene.cameraDirection || 'slow zoom with swipe transition'),
        assetNeeded: stripProductionLanguage(scene.assetNeeded || ''),
      },
      overlay: {
        text: overlayText,
        startAtSeconds: overlayStart,
        endAtSeconds: Math.min(overlayEnd, finalDurationSeconds),
        position: 'bottom',
        animation: 'fade-up',
      },
      transition: {
        type: stripProductionLanguage(scene.transition || 'cut') || 'cut',
        durationSeconds: 0.25,
      },
    };
  });

  const totalDurationSeconds = manifestScenes.reduce((sum, scene) => sum + scene.finalDurationSeconds, 0);
  const heygenVisualDurationSeconds = manifestScenes.reduce((sum, scene) => sum + scene.heygenVisualDurationSeconds, 0);

  return {
    brandName: props.brandName,
    aspectRatio: props.format,
    fps: 30,
    width,
    height,
    totalDurationSeconds,
    heygenVisualDurationSeconds,
    heygenVisualRatio: totalDurationSeconds ? heygenVisualDurationSeconds / totalDurationSeconds : 0,
    website: props.website,
    colors: props.colors,
    finalCta: props.finalCta,
    concept: props.concept,
    scenes: manifestScenes,
  };
};

export const validateRenderManifest = (manifest: RenderManifest) => {
  if (!manifest.scenes.length) throw new Error('Render manifest has no scenes.');

  let cursor = 0;
  for (let index = 0; index < manifest.scenes.length; index += 1) {
    const scene = manifest.scenes[index];
    if (!scene.sceneId) throw new Error(`Render manifest scene ${index + 1} is missing sceneId.`);
    if (scene.sceneNumber !== index + 1) throw new Error(`Render manifest sceneNumber is out of order for ${scene.sceneId}.`);
    if (Math.abs(scene.startTimeSeconds - cursor) > 0.01) throw new Error(`Render manifest timing gap before ${scene.sceneId}.`);
    if (scene.endTimeSeconds <= scene.startTimeSeconds) throw new Error(`Render manifest scene ${scene.sceneId} has invalid timing.`);
    if (scene.overlay.endAtSeconds > scene.finalDurationSeconds) throw new Error(`Overlay exceeds scene duration for ${scene.sceneId}.`);
    if (scene.overlay.startAtSeconds >= scene.overlay.endAtSeconds) throw new Error(`Overlay timing is invalid for ${scene.sceneId}.`);
    if (scene.overlay.text.split(/\s+/).filter(Boolean).length > 6) throw new Error(`Overlay text is too long for ${scene.sceneId}.`);
    if (scene.visualDescription && scene.overlay.text.includes(scene.visualDescription)) {
      throw new Error(`Private visualDescription leaked into overlay for ${scene.sceneId}.`);
    }
    if ((scene.sceneType === 'visual' || scene.sceneType === 'proof') && scene.heygen.videoUrl) {
      throw new Error(`HeyGen video leaked into b-roll scene ${scene.sceneId}.`);
    }
    cursor = scene.endTimeSeconds;
  }

  const sum = manifest.scenes.reduce((total, scene) => total + scene.finalDurationSeconds, 0);
  if (Math.abs(sum - manifest.totalDurationSeconds) > 0.01) {
    throw new Error('Render manifest totalDurationSeconds does not match scene durations.');
  }
  if (manifest.heygenVisualRatio > 0.45) {
    throw new Error('HeyGen visual footage exceeds 45 percent of the final commercial.');
  }
};
