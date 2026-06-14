import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Caption} from '../../scripts/lib/types';

export const DialogueCaption = ({captions}: {captions: Caption[]}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const caption = captions.find((item) => frame >= Math.floor(item.start * fps) && frame < Math.ceil(item.end * fps));
  if (!caption) return null;

  const startFrame = Math.floor(caption.start * fps);
  const captionFrames = Math.max(1, Math.ceil((caption.end - caption.start) * fps));
  const animationFrames = Math.min(10, Math.max(4, Math.floor(captionFrames * 0.2)));
  const local = frame - startFrame;
  const y = interpolate(local, [0, animationFrames], [30, 0], {extrapolateRight: 'clamp'});

  return (
    <div
      style={{
        position: 'absolute',
        left: '7%',
        right: '7%',
        bottom: '8%',
        transform: `translateY(${y}px)`,
        background: 'rgba(15, 23, 42, 0.78)',
        border: '1px solid rgba(255,255,255,0.18)',
        borderRadius: 8,
        padding: '26px 30px',
        fontSize: 48,
        lineHeight: 1.08,
        fontWeight: 900,
        textAlign: 'center',
        textShadow: '0 2px 10px rgba(0,0,0,0.35)',
      }}
    >
      {caption.text}
    </div>
  );
};
