import type {Scene, SceneType} from './types';

const productionPhrases = [
  'cinematic b-roll sequence showing',
  'cinematic b roll sequence showing',
  'scene showing',
  'camera pans',
  'camera pan',
  'feature overlays',
  'website shown on screen',
  'close-up shot of',
  'close up shot of',
  'showing',
  'show',
];

const removeDashMarks = (text: string) => text.replace(/[\u2014\u2013]/g, ',');

export const stripProductionLanguage = (text = '') => {
  let cleaned = removeDashMarks(text).replace(/\s+/g, ' ').trim();

  for (const phrase of productionPhrases) {
    cleaned = cleaned.replace(new RegExp(`\\b${phrase}\\b[:\\s,.-]*`, 'gi'), '');
  }

  return cleaned.replace(/\s+/g, ' ').trim();
};

export const sanitizeOverlayText = (text = '') => {
  const stripped = stripProductionLanguage(text)
    .replace(/["'`]/g, '')
    .replace(/[.。]+$/g, '')
    .trim();
  const words = stripped.split(/\s+/).filter(Boolean);
  if (!words.length) return 'Brand In Motion';
  return words.slice(0, 6).join(' ');
};

export const normalizeSceneType = (value: unknown, index = 0): SceneType => {
  const raw = String(value ?? '').toLowerCase();
  if (raw.includes('hook')) return 'hook';
  if (raw.includes('problem') || raw.includes('pain')) return 'problem';
  if (raw.includes('solution')) return 'solution';
  if (raw.includes('benefit')) return 'benefit';
  if (raw.includes('offer')) return 'offer';
  if (raw.includes('cta')) return 'cta';
  if (raw.includes('proof') || raw.includes('feature') || raw.includes('result')) return 'proof';
  if (raw.includes('visual') || raw.includes('product') || raw.includes('b-roll') || raw.includes('broll')) return 'visual';
  if (raw.includes('model') || raw.includes('spokesperson') || raw.includes('avatar')) return index === 4 ? 'cta' : 'model';
  return index === 0 ? 'hook' : index === 1 ? 'problem' : index === 2 ? 'solution' : index === 3 ? 'proof' : 'cta';
};

export const isModelScene = (scene: Pick<Scene, 'sceneType'>) =>
  scene.sceneType === 'model' ||
  scene.sceneType === 'hook' ||
  scene.sceneType === 'solution' ||
  scene.sceneType === 'offer' ||
  scene.sceneType === 'cta';

export const isVisualScene = (scene: Pick<Scene, 'sceneType'>) => !isModelScene(scene);

export const sanitizeScene = (scene: Scene, index = 0): Scene => {
  const sceneType = normalizeSceneType(scene.sceneType, index);
  const modelScene = sceneType === 'model' || sceneType === 'cta';
  const spokenScript = modelScene ? stripProductionLanguage(scene.spokenScript || scene.dialogue || '') : '';
  const overlaySource = scene.overlayText || scene.caption || scene.productOverlay || spokenScript || scene.title;
  const overlayText = sanitizeOverlayText(overlaySource);
  const visualDescription = stripProductionLanguage(scene.visualDescription || scene.heygenPrompt || overlayText);

  return {
    ...scene,
    sceneNumber: scene.sceneNumber ?? index + 1,
    sceneType,
    plannedDurationSeconds: scene.plannedDurationSeconds ?? scene.durationSeconds ?? Math.max(1, scene.end - scene.start),
    durationSeconds: scene.durationSeconds ?? scene.plannedDurationSeconds ?? Math.max(1, scene.end - scene.start),
    actualAudioDurationSeconds: scene.actualAudioDurationSeconds ?? 0,
    actualVideoDurationSeconds: scene.actualVideoDurationSeconds ?? 0,
    finalDurationSeconds: scene.finalDurationSeconds ?? 0,
    spokenScript,
    needsVoice: modelScene && Boolean(spokenScript.trim()),
    needsHeyGen: modelScene,
    visualDescription,
    cameraDirection: stripProductionLanguage(scene.cameraDirection ?? ''),
    brollType: stripProductionLanguage(scene.brollType ?? ''),
    brollElements: scene.brollElements ?? [],
    motionDirection: stripProductionLanguage(scene.motionDirection ?? ''),
    assetNeeded: stripProductionLanguage(scene.assetNeeded ?? ''),
    dialogue: spokenScript,
    caption: overlayText,
    overlayText,
    productOverlay: overlayText,
    heygenPrompt: modelScene ? stripProductionLanguage(scene.heygenPrompt || visualDescription || spokenScript) : visualDescription,
    transition: stripProductionLanguage(scene.transition || 'cut') || 'cut',
    mood: stripProductionLanguage(scene.mood || 'premium, energetic, clean, trustworthy'),
  };
};
