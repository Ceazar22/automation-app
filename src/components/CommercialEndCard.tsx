import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';

export const CommercialEndCard = ({
  brandName,
  website,
  cta,
  concept,
}: {
  brandName: string;
  website: string;
  cta: string;
  concept: string;
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 18], [0, 1], {extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill
      style={{
        opacity,
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        padding: 80,
        background: 'linear-gradient(160deg, rgba(2,6,23,0.96), rgba(14,165,233,0.92))',
      }}
    >
      <div>
        <div style={{fontSize: 42, fontWeight: 800, opacity: 0.74}}>Ready for the next step?</div>
        <div style={{fontSize: 110, fontWeight: 950, marginTop: 12}}>{brandName}</div>
        <div style={{fontSize: 46, lineHeight: 1.18, margin: '28px auto', maxWidth: 920}}>{concept}</div>
        <div
          style={{
            display: 'inline-block',
            background: '#fff',
            color: '#0f172a',
            borderRadius: 8,
            padding: '24px 34px',
            fontSize: 42,
            fontWeight: 950,
          }}
        >
          {cta || website || 'Start today'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
