import {NextResponse} from 'next/server';
import {z} from 'zod';
import {runCommercialGeneration} from '@/scripts/generate-commercial';
import {createProjectId, ensureProjectDirs, makeStatus, saveInput, saveStatus} from '@/scripts/lib/project';

export const runtime = 'nodejs';

const inputSchema = z.object({
  prompt: z.string().min(5),
  revisionPrompt: z.string().optional(),
  parentProjectId: z.string().optional(),
  website: z.string().default(''),
  brandName: z.string().default(''),
  durationSeconds: z.union([z.literal(30), z.literal(45), z.literal(60)]),
  format: z.union([z.literal('9:16'), z.literal('1:1'), z.literal('16:9')]),
  style: z.union([
    z.literal('UGC commercial'),
    z.literal('luxury commercial'),
    z.literal('playful lifestyle'),
    z.literal('founder story'),
    z.literal('product demo'),
  ]),
  speakerCount: z.union([z.literal(1), z.literal(2)]),
  useHeyGen: z.boolean(),
  mockMode: z.boolean(),
  sessionApiSettings: z
    .object({
      anthropicApiKey: z.string().optional(),
      elevenLabsApiKey: z.string().optional(),
      heyGenApiKey: z.string().optional(),
      elevenLabsModelAVoiceId: z.string().optional(),
      elevenLabsModelBVoiceId: z.string().optional(),
      heyGenModelAAvatarId: z.string().optional(),
      heyGenModelBAvatarId: z.string().optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const input = inputSchema.parse(await request.json());
  const projectId = createProjectId();

  await ensureProjectDirs(projectId);
  await saveInput(projectId, input);
  await saveStatus(projectId, {...makeStatus(projectId, 'queued', 0), parentProjectId: input.parentProjectId});

  runCommercialGeneration(input, projectId).catch((error) => {
    console.error(`Generation failed for ${projectId}`, error);
  });

  return NextResponse.json({projectId});
}
