export type CommercialFormat = '9:16' | '1:1' | '16:9';
export type CommercialStyle =
  | 'UGC commercial'
  | 'luxury commercial'
  | 'playful lifestyle'
  | 'founder story'
  | 'product demo';

export type SceneType = 'model' | 'visual' | 'proof' | 'cta' | 'hook' | 'problem' | 'solution' | 'benefit' | 'offer';
export type AdRole = 'attention' | 'pain' | 'desire' | 'proof' | 'action';
export type AdAngle =
  | 'problem_solution'
  | 'before_after'
  | 'testimonial'
  | 'founder_story'
  | 'comparison'
  | 'offer_push'
  | 'product_demo'
  | 'social_proof'
  | 'urgency'
  | 'educational';

export type GenerateInput = {
  prompt: string;
  revisionPrompt?: string;
  parentProjectId?: string;
  website: string;
  brandName: string;
  durationSeconds: 30 | 45 | 60;
  format: CommercialFormat;
  style: CommercialStyle;
  speakerCount: 1 | 2;
  useHeyGen: boolean;
  mockMode: boolean;
  sessionApiSettings?: {
    anthropicApiKey?: string;
    elevenLabsApiKey?: string;
    heyGenApiKey?: string;
    elevenLabsModelAVoiceId?: string;
    elevenLabsModelBVoiceId?: string;
    heyGenModelAAvatarId?: string;
    heyGenModelBAvatarId?: string;
  };
};

export type Speaker = {
  id: 'modelA' | 'modelB';
  name: string;
  personality: string;
  voiceStyle: string;
  heygenAvatarEnv: string;
  elevenLabsVoiceEnv: string;
};

export type Scene = {
  id: string;
  sceneNumber?: number;
  sceneType?: SceneType;
  durationSeconds?: number;
  plannedDurationSeconds?: number;
  actualAudioDurationSeconds?: number;
  actualVideoDurationSeconds?: number;
  finalDurationSeconds?: number;
  heygenVisualDurationSeconds?: number;
  start: number;
  end: number;
  title: string;
  adRole?: AdRole;
  adAngle?: AdAngle;
  spokenScript?: string;
  needsVoice?: boolean;
  needsHeyGen?: boolean;
  overlayText?: string;
  visualDescription: string;
  cameraDirection?: string;
  speaker: 'modelA' | 'modelB';
  dialogue: string;
  caption: string;
  productOverlay: string;
  heygenPrompt: string;
  background: string;
  transition: string;
  mood?: string;
  brollType?: string;
  brollElements?: string[];
  motionDirection?: string;
  assetNeeded?: string;
  videoUrl?: string;
  videoStartFromSeconds?: number;
};

export type Caption = {
  start: number;
  end: number;
  speaker: 'modelA' | 'modelB';
  text: string;
};

export type RenderManifestScene = {
  sceneId: string;
  sceneNumber: number;
  sceneType: SceneType;
  adRole: AdRole;
  adAngle?: AdAngle;
  startTimeSeconds: number;
  endTimeSeconds: number;
  finalDurationSeconds: number;
  plannedDurationSeconds: number;
  heygenVisualDurationSeconds: number;
  spokenScript: string;
  overlayText: string;
  visualDescription: string;
  cameraDirection: string;
  needsVoice: boolean;
  needsHeyGen: boolean;
  needsBroll: boolean;
  audio: {
    localPath: string;
    publicUrl: string;
    durationSeconds: number;
  };
  heygen: {
    videoUrl: string;
    localPath: string;
    durationSeconds: number;
  };
  broll: {
    type: 'placeholder' | 'image' | 'video' | 'website' | 'generated' | 'model' | 'product' | 'testimonial' | 'feature_cards' | 'before_after' | 'process' | 'end_card';
    url: string;
    durationSeconds: number;
    elements: string[];
    motionDirection: string;
    assetNeeded: string;
  };
  overlay: {
    text: string;
    startAtSeconds: number;
    endAtSeconds: number;
    position: 'bottom' | 'top' | 'center';
    animation: 'fade-up' | 'fade' | 'slide';
  };
  transition: {
    type: string;
    durationSeconds: number;
  };
};

export type RenderManifest = {
  brandName: string;
  aspectRatio: CommercialFormat;
  fps: number;
  width: number;
  height: number;
  totalDurationSeconds: number;
  heygenVisualDurationSeconds: number;
  heygenVisualRatio: number;
  website: string;
  colors: string[];
  finalCta: string;
  concept: string;
  scenes: RenderManifestScene[];
};

export type CommercialScript = {
  brand: {
    name: string;
    website: string;
    summary: string;
    tone: string;
    colors: string[];
    cta: string;
  };
  commercial: {
    title: string;
    durationSeconds: number;
    format: CommercialFormat;
    concept: string;
    hook: string;
    finalCta: string;
  };
  speakers: Speaker[];
  scenes: Scene[];
  captions: Caption[];
  remotionProps: CommercialProps;
  elevenLabs: Array<{
    speaker: 'modelA' | 'modelB';
    voiceEnv: string;
    instructions: string;
    text: string;
  }>;
  heyGen: Array<{
    sceneId: string;
    avatarEnv: string;
    audioUrl: string;
    instructions: string;
  }>;
};

export type CommercialProps = {
  projectId: string;
  durationSeconds: number;
  format: CommercialFormat;
  brandName: string;
  website: string;
  colors: string[];
  scenes: Scene[];
  captions: Caption[];
  finalCta: string;
  concept: string;
  mockMode?: boolean;
  renderManifest?: RenderManifest;
};

export type ProjectStatus = {
  projectId: string;
  parentProjectId?: string;
  status: 'queued' | 'running' | 'done' | 'error';
  currentStep: string;
  steps: Array<{label: string; status: 'pending' | 'running' | 'done' | 'error'}>;
  error?: string;
  outputUrl?: string;
  folderPath: string;
};
