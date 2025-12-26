// LLM prompt builders
import { wsChat } from './utils.js';

export async function nanoBananaVisualPrompt({ movieTitle, genreIdea, eraSetting, photoStyle, shot, characterSheet, continuityImageUrl, shotObjects }) {
  const characterInstructions = characterSheet && characterSheet.length > 0
    ? `Characters in this shot (match these descriptions exactly): ${characterSheet.join('\n')}`
    : '';

  const completion = await wsChat({
    messages: [
      {
        role: "system",
        content: `You are an expert visual prompt engineer. Create a clear, detailed image generation prompt.

Focus on:
1. Visual style: ${photoStyle}, cinematic lighting
2. Camera: ${shot.camera}
3. Location: ${shot.environment} - be specific about the setting
4. Characters: If character descriptions are provided, match them EXACTLY - their physical features, clothing, everything
5. Action: ${shot.action} - only visual elements, no dialogue
${shotObjects && shotObjects.length > 0 ? `6. Props/Objects: ${shotObjects.join(', ')}` : ''}

Keep the prompt clear and concrete. Output ONLY JSON: {"prompt":"<your_prompt>"}`
      },
      { 
        role: "user", 
        content: `Create a prompt for: ${genreIdea} film set in ${eraSetting}
${characterInstructions}
Scene: ${shot.camera} of ${shot.action} in ${shot.environment}` 
      }
    ],
    json: true
  });
  
  const { prompt } = JSON.parse(completion.content || '{"prompt":""}');
  return prompt;
}

