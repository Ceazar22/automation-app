import {Composition} from 'remotion';
import {PromptCommercial} from './PromptCommercial';
import type {CommercialProps} from '../scripts/lib/types';

const defaultProps: CommercialProps = {
  projectId: 'preview',
  durationSeconds: 45,
  format: '9:16',
  brandName: 'Your Brand',
  website: '',
  colors: ['#0f172a', '#f8fafc', '#38bdf8', '#f59e0b'],
  scenes: [],
  captions: [],
  finalCta: 'Start today',
  concept: 'A polished commercial generated from one prompt.',
  mockMode: true,
};

const sizeForFormat = (format: CommercialProps['format']) => {
  if (format === '16:9') return {width: 1920, height: 1080};
  if (format === '1:1') return {width: 1080, height: 1080};
  return {width: 1080, height: 1920};
};

export const RemotionRoot = () => {
  const size = sizeForFormat(defaultProps.format);
  return (
    <Composition
      id="PromptCommercial"
      component={PromptCommercial}
      durationInFrames={Math.ceil(defaultProps.durationSeconds * 30)}
      fps={30}
      width={size.width}
      height={size.height}
      defaultProps={defaultProps}
      calculateMetadata={({props}) => {
        const nextSize = sizeForFormat(props.format);
        return {
          durationInFrames: Math.ceil((props.renderManifest?.totalDurationSeconds ?? props.durationSeconds) * 30),
          width: nextSize.width,
          height: nextSize.height,
        };
      }}
    />
  );
};
