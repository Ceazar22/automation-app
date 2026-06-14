import {mkdir, readFile, readdir, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import type {CommercialProps, CommercialScript, GenerateInput, ProjectStatus, RenderManifest} from './types';

export const generationRoot = path.join(process.cwd(), 'public', 'generated');

export const progressLabels = [
  'Creating script with Claude',
  'Generating voice with ElevenLabs',
  'Uploading audio',
  'Creating real-person video with HeyGen',
  'Rendering commercial with Remotion',
  'Done',
];

export const createProjectId = () =>
  `project-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

export const getProjectDir = (projectId: string) => path.join(generationRoot, projectId);

export const deleteProject = async (projectId: string) => {
  if (!/^project-[a-z0-9-]+$/i.test(projectId)) {
    throw new Error('Invalid project ID.');
  }

  const projectDir = getProjectDir(projectId);
  const relative = path.relative(generationRoot, projectDir);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Invalid project path.');
  }

  await rm(projectDir, {recursive: true, force: true});
};

export const ensureProjectDirs = async (projectId: string) => {
  const dir = getProjectDir(projectId);
  await mkdir(path.join(dir, 'audio'), {recursive: true});
  await mkdir(path.join(dir, 'videos'), {recursive: true});
  return dir;
};

export const writeJson = async (filePath: string, value: unknown) => {
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
};

export const saveInput = async (projectId: string, input: GenerateInput) => {
  await ensureProjectDirs(projectId);
  const {sessionApiSettings, ...safeInput} = input;
  await writeJson(path.join(getProjectDir(projectId), 'input.json'), safeInput);
};

export const readInput = async (projectId: string): Promise<GenerateInput> => {
  const raw = await readFile(path.join(getProjectDir(projectId), 'input.json'), 'utf8');
  return JSON.parse(raw) as GenerateInput;
};

export const saveScript = async (projectId: string, script: CommercialScript) => {
  await writeJson(path.join(getProjectDir(projectId), 'script.json'), script);
};

export const saveRemotionProps = async (projectId: string, props: CommercialProps) => {
  await writeJson(path.join(getProjectDir(projectId), 'remotion-props.json'), props);
};

export const saveRenderManifest = async (projectId: string, manifest: RenderManifest) => {
  await writeJson(path.join(getProjectDir(projectId), 'render-manifest.json'), manifest);
};

export const saveStatus = async (projectId: string, status: ProjectStatus) => {
  await writeJson(path.join(getProjectDir(projectId), 'status.json'), status);
};

export const readStatus = async (projectId: string): Promise<ProjectStatus> => {
  const raw = await readFile(path.join(getProjectDir(projectId), 'status.json'), 'utf8');
  return JSON.parse(raw) as ProjectStatus;
};

export const listRecentStatuses = async (limit = 10): Promise<ProjectStatus[]> => {
  try {
    const entries = await readdir(generationRoot, {withFileTypes: true});
    const statuses = await Promise.all(
      entries
        .filter((entry) => entry.isDirectory() && entry.name.startsWith('project-'))
        .map(async (entry) => {
          try {
            const statusPath = path.join(generationRoot, entry.name, 'status.json');
            const [statusValue, fileStat] = await Promise.all([readStatus(entry.name), stat(statusPath)]);
            return {statusValue, mtimeMs: fileStat.mtimeMs};
          } catch {
            return null;
          }
        }),
    );

    return statuses
      .filter((entry): entry is {statusValue: ProjectStatus; mtimeMs: number} => Boolean(entry))
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, limit)
      .map((entry) => entry.statusValue);
  } catch {
    return [];
  }
};

export const makeStatus = (
  projectId: string,
  status: ProjectStatus['status'],
  currentIndex: number,
  error?: string,
): ProjectStatus => ({
  projectId,
  parentProjectId: undefined,
  status,
  currentStep: progressLabels[currentIndex] ?? progressLabels[0],
  steps: progressLabels.map((label, index) => ({
    label,
    status:
      status === 'error' && index === currentIndex
        ? 'error'
        : index < currentIndex || status === 'done'
          ? 'done'
          : index === currentIndex
            ? 'running'
            : 'pending',
  })),
  error,
  outputUrl: status === 'done' ? `/generated/${projectId}/final.mp4` : undefined,
  folderPath: getProjectDir(projectId),
});
