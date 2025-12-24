import React, { createElement } from 'react';
import { Img, OffthreadVideo, AbsoluteFill, useCurrentFrame, interpolate, Sequence } from 'remotion';

export const SingleShotComposition = ({ src, motion }) => {
  const frame = useCurrentFrame();
  const m = motion || { from: { scale: 1.0, x: 0.5, y: 0.5 }, to: { scale: 1.15, x: 0.5, y: 0.45 } };
  
  const scale = interpolate(frame, [0, 150], [m.from.scale, m.to.scale], { 
    extrapolateLeft: 'clamp', 
    extrapolateRight: 'clamp' 
  });
  const x = interpolate(frame, [0, 150], [m.from.x, m.to.x], { 
    extrapolateLeft: 'clamp', 
    extrapolateRight: 'clamp' 
  });
  const y = interpolate(frame, [0, 150], [m.from.y, m.to.y], { 
    extrapolateLeft: 'clamp', 
    extrapolateRight: 'clamp' 
  });
  
  const transformX = (x - 0.5) * 100;
  const transformY = (y - 0.5) * 100;
  
  return createElement(AbsoluteFill, { style: { backgroundColor: '#000', overflow: 'hidden' } },
    createElement(AbsoluteFill, { 
      style: { 
        transform: `scale(${scale}) translate(${transformX}%, ${transformY}%)`,
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center' 
      } 
    },
      createElement(Img, {
        src: src,
        style: { width: '100%', height: '100%', objectFit: 'cover' }
      })
    )
  );
};

function isVideoFile(url) {
  if (!url) return false;
  const videoExtensions = ['.mp4', '.webm', '.mov', '.avi', '.mkv'];
  const urlLower = url.toLowerCase();
  return videoExtensions.some(ext => urlLower.includes(ext)) || urlLower.includes('video');
}

export const StoryboardComposition = ({ shots }) => {
  const fps = 30;
  const durationPerShot = fps * 4;
  const transitionDuration = Math.floor(fps * 0.6);
  const frame = useCurrentFrame();

  return createElement(AbsoluteFill, { style: { backgroundColor: '#000' } },
    shots.map((shot, idx) => {
      const shotStart = idx > 0 ? (idx * durationPerShot) - (idx * transitionDuration) : 0;
      const localFrame = frame - shotStart;
      
      const motion = shot.motion || { 
        from: { scale: 1.0, x: 0.5, y: 0.5 }, 
        to: { scale: 1.15, x: 0.5, y: 0.45 } 
      };
      
      const scale = interpolate(
        localFrame,
        [0, durationPerShot],
        [motion.from.scale, motion.to.scale],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      
      const x = interpolate(
        localFrame,
        [0, durationPerShot],
        [motion.from.x, motion.to.x],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      
      const y = interpolate(
        localFrame,
        [0, durationPerShot],
        [motion.from.y, motion.to.y],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      
      // Crossfade opacity
      let opacity = 1;
      if (idx > 0 && localFrame < transitionDuration) {
        opacity = interpolate(localFrame, [0, transitionDuration], [0, 1]);
      }
      if (idx < shots.length - 1 && localFrame > durationPerShot - transitionDuration) {
        opacity = interpolate(localFrame, [durationPerShot - transitionDuration, durationPerShot], [1, 0]);
      }
      
      const transformX = (x - 0.5) * 100;
      const transformY = (y - 0.5) * 100;

      const hasVideo = shot.videoUrl && isVideoFile(shot.videoUrl);

      return createElement(
        Sequence,
        {
          key: idx,
          from: shotStart,
          durationInFrames: durationPerShot + transitionDuration
        },
        createElement(
          AbsoluteFill,
          { style: { opacity, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', backgroundColor: '#000' } },
          hasVideo
            ? createElement(OffthreadVideo, {
                src: shot.videoUrl,
                style: { width: '100%', height: '100%', objectFit: 'cover' }
              })
            : createElement(
                AbsoluteFill,
                {
                  style: {
                    transform: `scale(${scale}) translate(${transformX}%, ${transformY}%)`,
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center'
                  }
                },
                createElement(Img, {
                  src: shot.imageUrl,
                  style: { width: '100%', height: '100%', objectFit: 'cover' }
                })
              )
        )
      );
    })
  );
};

