// Video rendering pipeline with timeline support
import { wsVideoGen } from '../utils.js';

export function createTimeline(minutes, fps = 30) {
  const clips = [];
  let totalFrames = 0;
  
  minutes.forEach((minute, mIdx) => {
    if (!minute?.shots) return;
    
    minute.shots.forEach((shot, sIdx) => {
      if (!shot.imageUrl) return;
      
      const durationFrames = fps * 4; // 4 seconds per shot
      const transitionFrames = Math.floor(fps * 0.6); // 0.6s transitions
      
      clips.push({
        id: `m${mIdx}_s${sIdx}`,
        image: shot.imageUrl,
        videoUrl: shot.videoUrl,
        start: totalFrames,
        duration: durationFrames,
        motion: {
          type: 'kenburns',
          from: { x: 0.5, y: 0.5, scale: 1.0 },
          to: { x: 0.5, y: 0.45, scale: 1.15 },
          easing: 'easeInOut'
        },
        transitionIn: sIdx === 0 && mIdx === 0 
          ? { type: 'fade', duration: transitionFrames }
          : { type: 'crossfade', duration: transitionFrames },
        transitionOut: { type: 'crossfade', duration: transitionFrames },
        metadata: {
          shotNumber: shot.shotNumber,
          camera: shot.camera,
          environment: shot.environment
        }
      });
      
      totalFrames += durationFrames - transitionFrames;
    });
  });
  
  return {
    width: 1920,
    height: 1080,
    fps,
    clips,
    totalFrames: totalFrames + (clips.length > 0 ? clips[clips.length - 1].duration : 0)
  };
}

export async function renderTimelineToVideo(timeline, onProgress) {
  const totalClips = timeline.clips.length;
  const results = [];
  
  for (let i = 0; i < totalClips; i++) {
    const clip = timeline.clips[i];
    const progress = Math.round((i / totalClips) * 100);
    
    if (onProgress) {
      onProgress({
        phase: 'rendering',
        progress,
        message: `Processing shot ${i + 1}/${totalClips}...`
      });
    }
    
    // If video already exists, use it
    if (clip.videoUrl) {
      results.push({ ...clip, renderedUrl: clip.videoUrl });
      continue;
    }
    
    // Generate video from image
    try {
      const videoResult = await wsVideoGen({
        prompt: `${clip.metadata?.camera || 'Cinematic shot'}, ${clip.metadata?.environment || 'scene'}. Smooth ${clip.motion.type} motion.`,
        image_url: clip.image
      });
      
      results.push({ ...clip, renderedUrl: videoResult.url });
    } catch (e) {
      console.warn(`Failed to render clip ${i}:`, e);
      results.push({ ...clip, renderedUrl: clip.image });
    }
  }
  
  if (onProgress) {
    onProgress({
      phase: 'finalizing',
      progress: 95,
      message: 'Finalizing video...'
    });
  }
  
  // In a real implementation, this would stitch clips together
  // For now, return the timeline with rendered URLs
  return {
    ...timeline,
    clips: results,
    renderedUrl: results[0]?.renderedUrl || null
  };
}

export function getTimelineProgress(timeline) {
  const total = timeline.clips.length;
  const rendered = timeline.clips.filter(c => c.renderedUrl || c.videoUrl).length;
  return total > 0 ? Math.round((rendered / total) * 100) : 0;
}

