import {AbsoluteFill, interpolate, OffthreadVideo, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {sanitizeOverlayText} from '../../scripts/lib/commercial-scene';
import type {RenderManifestScene, Scene} from '../../scripts/lib/types';

type SceneVideoInput = Scene | RenderManifestScene;

const isManifestScene = (scene: SceneVideoInput): scene is RenderManifestScene => 'sceneId' in scene;
const sceneType = (scene: SceneVideoInput) => scene.sceneType ?? 'model';
const isBrollLed = (scene: SceneVideoInput) =>
  sceneType(scene) === 'visual' || sceneType(scene) === 'problem' || sceneType(scene) === 'benefit' || sceneType(scene) === 'proof';
const sceneDuration = (scene: SceneVideoInput) =>
  isManifestScene(scene) ? scene.finalDurationSeconds : scene.finalDurationSeconds ?? scene.end - scene.start;
const visibleText = (scene: SceneVideoInput, brandName: string) =>
  sanitizeOverlayText(isManifestScene(scene) ? scene.overlay.text : scene.overlayText || scene.caption || scene.productOverlay || brandName);
const videoUrl = (scene: SceneVideoInput) => (isManifestScene(scene) ? scene.heygen.videoUrl : scene.videoUrl);
const visualWindow = (scene: SceneVideoInput) =>
  isManifestScene(scene)
    ? scene.heygenVisualDurationSeconds
    : Math.min(scene.sceneType === 'cta' ? 3.5 : 4, scene.finalDurationSeconds ?? scene.end - scene.start);
const brollElements = (scene: SceneVideoInput) =>
  isManifestScene(scene) ? scene.broll.elements : ['website mockup', 'product card', 'benefit icons'];

export const MotionBackground = ({accent = '#38bdf8'}: {accent?: string}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const drift = interpolate(frame, [0, fps * 4], [-6, 6], {extrapolateRight: 'extend'});
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at ${28 + drift}% 18%, ${accent}55, transparent 28%), radial-gradient(circle at 72% 66%, rgba(244,114,182,0.36), transparent 30%), linear-gradient(145deg, #020617, #0f172a 58%, #1e293b)`,
      }}
    />
  );
};

export const BrandFrame = ({brandName, website}: {brandName: string; website?: string}) => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>
    <div
      style={{
        position: 'absolute',
        top: 42,
        left: 42,
        padding: '14px 18px',
        borderRadius: 8,
        background: 'rgba(255,255,255,0.9)',
        color: '#0f172a',
        fontSize: 24,
        fontWeight: 900,
      }}
    >
      {brandName}
    </div>
    {website ? (
      <div
        style={{
          position: 'absolute',
          top: 42,
          right: 42,
          padding: '12px 16px',
          borderRadius: 8,
          background: 'rgba(15,23,42,0.72)',
          border: '1px solid rgba(255,255,255,0.18)',
          fontSize: 20,
          fontWeight: 800,
        }}
      >
        {website.replace(/^https?:\/\//, '')}
      </div>
    ) : null}
  </AbsoluteFill>
);

export const OverlayCaption = ({text}: {text: string}) => {
  const frame = useCurrentFrame();
  const y = interpolate(frame, [0, 12], [28, 0], {extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        position: 'absolute',
        left: '8%',
        right: '8%',
        bottom: '8%',
        transform: `translateY(${y}px)`,
        padding: '24px 28px',
        borderRadius: 8,
        background: 'rgba(2,6,23,0.82)',
        border: '1px solid rgba(255,255,255,0.18)',
        boxShadow: '0 24px 80px rgba(0,0,0,0.35)',
        fontSize: 48,
        lineHeight: 1.04,
        fontWeight: 950,
        textAlign: 'center',
      }}
    >
      {text}
    </div>
  );
};

export const WebsiteMockupScene = ({scene, brandName, website}: {scene: SceneVideoInput; brandName: string; website?: string}) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, 120], [0.96, 1.04], {extrapolateRight: 'extend'});
  const text = visibleText(scene, brandName);
  return (
    <AbsoluteFill style={{padding: 78}}>
      <MotionBackground />
      <div style={{position: 'relative', height: '100%', display: 'grid', alignContent: 'center', gap: 32}}>
        <div style={{fontSize: 28, fontWeight: 900, letterSpacing: 4, textTransform: 'uppercase', opacity: 0.72}}>
          {sceneType(scene) === 'problem' ? 'Problem' : 'Live Offer Preview'}
        </div>
        <div
          style={{
            transform: `scale(${zoom})`,
            borderRadius: 8,
            overflow: 'hidden',
            background: '#f8fafc',
            color: '#0f172a',
            minHeight: 820,
            boxShadow: '0 40px 130px rgba(0,0,0,0.34)',
          }}
        >
          <div style={{height: 58, background: '#e2e8f0', display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px'}}>
            <span style={{width: 16, height: 16, borderRadius: 999, background: '#ef4444'}} />
            <span style={{width: 16, height: 16, borderRadius: 999, background: '#f59e0b'}} />
            <span style={{width: 16, height: 16, borderRadius: 999, background: '#22c55e'}} />
            <span style={{marginLeft: 18, fontSize: 20, fontWeight: 800, opacity: 0.64}}>{website || `${brandName}.com`}</span>
          </div>
          <div style={{padding: 48, display: 'grid', gap: 34}}>
            <div style={{fontSize: 68, lineHeight: 0.96, fontWeight: 950}}>{text}</div>
            <div style={{height: 250, borderRadius: 8, background: 'linear-gradient(135deg, #dbeafe, #fce7f3)'}} />
            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22}}>
              {brollElements(scene).slice(0, 4).map((item) => (
                <div key={item} style={{borderRadius: 8, background: '#fff', padding: 24, fontSize: 24, fontWeight: 850, boxShadow: '0 14px 40px rgba(15,23,42,0.12)'}}>
                  {sanitizeOverlayText(item)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ProductFeatureScene = ({scene, brandName}: {scene: SceneVideoInput; brandName: string}) => {
  const frame = useCurrentFrame();
  const slide = interpolate(frame, [0, 90], [34, -10], {extrapolateRight: 'extend'});
  return (
    <AbsoluteFill style={{padding: 74}}>
      <MotionBackground accent="#f59e0b" />
      <div style={{position: 'relative', height: '100%', display: 'grid', alignContent: 'center', gap: 26}}>
        <div style={{fontSize: 82, lineHeight: 0.96, fontWeight: 950, maxWidth: 820}}>{visibleText(scene, brandName)}</div>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, transform: `translateX(${slide}px)`}}>
          {brollElements(scene).slice(0, 4).map((item, index) => (
            <div
              key={`${item}-${index}`}
              style={{
                minHeight: 230,
                borderRadius: 8,
                padding: 28,
                background: index % 2 ? 'rgba(255,255,255,0.14)' : '#fff',
                color: index % 2 ? '#fff' : '#0f172a',
                border: '1px solid rgba(255,255,255,0.18)',
                display: 'grid',
                alignContent: 'end',
                fontSize: 30,
                fontWeight: 900,
              }}
            >
              {sanitizeOverlayText(item)}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const TestimonialProofScene = ({scene, brandName}: {scene: SceneVideoInput; brandName: string}) => (
  <AbsoluteFill style={{padding: 72}}>
    <MotionBackground accent="#22c55e" />
    <div style={{position: 'relative', height: '100%', display: 'grid', alignContent: 'center', gap: 34}}>
      <div style={{fontSize: 30, fontWeight: 900, letterSpacing: 4, textTransform: 'uppercase', opacity: 0.74}}>
        {sceneType(scene) === 'benefit' ? 'Benefits' : 'Proof + Results'}
      </div>
      <div style={{borderRadius: 8, padding: 42, background: '#fff', color: '#0f172a', boxShadow: '0 40px 130px rgba(0,0,0,0.32)'}}>
        <div style={{fontSize: 70, lineHeight: 1.02, fontWeight: 950}}>{visibleText(scene, brandName)}</div>
        <div style={{marginTop: 32, display: 'grid', gap: 18}}>
          {['Fast ordering', 'Clean production', 'Ready to launch'].map((item) => (
            <div key={item} style={{borderRadius: 8, padding: '22px 24px', background: '#f1f5f9', fontSize: 28, fontWeight: 850}}>
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  </AbsoluteFill>
);

export const CTAEndCard = ({brandName, website, text}: {brandName: string; website?: string; text: string}) => (
  <AbsoluteFill style={{padding: 72, display: 'grid', placeItems: 'center', textAlign: 'center'}}>
    <MotionBackground accent="#2563eb" />
    <div style={{position: 'relative', display: 'grid', gap: 28, justifyItems: 'center'}}>
      <div style={{fontSize: 30, fontWeight: 900, letterSpacing: 4, textTransform: 'uppercase', opacity: 0.78}}>{brandName}</div>
      <div style={{fontSize: 88, lineHeight: 0.94, fontWeight: 950, maxWidth: 860}}>{text}</div>
      <div style={{marginTop: 10, borderRadius: 8, padding: '24px 34px', background: '#fff', color: '#0f172a', fontSize: 30, fontWeight: 950}}>
        {website ? website.replace(/^https?:\/\//, '') : 'Start Today'}
      </div>
    </div>
  </AbsoluteFill>
);

export const BrollScene = ({scene, brandName, website}: {scene: SceneVideoInput; brandName: string; website?: string}) => {
  if (sceneType(scene) === 'proof' || sceneType(scene) === 'benefit') return <TestimonialProofScene scene={scene} brandName={brandName} />;
  if (isManifestScene(scene) && scene.broll.type === 'website') return <WebsiteMockupScene scene={scene} brandName={brandName} website={website} />;
  return <ProductFeatureScene scene={scene} brandName={brandName} />;
};

export const ModelClipScene = ({scene, brandName, website}: {scene: SceneVideoInput; brandName: string; website?: string}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const entrance = spring({frame, fps, config: {damping: 18, stiffness: 90}});
  const seconds = frame / fps;
  const clipWindow = visualWindow(scene);
  const showModel = Boolean(videoUrl(scene)) && seconds <= clipWindow;
  const zoom = interpolate(frame, [0, Math.max(1, clipWindow * fps)], [1.18, 1.28], {extrapolateRight: 'clamp'});
  const x = interpolate(frame, [0, Math.max(1, clipWindow * fps)], [-1.5, 1.5], {extrapolateRight: 'clamp'});
  const text = visibleText(scene, brandName);

  if (!showModel) {
    return sceneType(scene) === 'cta' ? (
      <CTAEndCard brandName={brandName} website={website} text={text} />
    ) : (
      <WebsiteMockupScene scene={scene} brandName={brandName} website={website} />
    );
  }

  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <MotionBackground />
      <div
        style={{
          position: 'absolute',
          inset: 32,
          borderRadius: 8,
          overflow: 'hidden',
          boxShadow: '0 42px 140px rgba(0,0,0,0.42)',
          transform: `scale(${interpolate(entrance, [0, 1], [0.98, 1])})`,
        }}
      >
        <OffthreadVideo
          src={videoUrl(scene) || ''}
          volume={0}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translateX(${x}%) scale(${zoom})`,
            filter: 'contrast(1.04) saturate(1.05)',
          }}
        />
      </div>
      <BrandFrame brandName={brandName} website={website} />
      <OverlayCaption text={text} />
    </AbsoluteFill>
  );
};

export const SceneVideo = ({scene, brandName, website}: {scene: SceneVideoInput; brandName: string; website?: string}) => {
  if (isBrollLed(scene)) {
    return <BrollScene scene={scene} brandName={brandName} website={website} />;
  }

  return <ModelClipScene scene={scene} brandName={brandName} website={website} />;
};
