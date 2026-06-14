import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {sanitizeOverlayText} from '../../scripts/lib/commercial-scene';
import type {RenderManifestScene, Scene} from '../../scripts/lib/types';

type OverlayScene = Scene | RenderManifestScene;

const timing = (scene: OverlayScene) =>
  'startTimeSeconds' in scene
    ? {start: scene.startTimeSeconds, duration: scene.finalDurationSeconds, text: scene.overlay.text}
    : {start: scene.start, duration: scene.finalDurationSeconds ?? scene.end - scene.start, text: scene.overlayText || scene.caption || scene.productOverlay};

export const ProductOverlay = ({scene, brandName, website}: {scene: OverlayScene; brandName: string; website: string}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sceneTiming = timing(scene);
  const sceneStartFrame = Math.floor(sceneTiming.start * fps);
  const sceneFrames = Math.max(1, Math.ceil(sceneTiming.duration * fps));
  const animationFrames = Math.min(14, Math.max(4, Math.floor(sceneFrames * 0.2)));
  const opacity = interpolate(frame, [sceneStartFrame, sceneStartFrame + animationFrames], [0, 1], {extrapolateRight: 'clamp'});
  const overlayText = sanitizeOverlayText(sceneTiming.text || brandName);

  return (
    <div
      style={{
        position: 'absolute',
        top: 46,
        left: 46,
        right: 46,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 24,
        opacity,
      }}
    >
      <div
        style={{
          background: '#ffffff',
          color: '#0f172a',
          borderRadius: 8,
          padding: '18px 22px',
          maxWidth: 560,
          boxShadow: '0 22px 80px rgba(0,0,0,0.18)',
        }}
      >
        <div style={{fontSize: 26, fontWeight: 800, opacity: 0.66}}>{brandName}</div>
        <div style={{fontSize: 38, fontWeight: 900, marginTop: 6}}>{overlayText}</div>
      </div>
      {website ? (
        <div style={{fontSize: 24, fontWeight: 800, background: 'rgba(255,255,255,0.16)', padding: '14px 18px', borderRadius: 8}}>
          {website.replace(/^https?:\/\//, '')}
        </div>
      ) : null}
    </div>
  );
};
