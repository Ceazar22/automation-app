import {NextResponse} from 'next/server';
import {z} from 'zod';
import {runCommercialGeneration} from '@/scripts/generate-commercial';
import {createProjectId, ensureProjectDirs, makeStatus, readInput, saveInput, saveStatus} from '@/scripts/lib/project';

export const runtime = 'nodejs';

const reviseSchema = z.object({
  revisionPrompt: z.string().min(5),
  mockMode: z.boolean().optional(),
});

export async function POST(request: Request, {params}: {params: Promise<{projectId: string}>}) {
  const {projectId: parentProjectId} = await params;
  const body = reviseSchema.parse(await request.json());
  const previousInput = await readInput(parentProjectId);
  const revisionInput = {
    ...previousInput,
    prompt: `${previousInput.prompt}\n\nRevision request: ${body.revisionPrompt}`,
    revisionPrompt: body.revisionPrompt,
    parentProjectId,
    mockMode: body.mockMode ?? previousInput.mockMode,
  };
  const projectId = createProjectId();

  await ensureProjectDirs(projectId);
  await saveInput(projectId, revisionInput);
  await saveStatus(projectId, {...makeStatus(projectId, 'queued', 0), parentProjectId});

  runCommercialGeneration(revisionInput, projectId).catch((error) => {
    console.error(`Revision failed for ${projectId}`, error);
  });

  return NextResponse.json({projectId, parentProjectId});
}
