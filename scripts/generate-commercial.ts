import path from 'node:path';
import {generateCommercialScript} from './lib/claude';
import {generateVoices} from './lib/elevenlabs';
import {generateHeyGenVideos} from './lib/heygen';
import {
  createProjectId,
  ensureProjectDirs,
  makeStatus,
  saveInput,
  saveRenderManifest,
  saveRemotionProps,
  saveScript,
  saveStatus,
} from './lib/project';
import {renderCommercial} from './lib/render-remotion';
import {buildRenderManifest, validateRenderManifest} from './lib/render-manifest';
import {getMissingRealRequirements} from './lib/settings';
import {uploadAudioForHeyGen} from './lib/storage';
import {applyTimedScenesToProps, retimeScenesFromAssets} from './lib/timing';
import type {GenerateInput} from './lib/types';

const statusForInput = (projectId: string, input: GenerateInput, status: ReturnType<typeof makeStatus>) => ({
  ...status,
  parentProjectId: input.parentProjectId,
});

export const runCommercialGeneration = async (input: GenerateInput, projectId = createProjectId()) => {
  const generationInput = {...input};
  let currentStepIndex = 0;
  await ensureProjectDirs(projectId);
  await saveInput(projectId, generationInput);

  try {
    const missingRequirements = await getMissingRealRequirements(generationInput.sessionApiSettings, {
      useHeyGen: generationInput.useHeyGen,
      speakerCount: generationInput.speakerCount,
    });
    if (!generationInput.mockMode && missingRequirements.length > 0) {
      throw new Error(
        `Real generation is missing: ${missingRequirements.join(', ')}. Turn Mock mode on for a fast preview, or add these settings for real APIs.`,
      );
    }

    currentStepIndex = 0;
    await saveStatus(projectId, statusForInput(projectId, generationInput, makeStatus(projectId, 'running', 0)));
    const script = await generateCommercialScript(generationInput, projectId);
    await saveScript(projectId, script);

    currentStepIndex = 1;
    await saveStatus(projectId, statusForInput(projectId, generationInput, makeStatus(projectId, 'running', 1)));
    const audioPaths = await generateVoices(projectId, script, generationInput);

    currentStepIndex = 2;
    await saveStatus(projectId, statusForInput(projectId, generationInput, makeStatus(projectId, 'running', 2)));
    const audioUrls = await uploadAudioForHeyGen(projectId, audioPaths);

    currentStepIndex = 3;
    await saveStatus(projectId, statusForInput(projectId, generationInput, makeStatus(projectId, 'running', 3)));
    const scenes = await generateHeyGenVideos(projectId, script, generationInput, audioUrls);
    const timedScenes = await retimeScenesFromAssets(projectId, scenes, audioPaths);
    const timedProps = applyTimedScenesToProps(script.remotionProps, timedScenes);
    const renderManifest = buildRenderManifest(projectId, timedProps, timedScenes, audioPaths, audioUrls);
    validateRenderManifest(renderManifest);
    await saveRenderManifest(projectId, renderManifest);
    const remotionProps = {...timedProps, renderManifest, mockMode: generationInput.mockMode};
    await saveRemotionProps(projectId, remotionProps);

    currentStepIndex = 4;
    await saveStatus(projectId, statusForInput(projectId, generationInput, makeStatus(projectId, 'running', 4)));
    await renderCommercial(projectId, remotionProps);

    await saveStatus(projectId, statusForInput(projectId, generationInput, makeStatus(projectId, 'done', 5)));
    return {projectId, outputPath: path.join(process.cwd(), 'public', 'generated', projectId, 'final.mp4')};
  } catch (error) {
    await saveStatus(
      projectId,
      statusForInput(
        projectId,
        generationInput,
        makeStatus(projectId, 'error', currentStepIndex, error instanceof Error ? error.message : String(error)),
      ),
    );
    throw error;
  }
};

const main = async () => {
  const input: GenerateInput = {
    prompt: process.argv.slice(2).join(' ') || 'A premium local service that needs a sharp UGC commercial.',
    website: '',
    brandName: 'Prompt Brand',
    durationSeconds: 30,
    format: '9:16',
    style: 'UGC commercial',
    speakerCount: 2,
    useHeyGen: false,
    mockMode: process.env.MOCK_MODE !== 'false',
  };
  const result = await runCommercialGeneration(input);
  console.log(`Generated ${result.projectId}: ${result.outputPath}`);
};

if (process.argv[1]?.endsWith('generate-commercial.ts')) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
