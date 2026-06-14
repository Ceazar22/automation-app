import {useCurrentFrame, useVideoConfig} from 'remotion';
import {sanitizeOverlayText} from '../../scripts/lib/commercial-scene';
import type {RenderManifestScene, Scene} from '../../scripts/lib/types';

type ProgressScene = Scene | RenderManifestScene;

export const ProgressBadge = ({scene, durationSeconds}: {scene: ProgressScene; durationSeconds: number}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const progress = Math.min(100, Math.max(0, (frame / (durationSeconds * fps)) * 100));
  const label = sanitizeOverlayText('overlay' in scene ? scene.overlay.text : scene.overlayText || scene.caption || scene.title);

  return (
    <div
      style={{
        position: 'absolute',
        left: 46,
        right: 46,
        bottom: 28,
        height: 8,
        borderRadius: 999,
        overflow: 'hidden',
        background: 'rgba(255,255,255,0.18)',
      }}
    >
      <div style={{height: '100%', width: `${progress}%`, background: '#fff'}} />
      <div style={{position: 'absolute', right: 0, bottom: 18, fontSize: 22, fontWeight: 800, opacity: 0.72}}>{label}</div>
    </div>
  );
};
