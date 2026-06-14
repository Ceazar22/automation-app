import {AbsoluteFill, Audio, interpolate, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {CommercialEndCard} from './components/CommercialEndCard';
import {ProgressBadge} from './components/ProgressBadge';
import {SceneVideo} from './components/SceneVideo';
import type {CommercialProps, RenderManifestScene} from '../scripts/lib/types';

const sceneStart = (scene: RenderManifestScene) => scene.startTimeSeconds;
const sceneEnd = (scene: RenderManifestScene) => scene.endTimeSeconds;

export const PromptCommercial = (props: CommercialProps) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const manifest = props.renderManifest;
  const manifestScenes =
    manifest?.scenes ??
    props.scenes.map((scene): RenderManifestScene => ({
      sceneId: scene.id,
      sceneNumber: scene.sceneNumber ?? 1,
      sceneType: scene.sceneType ?? 'model',
      adRole: scene.adRole ?? 'desire',
      adAngle: scene.adAngle ?? 'problem_solution',
      startTimeSeconds: scene.start,
      endTimeSeconds: scene.end,
      finalDurationSeconds: scene.finalDurationSeconds ?? scene.end - scene.start,
      plannedDurationSeconds: scene.plannedDurationSeconds ?? scene.end - scene.start,
      heygenVisualDurationSeconds: scene.heygenVisualDurationSeconds ?? 0,
      spokenScript: scene.spokenScript || scene.dialogue,
      overlayText: scene.overlayText || scene.caption,
      visualDescription: scene.visualDescription,
      cameraDirection: scene.cameraDirection || '',
      needsVoice: Boolean(scene.needsVoice),
      needsHeyGen: Boolean(scene.needsHeyGen),
      needsBroll: scene.sceneType === 'visual' || scene.sceneType === 'proof',
      audio: {localPath: '', publicUrl: '', durationSeconds: scene.actualAudioDurationSeconds ?? 0},
      heygen: {videoUrl: scene.videoUrl || '', localPath: '', durationSeconds: scene.actualVideoDurationSeconds ?? 0},
      broll: {
        type: 'placeholder',
        url: '',
        durationSeconds: scene.finalDurationSeconds ?? scene.end - scene.start,
        elements: scene.brollElements ?? ['website mockup', 'product card', 'benefit icons'],
        motionDirection: scene.motionDirection ?? 'slow zoom with swipe transition',
        assetNeeded: scene.assetNeeded ?? '',
      },
      overlay: {
        text: scene.overlayText || scene.caption,
        startAtSeconds: 0.4,
        endAtSeconds: Math.max(0.5, (scene.finalDurationSeconds ?? scene.end - scene.start) - 0.25),
        position: 'bottom',
        animation: 'fade-up',
      },
      transition: {type: scene.transition || 'cut', durationSeconds: 0.25},
    }));
  const totalDurationSeconds = manifest?.totalDurationSeconds ?? props.durationSeconds;
  const brandName = manifest?.brandName ?? props.brandName;
  const website = manifest?.website ?? props.website;
  const finalCta = manifest?.finalCta ?? props.finalCta;
  const concept = manifest?.concept ?? props.concept;
  const colors = manifest?.colors ?? props.colors;
  const activeScene =
    manifestScenes.find((scene) => frame >= Math.floor(sceneStart(scene) * fps) && frame < Math.ceil(sceneEnd(scene) * fps)) ?? manifestScenes[0];
  const endCardStart = Math.max(0, Math.ceil((totalDurationSeconds - 5) * fps));
  const bg = colors[0] ?? '#0f172a';
  const accent = colors[2] ?? '#38bdf8';
  const glow = interpolate(frame, [0, fps * 2], [0.35, 0.8], {extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{background: bg, color: '#fff', fontFamily: 'Arial, Helvetica, sans-serif', overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 30% 10%, ${accent}55, transparent 34%), linear-gradient(160deg, ${bg}, #020617)`,
          opacity: glow,
        }}
      />
      {manifestScenes.map((scene) => (
        <Sequence
          key={scene.sceneId}
          from={Math.floor(scene.startTimeSeconds * fps)}
          durationInFrames={Math.max(1, Math.ceil(scene.finalDurationSeconds * fps))}
        >
          {scene.audio.publicUrl ? <Audio src={scene.audio.publicUrl} /> : null}
          <SceneVideo scene={scene} brandName={brandName} website={website} />
        </Sequence>
      ))}

      {activeScene ? (
        <>
          <ProgressBadge scene={activeScene} durationSeconds={totalDurationSeconds} />
        </>
      ) : null}

      <Sequence from={endCardStart} durationInFrames={5 * fps}>
        <CommercialEndCard brandName={brandName} website={website} cta={finalCta} concept={concept} />
      </Sequence>
    </AbsoluteFill>
  );
};
