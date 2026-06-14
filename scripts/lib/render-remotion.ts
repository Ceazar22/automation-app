import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {getProjectDir} from './project';
import type {CommercialProps} from './types';

const resolveGeneratedMediaUrls = (props: CommercialProps): CommercialProps => ({
  ...props,
  renderManifest: props.renderManifest
    ? {
        ...props.renderManifest,
        scenes: props.renderManifest.scenes.map((scene) => ({
          ...scene,
          audio: {
            ...scene.audio,
            publicUrl: scene.audio.publicUrl?.startsWith('/generated/')
              ? `${(process.env.REMOTION_MEDIA_BASE_URL || process.env.PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')}${scene.audio.publicUrl}`
              : scene.audio.publicUrl,
          },
          heygen: {
            ...scene.heygen,
            videoUrl: scene.heygen.videoUrl?.startsWith('/generated/')
              ? `${(process.env.REMOTION_MEDIA_BASE_URL || process.env.PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')}${scene.heygen.videoUrl}`
              : scene.heygen.videoUrl,
          },
        })),
      }
    : undefined,
  scenes: props.scenes.map((scene) => ({
    ...scene,
    videoUrl: scene.videoUrl?.startsWith('/generated/')
      ? `${(process.env.REMOTION_MEDIA_BASE_URL || process.env.PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')}${scene.videoUrl}`
      : scene.videoUrl,
  })),
});

export const renderCommercial = async (projectId: string, props: CommercialProps) => {
  const remotionTmpDir = path.join(process.cwd(), '.remotion-tmp');
  await mkdir(remotionTmpDir, {recursive: true});
  process.env.TMPDIR = remotionTmpDir;
  process.env.TEMP = remotionTmpDir;
  process.env.TMP = remotionTmpDir;

  const renderProps = resolveGeneratedMediaUrls(props);
  const load = new Function('specifier', 'return import(specifier)') as <T>(specifier: string) => Promise<T>;
  const [{bundle}, {selectComposition, renderMedia}] = await Promise.all([
    load<typeof import('@remotion/bundler')>('@remotion/bundler'),
    load<typeof import('@remotion/renderer')>('@remotion/renderer'),
  ]);
  const entry = path.join(process.cwd(), 'src', 'index.ts');
  const serveUrl = await bundle({entryPoint: entry});
  const composition = await selectComposition({
    serveUrl,
    id: 'PromptCommercial',
    inputProps: renderProps,
  });
  const outputLocation = path.join(getProjectDir(projectId), 'final.mp4');

  const render = async (inputProps: CommercialProps, scale = 1) =>
    renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      concurrency: 1,
      scale,
      outputLocation,
      inputProps,
    });

  try {
    await render(renderProps);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const canRetryScaled =
      message.includes('out of memory') ||
      message.includes('disk space') ||
      message.includes('ERR_INSUFFICIENT_RESOURCES') ||
      message.includes('ECONNRESET') ||
      message.includes('Page crashed');
    if (canRetryScaled) {
      try {
        await render(renderProps, Number(process.env.REMOTION_FALLBACK_SCALE ?? 0.5));
        return outputLocation;
      } catch {
        const fallbackProps = {
          ...props,
          renderManifest: props.renderManifest
            ? {
                ...props.renderManifest,
                scenes: props.renderManifest.scenes.map((scene) => ({
                  ...scene,
                  heygen: {...scene.heygen, videoUrl: '', localPath: '', durationSeconds: 0},
                })),
              }
            : undefined,
          scenes: props.scenes.map((scene) => ({...scene, videoUrl: undefined})),
        };
        await render(fallbackProps, Number(process.env.REMOTION_FALLBACK_SCALE ?? 0.5));
        return outputLocation;
      }
    }

    const canRetryWithoutSceneVideos =
      renderProps.scenes.some((scene) => scene.videoUrl) &&
      (message.includes('MEDIA_ELEMENT_ERROR') ||
        message.includes('Format error') ||
        message.includes('while playing the video') ||
        message.includes('status code of 404') ||
        message.includes('Page crashed'));

    if (!canRetryWithoutSceneVideos) {
      throw error;
    }

    const fallbackProps = {
      ...props,
      renderManifest: props.renderManifest
        ? {
            ...props.renderManifest,
            scenes: props.renderManifest.scenes.map((scene) => ({
              ...scene,
              heygen: {...scene.heygen, videoUrl: '', localPath: '', durationSeconds: 0},
            })),
          }
        : undefined,
      scenes: props.scenes.map((scene) => ({...scene, videoUrl: undefined})),
    };

    await render(fallbackProps);
  }

  return outputLocation;
};
