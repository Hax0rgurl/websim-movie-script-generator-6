// Database and persistence
import { WebsimSocket } from '@websim/websim-socket';

export const PHOTO_STYLES = [
  { value: 'cinematic', label: 'Cinematic' },
  { value: 'vhs-aesthetic', label: 'VHS Aesthetic' },
  { value: 'retro', label: 'Retro' },
  { value: 'animation', label: 'Animation' },
  { value: 'manga', label: 'Manga' },
  { value: 'retro-futuristic', label: 'Retro Futuristic' },
  { value: 'steampunk', label: 'Steampunk' },
  { value: 'bioluminescent', label: 'Bioluminescent' },
  { value: 'noir', label: 'Noir' },
  { value: 'cyberpunk', label: 'Cyberpunk' }
];

export const room = new WebsimSocket({
  schema: {
    project_v2: {
      id: "text",
      movieTitle: "text",
      plot: "text",
      genreIdea: "text",
      eraSetting: "text",
      photoStyle: "text",
      minutesToExtract: "integer",
      zipFileUrl: "text",
      characterProfiles: "jsonb",
      extrasProfiles: "jsonb",
      finalScript: "text",
      minutes: "jsonb",
      created_at: "timestamptz"
    }
  }
});

export async function saveProjectState(currentState) {
  if (!currentState.movieTitle || typeof currentState.movieTitle !== 'string') {
    console.warn('Skipping save: invalid movieTitle');
    return;
  }
  
  const id = currentState.movieTitle.replace(/\s+/g, '_').toLowerCase();
  if (!id) {
    console.warn('Skipping save: empty id after sanitization');
    return;
  }

  try {
    await room.collection('project_v2').upsert({
      id: id,
      ...currentState
    });
  } catch (error) {
    console.error('Failed to save project state:', error);
    // Don't throw - allow app to continue even if save fails
  }
}

export async function loadProjectState(movieTitle) {
  if (!movieTitle) return null;
  const id = movieTitle.replace(/\s+/g, '_').toLowerCase();
  const projects = await room.collection('project_v2').filter({ id }).getList();
  if (projects.length > 0) {
    return projects[0];
  }
  return null;
}

