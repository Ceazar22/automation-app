import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import {sanitizeScene} from './commercial-scene';
import type {CommercialProps, CommercialScript, GenerateInput, Scene} from './types';

export const buildMockScript = (input: GenerateInput, projectId: string): CommercialScript => {
  const speakers = [
    {
      id: 'modelA' as const,
      name: 'Model A',
      personality: 'Warm, confident product guide',
      voiceStyle: 'Conversational, polished, friendly authority',
      heygenAvatarEnv: 'HEYGEN_MODEL_A_AVATAR_ID',
      elevenLabsVoiceEnv: 'ELEVENLABS_MODEL_A_VOICE_ID',
    },
    {
      id: 'modelB' as const,
      name: 'Model B',
      personality: 'Curious buyer who makes the value feel real',
      voiceStyle: 'Bright, natural, lightly enthusiastic',
      heygenAvatarEnv: 'HEYGEN_MODEL_B_AVATAR_ID',
      elevenLabsVoiceEnv: 'ELEVENLABS_MODEL_B_VOICE_ID',
    },
  ].slice(0, input.speakerCount);

  const sceneCount = 5;
  const sceneLength = input.durationSeconds / sceneCount;
  const sceneTypes: NonNullable<Scene['sceneType']>[] = ['hook', 'problem', 'solution', 'proof', 'cta'];
  const adRoles = ['attention', 'pain', 'desire', 'proof', 'action'] as const;
  const scenes: Scene[] = Array.from({length: sceneCount}, (_, index) => {
    const speaker: Scene['speaker'] = input.speakerCount === 1 || index % 2 === 0 ? 'modelA' : 'modelB';
    const start = Math.round(index * sceneLength);
    const end = index === sceneCount - 1 ? input.durationSeconds : Math.round((index + 1) * sceneLength);
    const captions = [
      input.revisionPrompt ? `Here is the revised ad angle: ${input.revisionPrompt}.` : `Tired of wasting time trying to make this look right?`,
      `Most people just need a faster way to get from idea to done.`,
      `That is where ${input.brandName || 'this offer'} makes it simple.`,
      `You get clear steps, better proof, and less back and forth.`,
      `Go to ${input.website || 'the website'} and start today.`,
    ];
    const overlays = ['Stop Wasting Time', 'The Real Problem', 'Here Is The Fix', 'Proof It Works', 'Start Today'];

    const modelScene = sceneTypes[index] === 'model' || sceneTypes[index] === 'cta';
    return sanitizeScene({
      id: `scene-${index + 1}`,
      sceneNumber: index + 1,
      sceneType: sceneTypes[index],
      plannedDurationSeconds: Math.max(1, end - start),
      durationSeconds: Math.max(1, end - start),
      actualAudioDurationSeconds: 0,
      actualVideoDurationSeconds: 0,
      finalDurationSeconds: 0,
      start,
      end,
      title: index === 0 ? 'Thumb-stopping hook' : index === sceneCount - 1 ? 'Conversion close' : `Proof point ${index}`,
      adRole: adRoles[index],
      adAngle: 'problem_solution',
      visualDescription: `${input.style} scene with a real-person presenter, crisp product overlay, and clean studio lighting.`,
      cameraDirection: modelScene ? 'medium close-up with natural hand movement' : 'smooth product close-ups and lifestyle cutaways',
      brollType: index === 3 ? 'proof_cards' : 'website_mockup',
      brollElements: index === 3 ? ['customer proof', 'premium print quality', 'fast turnaround'] : ['website mockup', 'product card', 'benefit icons'],
      motionDirection: modelScene ? 'jump cut crop variation with b-roll cutaway' : 'slow zoom with swipe transition',
      assetNeeded: '',
      speaker,
      spokenScript: modelScene ? captions[index] : '',
      needsVoice: modelScene,
      needsHeyGen: modelScene,
      dialogue: modelScene ? captions[index] : '',
      caption: overlays[index],
      overlayText: overlays[index],
      productOverlay: overlays[index],
      heygenPrompt: `Real-person ${speaker} presenter delivers: ${captions[index]}`,
      background: index % 2 === 0 ? 'soft gradient studio wall' : 'bright lifestyle workspace',
      transition: index === 0 ? 'spring fade' : 'slide fade',
      mood: 'premium, energetic, clean, trustworthy',
    }, index);
  });

  const props: CommercialProps = {
    projectId,
    durationSeconds: input.durationSeconds,
    format: input.format,
    brandName: input.brandName || 'Your Brand',
    website: input.website,
    colors: ['#0f172a', '#f8fafc', '#38bdf8', '#f59e0b'],
    scenes,
    captions: scenes.map((scene) => ({
      start: scene.start,
      end: scene.end,
      speaker: scene.speaker,
      text: scene.overlayText || scene.caption,
    })),
    finalCta: input.website ? `Go to ${input.website}` : 'Start today',
    concept: input.prompt,
    mockMode: true,
  };

  return {
    brand: {
      name: props.brandName,
      website: input.website,
      summary: `A polished ${input.style.toLowerCase()} for ${props.brandName}.`,
      tone: input.style,
      colors: props.colors,
      cta: props.finalCta,
    },
    commercial: {
      title: `${props.brandName} Commercial`,
      durationSeconds: input.durationSeconds,
      format: input.format,
      concept: input.prompt,
      hook: scenes[0]?.caption ?? input.prompt,
      finalCta: props.finalCta,
    },
    speakers,
    scenes,
    captions: props.captions,
    remotionProps: props,
    elevenLabs: speakers.map((speaker) => ({
      speaker: speaker.id,
      voiceEnv: speaker.elevenLabsVoiceEnv,
      instructions: speaker.voiceStyle,
      text: scenes.filter((scene) => scene.speaker === speaker.id).map((scene) => scene.spokenScript || scene.dialogue).join(' '),
    })),
    heyGen: scenes.map((scene) => ({
      sceneId: scene.id,
      avatarEnv: scene.speaker === 'modelA' ? 'HEYGEN_MODEL_A_AVATAR_ID' : 'HEYGEN_MODEL_B_AVATAR_ID',
      audioUrl: '',
      instructions: scene.heygenPrompt,
    })),
  };
};

export const writeMockMp3 = async (filePath: string) => {
  await writeFile(filePath, 'MOCK MP3 PLACEHOLDER\n', 'utf8');
};

export const mockVideoUrl = (projectId: string, sceneId: string) =>
  `/generated/${projectId}/videos/${sceneId}.mp4`;

export const localProjectPath = (projectId: string, ...parts: string[]) =>
  path.join(process.cwd(), 'public', 'generated', projectId, ...parts);
