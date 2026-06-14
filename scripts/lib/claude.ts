import {z} from 'zod';
import {isModelScene, normalizeSceneType, sanitizeOverlayText, sanitizeScene, stripProductionLanguage} from './commercial-scene';
import {buildMockScript} from './mock';
import {getSetting} from './settings';
import type {CommercialScript, GenerateInput, Scene} from './types';

const scriptSchema: z.ZodType<CommercialScript> = z.any();

const isMock = (input: GenerateInput) => input.mockMode;

const commercialPlanTool = {
  name: 'create_commercial_plan',
  description: 'Create a structured commercial video plan.',
  input_schema: {
    type: 'object',
    additionalProperties: true,
    required: ['brand', 'commercial', 'scenes', 'captions', 'elevenLabs'],
    properties: {
      brand: {type: 'object', additionalProperties: true},
      commercial: {type: 'object', additionalProperties: true},
      speakers: {type: 'array', items: {type: 'object', additionalProperties: true}},
      scenes: {
        type: 'array',
        minItems: 5,
        items: {
          type: 'object',
          additionalProperties: true,
          required: [
            'sceneNumber',
            'sceneType',
            'plannedDurationSeconds',
            'spokenScript',
            'overlayText',
            'visualDescription',
            'cameraDirection',
            'transition',
            'mood',
          ],
          properties: {
            id: {type: 'string'},
            sceneNumber: {type: 'number'},
            sceneType: {type: 'string', enum: ['hook', 'problem', 'solution', 'benefit', 'proof', 'offer', 'cta']},
            adRole: {type: 'string', enum: ['attention', 'pain', 'desire', 'proof', 'action']},
            plannedDurationSeconds: {type: 'number'},
            actualAudioDurationSeconds: {type: 'number'},
            actualVideoDurationSeconds: {type: 'number'},
            finalDurationSeconds: {type: 'number'},
            start: {type: 'number'},
            end: {type: 'number'},
            title: {type: 'string'},
            spokenScript: {type: 'string'},
            needsVoice: {type: 'boolean'},
            needsHeyGen: {type: 'boolean'},
            overlayText: {type: 'string'},
            visualDescription: {type: 'string'},
            cameraDirection: {type: 'string'},
            brollType: {type: 'string'},
            brollElements: {type: 'array', items: {type: 'string'}},
            motionDirection: {type: 'string'},
            assetNeeded: {type: 'string'},
            speaker: {type: 'string', enum: ['modelA', 'modelB']},
            dialogue: {type: 'string'},
            caption: {type: 'string'},
            productOverlay: {type: 'string'},
            heygenPrompt: {type: 'string'},
            background: {type: 'string'},
            transition: {type: 'string'},
            mood: {type: 'string'},
          },
        },
      },
      captions: {type: 'array', items: {type: 'object', additionalProperties: true}},
      remotionProps: {type: 'object', additionalProperties: true},
      elevenLabs: {type: 'array', items: {type: 'object', additionalProperties: true}},
      heyGen: {type: 'array', items: {type: 'object', additionalProperties: true}},
    },
  },
};

const extractJson = (text: string) => {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) return fenced[1].trim();

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed;
};

const textFromLines = (value: unknown) => {
  if (!Array.isArray(value)) return '';
  return value
    .map((line) => (typeof line === 'object' && line && 'text' in line ? String((line as {text?: unknown}).text ?? '') : ''))
    .filter(Boolean)
    .join(' ');
};

const fallbackSpokenScript = (
  scene: Record<string, unknown>,
  sceneType: Scene['sceneType'],
  input: GenerateInput,
  commercial: Record<string, unknown>,
) => {
  const direct = String(scene.spokenScript ?? scene.dialogue ?? scene.text ?? '').trim();
  if (direct) return direct;

  const brand = input.brandName || 'this offer';
  const prompt = input.prompt.replace(/\s+/g, ' ').trim();
  if (sceneType === 'hook') {
    return String(commercial.hook ?? '').trim() || `Tired of wasting time? Here is the faster way with ${brand}.`;
  }
  if (sceneType === 'solution') {
    return `Here is the easier way: ${brand} helps you get the result faster, without the usual stress.`;
  }
  if (sceneType === 'offer' || sceneType === 'cta') {
    return String(commercial.finalCta ?? '').trim() || `Go to ${input.website || brand} and get started today.`;
  }
  if (sceneType === 'model') {
    return prompt ? `Here is why this matters: ${prompt}` : `Here is why ${brand} is worth checking out.`;
  }

  return '';
};

const normalizeScript = (rawScript: CommercialScript, input: GenerateInput, projectId: string): CommercialScript => {
  const raw = rawScript as unknown as {
    brand?: Record<string, unknown>;
    commercial?: Record<string, unknown>;
    scenes?: Array<Record<string, unknown>>;
    captions?: Array<Record<string, unknown>>;
    elevenLabs?: Array<Record<string, unknown>>;
    remotionProps?: Record<string, unknown>;
  };
  const brand = raw.brand ?? {};
  const commercial = raw.commercial ?? {};
  const durationSeconds = input.durationSeconds;
  const rawScenes = Array.isArray(raw.scenes) ? raw.scenes : [];
  const rawCaptions = Array.isArray(raw.captions) ? raw.captions : [];
  const rawVoices = Array.isArray(raw.elevenLabs) ? raw.elevenLabs : [];

  let cursor = 0;
  const scenes: Scene[] = rawScenes.map((scene, index) => {
    const id = String(scene.id ?? scene.sceneId ?? `scene-${index + 1}`);
    const sceneType = normalizeSceneType(scene.sceneType ?? scene.type ?? scene.category, index);
    const defaultDuration = Math.max(4, Math.round(durationSeconds / Math.max(rawScenes.length, 1)));
    const sceneDuration = Number(scene.plannedDurationSeconds ?? scene.durationSeconds ?? scene.duration ?? scene.length ?? defaultDuration);
    const start = Number(scene.start ?? scene.startSec ?? cursor);
    const end = Number(scene.end ?? scene.endSec ?? start + sceneDuration);
    cursor = Math.max(end, start + 1);
    const speaker: Scene['speaker'] = scene.speaker === 'modelB' ? 'modelB' : 'modelA';
    const matchingCaption = rawCaptions.find((caption) => String(caption.sceneId ?? caption.id) === String(scene.sceneId ?? scene.id));
    const modelScene = isModelScene({sceneType});
    const spokenScript = modelScene ? fallbackSpokenScript(scene, sceneType, input, commercial) : '';
    const overlayText = sanitizeOverlayText(String(scene.overlayText ?? scene.caption ?? matchingCaption?.text ?? scene.productOverlay ?? spokenScript));

    return sanitizeScene({
      id,
      sceneNumber: Number(scene.sceneNumber ?? index + 1),
      sceneType,
      plannedDurationSeconds: Math.max(1, end - start),
      durationSeconds: Math.max(1, end - start),
      actualAudioDurationSeconds: 0,
      actualVideoDurationSeconds: 0,
      finalDurationSeconds: 0,
      start,
      end: Math.max(end, start + 1),
      title: String(scene.title ?? overlayText ?? `Scene ${index + 1}`),
      adRole: String(scene.adRole ?? (index === 0 ? 'attention' : index === 1 ? 'pain' : index === 2 ? 'desire' : index === 3 ? 'proof' : 'action')) as Scene['adRole'],
      adAngle: String(scene.adAngle ?? 'problem_solution') as Scene['adAngle'],
      spokenScript,
      needsVoice: modelScene && Boolean(spokenScript.trim()),
      needsHeyGen: modelScene && Boolean(spokenScript.trim()),
      overlayText,
      visualDescription: stripProductionLanguage(
        String(scene.visualDescription ?? scene.visualNotes ?? scene.action ?? scene.setting ?? 'Premium commercial visuals'),
      ),
      cameraDirection: stripProductionLanguage(String(scene.cameraDirection ?? scene.camera ?? 'Clean modern camera movement')),
      brollType: String(scene.brollType ?? scene.visualType ?? (sceneType === 'proof' ? 'proof_cards' : 'website_mockup')),
      brollElements: Array.isArray(scene.brollElements)
        ? scene.brollElements.map(String)
        : ['website screenshot', 'product card', 'benefit icons'],
      motionDirection: stripProductionLanguage(String(scene.motionDirection ?? scene.cameraDirection ?? 'slow zoom with swipe transition')),
      assetNeeded: stripProductionLanguage(String(scene.assetNeeded ?? '')),
      speaker,
      dialogue: spokenScript,
      caption: overlayText,
      productOverlay: overlayText,
      heygenPrompt: String(scene.heygenPrompt ?? scene.action ?? scene.visualNotes ?? 'Natural UGC delivery'),
      background: String(scene.background ?? scene.setting ?? '#0f172a'),
      transition: String(scene.transition ?? 'cut'),
      mood: String(scene.mood ?? 'premium, energetic, clean, trustworthy'),
    }, index);
  });

  const captions = scenes.map((scene) => ({
    start: scene.start,
    end: scene.end,
    speaker: scene.speaker,
    text: scene.overlayText || scene.caption || scene.dialogue,
  }));

  const elevenLabs = (['modelA', 'modelB'] as const)
    .filter((speaker) => input.speakerCount === 2 || speaker === 'modelA')
    .map((speaker) => {
      const configured = rawVoices.find((voice) => voice.speaker === speaker);
      const text = String(configured?.text ?? textFromLines(configured?.lines) ?? '').trim();
      const sceneDialogue = scenes
        .filter((scene) => scene.speaker === speaker && (scene.sceneType === 'model' || scene.sceneType === 'cta'))
        .map((scene) => scene.spokenScript || scene.dialogue)
        .filter(Boolean)
        .join(' ');

      return {
        speaker,
        voiceEnv: speaker === 'modelA' ? 'ELEVENLABS_MODEL_A_VOICE_ID' : 'ELEVENLABS_MODEL_B_VOICE_ID',
        instructions: String(configured?.instructions ?? configured?.voiceStyle ?? 'Natural, conversational UGC voice'),
        text: text || sceneDialogue,
      };
    })
    .filter((voice) => voice.text.trim());

  const parsed: CommercialScript = {
    ...(rawScript as CommercialScript),
    brand: {
      name: String(brand.name ?? input.brandName ?? 'Your Brand'),
      website: String(brand.website ?? input.website ?? ''),
      summary: String(brand.summary ?? commercial.concept ?? input.prompt),
      tone: String(brand.tone ?? input.style),
      colors: Array.isArray(brand.colors) && brand.colors.length ? (brand.colors as string[]) : ['#0f172a', '#f8fafc', '#38bdf8'],
      cta: String(brand.cta ?? commercial.finalCta ?? 'Learn more'),
    },
    commercial: {
      title: String(commercial.title ?? `${input.brandName || 'Brand'} Commercial`),
      durationSeconds,
      format: input.format,
      concept: String(commercial.concept ?? input.prompt),
      hook: String(commercial.hook ?? scenes[0]?.overlayText ?? scenes[0]?.caption ?? input.prompt),
      finalCta: String(commercial.finalCta ?? brand.cta ?? 'Learn more'),
    },
    scenes,
    captions,
    elevenLabs,
  };

  parsed.remotionProps = {
    ...parsed.remotionProps,
    projectId,
    durationSeconds,
    format: input.format,
    brandName: parsed.brand.name || input.brandName,
    website: parsed.brand.website || input.website,
    colors: parsed.brand.colors,
    scenes: parsed.scenes,
    captions: parsed.captions,
    finalCta: parsed.commercial.finalCta,
    concept: parsed.commercial.concept,
    mockMode: false,
  };

  return parsed;
};

const validateScriptForGeneration = (script: CommercialScript, input: GenerateInput) => {
  if (!script.scenes.length) {
    throw new Error('Claude script did not include any scenes. No provider credits were used after Claude.');
  }

  const requiredSpeakers = (['modelA', 'modelB'] as const).filter((speaker) => input.speakerCount === 2 || speaker === 'modelA');
  for (const speaker of requiredSpeakers) {
    const hasScene = script.scenes.some((scene) => scene.speaker === speaker && (scene.sceneType === 'model' || scene.sceneType === 'cta'));
    const voice = script.elevenLabs.find((item) => item.speaker === speaker);
    if (hasScene && !voice?.text?.trim()) {
      throw new Error(`Claude script is missing ElevenLabs text for ${speaker}. No ElevenLabs credits were used.`);
    }
  }

  for (const scene of script.scenes) {
    if (!Number.isFinite(scene.start) || !Number.isFinite(scene.end) || scene.end <= scene.start) {
      throw new Error(`Claude script has invalid timing for ${scene.id}. No provider credits were used after Claude.`);
    }
  }
};

export const generateCommercialScript = async (
  input: GenerateInput,
  projectId: string,
): Promise<CommercialScript> => {
  if (isMock(input)) {
    return buildMockScript(input, projectId);
  }

  const apiKey = await getSetting('anthropicApiKey', 'ANTHROPIC_API_KEY', input.sessionApiSettings);
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is required when MOCK_MODE=false.');
  }

  const prompt = [
    'Use the create_commercial_plan tool. Do not write markdown or prose.',
    'You are creating a commercial blueprint. You do not create final timings.',
    'plannedDurationSeconds is only an estimate. The backend will override timing after audio and video generation.',
    'Separate spoken words, visible overlay text, and private production direction.',
    'Create a direct-response UGC ad, not a polished corporate commercial.',
    'The output should feel like a high-converting paid social ad for TikTok, Instagram Reels, Facebook Ads, YouTube Shorts, and landing pages.',
    'You are not creating a HeyGen avatar video. You are creating a direct-response ad edit plan. HeyGen is only used for short spokesperson moments. Most of the final video should be Remotion-edited b-roll, product visuals, website visuals, proof, captions, cards, and CTA graphics.',
    'Use this exact ad structure: 1 HOOK 0-3 seconds, 2 PROBLEM / PAIN 3-7 seconds, 3 SOLUTION 7-14 seconds, 4 BENEFITS / PROOF 14-23 seconds, 5 OFFER / CTA 23-30 seconds.',
    'Scene 1 must be sceneType hook, adRole attention, strong bold hook or pattern interrupt. HeyGen/model can appear briefly.',
    'Scene 2 must be sceneType problem, adRole pain, fast b-roll or website/product visuals showing the customer pain. Voice can continue over b-roll.',
    'Scene 3 must be sceneType solution, adRole desire, introduce the product or service and how it solves the problem. Use short model moment plus product visuals.',
    'Scene 4 must be sceneType proof or benefit, adRole proof, show 2-3 benefits, proof, reviews, process, before/after, product shots, or website scroll. No long talking-head section.',
    'Scene 5 must be sceneType cta or offer, adRole action, clear offer and CTA with button, URL, logo, discount, booking instruction, or get started today.',
    'Ad pacing: first 3 seconds must be strong, cut every 1-3 seconds, avoid slow cinematic intros, avoid long explanations, use punchy captions, make the viewer understand the offer fast.',
    'Copywriting style: direct-response ad language such as Tired of, Here is how, Stop wasting time on, This helps you, Get X without Y, Built for, Order today, Book now, Try it today.',
    'Do not use generic commercial lines like Experience the future of, Welcome to a new era, Discover excellence, Elevate your brand, unless the user asks for luxury style.',
    'Do not use em dashes anywhere. Avoid long dash characters in scripts, captions, overlays, CTAs, titles, and descriptions. Use commas, periods, colons, or short sentences instead.',
    'The tool input must match this exact shape. Each scene must include sceneType as one of hook, problem, solution, benefit, proof, offer, cta:',
    '{"brand":{"name":"","website":"","summary":"","tone":"","colors":[],"cta":""},"commercial":{"title":"","durationSeconds":30,"format":"9:16","concept":"","hook":"","finalCta":""},"speakers":[],"scenes":[{"sceneId":"scene-1","sceneNumber":1,"sceneType":"hook","adRole":"attention","plannedDurationSeconds":3,"spokenScript":"Only what the speaker or voiceover says.","overlayText":"Short visible ad caption, max 6 words.","visualDescription":"Private production direction. Never render this text on screen.","brollType":"model","brollElements":["tight spokesperson crop","pattern interrupt caption"],"needsVoice":true,"needsHeyGen":true,"needsBroll":false,"motionDirection":"fast zoom, punch-in, jump cut","transition":"punch"}],"captions":[],"remotionProps":{},"elevenLabs":[],"heyGen":[]}',
    `Project ID: ${projectId}`,
    `Brand name: ${input.brandName}`,
    `Website: ${input.website}`,
    `Duration: ${input.durationSeconds}`,
    `Format: ${input.format}`,
    `Style: ${input.style}`,
    `Speaker count: ${input.speakerCount}`,
    `Commercial prompt: ${input.prompt}`,
    input.revisionPrompt ? `Revision request: ${input.revisionPrompt}` : '',
    input.parentProjectId ? `Revise from previous project ID: ${input.parentProjectId}` : '',
    'Infer these global details from the prompt and website when available: brandName, productOrService, targetAudience, mainProblem, keyBenefits, offer, tone, CTA, platform, videoLength, aspectRatio, and visualStyle.',
    'Do not hardcode any niche, brand, product, shirt example, or previous project name. Make the commercial work for whatever brand, service, product, app, creator, local business, event, or ecommerce store the user enters.',
    'Use modelA and modelB only. If one speaker is requested, use modelA only.',
    'For model and cta scenes, include spokenScript and heygenPrompt, and set needsVoice and needsHeyGen to true. For visual and proof scenes, spokenScript must be an empty string, needsVoice and needsHeyGen false, needsBroll true. Put private production direction only in visualDescription, cameraDirection, and transition.',
    'Each problem, benefit, proof, offer, or CTA scene must include brollType, brollElements, motionDirection, overlayText, and assetNeeded. Good brollType values include website, product, testimonial, feature_cards, before_after, process, end_card, placeholder.',
    'Ad flow must be: 1 hook, 2 problem, 3 solution, 4 proof or benefit, 5 cta or offer. HeyGen should feel like one ingredient, not the whole ad.',
    'Visible on-screen text must only use overlayText. Never put production direction in overlayText. overlayText examples: Custom Shirts, Fast. Made For Your Brand. No Design Stress. Premium Print Quality. Start Your Order.',
    'For 30 seconds, make 5 scenes around 3, 4, 7, 9, and 7 seconds. For 45 or 60 seconds, keep the same direct-response structure and add more fast cutaways rather than long static talking-head sections.',
    'plannedDurationSeconds is only an estimate. The backend will override it after ElevenLabs audio and HeyGen video generation. If spokenScript is long, either keep it natural but concise or expect the backend to extend the scene duration so audio is never cut off.',
    'Output must include: scene-by-scene breakdown, spokesperson/model script, visual/b-roll direction for each scene, caption text, suggested camera movement, suggested transitions, and final CTA inside the JSON fields.',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
      max_tokens: 4000,
      temperature: 0.7,
      tools: [commercialPlanTool],
      tool_choice: {type: 'tool', name: 'create_commercial_plan'},
      messages: [{role: 'user', content: prompt}],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude request failed: ${response.status} ${await response.text()}`);
  }

  let parsed: CommercialScript;
  const data = await response.json();
  const toolUse = data.content?.find((part: {type: string; name?: string}) => part.type === 'tool_use' && part.name === 'create_commercial_plan');
  if (toolUse?.input) {
    parsed = normalizeScript(toolUse.input as CommercialScript, input, projectId);
  } else {
    const text = data.content?.find((part: {type: string}) => part.type === 'text')?.text;
    if (!text) {
      throw new Error('Claude returned no structured commercial plan.');
    }

    try {
      parsed = normalizeScript(JSON.parse(extractJson(text)) as CommercialScript, input, projectId);
    } catch (error) {
      throw new Error(
        `Claude returned script text, but it was not valid JSON after cleanup. ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  validateScriptForGeneration(parsed, input);

  return scriptSchema.parse(parsed);
};
