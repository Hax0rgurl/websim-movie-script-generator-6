// Character generation and avatar management
import { buildCharacterSpec, uuidv4, urlToDataUrl, wsImageGen, wsChat } from '../utils.js';
import { nanoBananaVisualPrompt } from '../prompts.js';

export function extractCharactersFromScript(finalScript) {
  if (!finalScript) return [];
  const characterPattern = /^([A-Z][A-Z\s.-]+)(?=\\s*$|\\s*\(.*\)\s*$)/gm;
  const matches = finalScript.match(characterPattern);
  if (!matches) return [];

  const uniqueCharacters = [...new Set(matches.map(name => name.trim()))];

  return uniqueCharacters.filter(char =>
    char.length > 1 &&
    !['FADE IN', 'FADE OUT', 'CUT TO', 'INTERIOR', 'EXTERIOR', 'INT.', 'EXT.', 'INT', 'EXT', 'CONTINUED', 'V.O.', 'O.S.'].some(keyword => char.startsWith(keyword)) &&
    !/^\\s*$/.test(char)
  );
}

export async function generateCharacterProfiles({
  movieTitle,
  plot,
  genreIdea,
  eraSetting,
  photoStyle,
  characterProfiles,
  extrasProfiles,
  finalScript,
  characterIndexToRegenerate = null
}) {
  let systemPromptContent, userPromptContent;

  if (characterIndexToRegenerate !== null) {
    const characterToRegenerate = characterProfiles[characterIndexToRegenerate];
    if (!characterToRegenerate) {
      throw new Error("Character not found for regeneration.");
    }

    systemPromptContent = `You are a world-class casting director and character designer. Your task is to **refine and enhance the profile for a specific character**, keeping their core identity intact.
The output MUST be a JSON object with a "characters" array containing only this single character.
CRITICAL: Do NOT change the character's name or species/type.

IMPORTANT: Adapt the schema to the character type:
- For HUMAN characters: use physical { age, sex, hair, eyes, nose, mouth, body, bodyType }
- For ANIMAL/NON-HUMAN characters: use physical { species, breed, age, size, coloring, markings, features, build }
- For clothing: use { description } - simple text description or "none"

Return ONLY the JSON with the character's enhanced profile.`;

    userPromptContent = `Movie: ${movieTitle}
Plot: ${plot}
Genre: ${genreIdea}
Era: ${eraSetting}

Refine the character profile for **${characterToRegenerate.name}**. Maintain their name and core role, but enhance the physical and clothing descriptions to be even more specific and detailed for the AI image generator.
The current profile is:
${JSON.stringify(characterToRegenerate, null, 2)}

Make the new profile more detailed and visually descriptive. Do not change the name.`;

  } else {
    const characterNamesFromScript = extractCharactersFromScript(finalScript);
    const characterPromptInfo = characterNamesFromScript.length > 0
      ? `The screenplay has been written. The primary characters detected are: ${characterNamesFromScript.join(', ')}. Base your profiles on these characters.`
      : `Create 3-5 main characters for the movie concept.`;

    const existingCharactersPrompt = characterProfiles.length > 0
      ? `Current characters are already defined: ${JSON.stringify(characterProfiles.map(p => p.name))}. If the script introduces new characters, create profiles for them. If the script contains characters from the existing list, you can either ignore them or refine their profiles based on the script's context. The script is the source of truth for characters.`
      : ``;

    // Detect if story involves animals/creatures
    const storyText = `${movieTitle} ${plot}`.toLowerCase();
    const animalKeywords = ['cat', 'dog', 'animal', 'creature', 'dragon', 'wolf', 'bear', 'lion', 'tiger', 'bird', 'fish', 'horse', 'pet', 'beast', 'monster', 'rabbit', 'fox', 'deer', 'elephant', 'giraffe', 'monkey', 'ape', 'dinosaur', 'lizard', 'snake', 'owl', 'eagle', 'raven', 'crow', 'parrot', 'penguin', 'dolphin', 'whale', 'shark', 'octopus', 'spider', 'insect', 'alien', 'robot', 'android', 'cyborg'];
    const isAnimalStory = animalKeywords.some(keyword => storyText.includes(keyword));

    const characterTypeInstruction = isAnimalStory 
      ? `CRITICAL: This story features NON-HUMAN characters (animals, creatures, etc.). You MUST create character profiles using the ANIMAL/NON-HUMAN schema with species, breed, coloring, markings, features, and build. DO NOT use human physical attributes like sex, hair, eyes for animals.`
      : `Based on the story context, determine if characters should be human or non-human, and use the appropriate schema.`;

    systemPromptContent = `You are a world-class casting director and character designer. Create hyper-detailed character profiles for a ${genreIdea} movie set in ${eraSetting}.
Output MUST be {"characters":[...], "extras":[...]}.

${characterTypeInstruction}

Schema rules:
- For HUMAN characters: physical { age, sex, hair, eyes, nose, mouth, body, bodyType }
- For ANIMAL/NON-HUMAN characters: physical { species, breed, age, size, coloring, markings, features, build }

For "characters": primary cast with:
 - name
 - physical: appropriate fields based on character type (see above). Be precise and immutable. ALL fields must be filled.
 - clothing: { description } - simple text description of any worn items, collars, accessories, or "none" if not applicable
 - personality
 - role
For "extras": create 4-8 consistent, reusable extras with the same schema; add field isExtra: true.
CRITICAL: Use concrete specifics to ensure visual consistency. Fill ALL physical fields completely. Return ONLY JSON.`;

    userPromptContent = `Movie: ${movieTitle}
Plot: ${plot}
Genre: ${genreIdea}
Era: ${eraSetting}
Photo Style: ${photoStyle}
${existingCharactersPrompt}

Create character profiles for this movie concept with hyper-detailed, consistent physical descriptions.`;
  }

  const completion = await wsChat({
    messages: [
      { role: "system", content: systemPromptContent },
      { role: "user", content: userPromptContent }
    ],
    json: true
  });

  const characterData = JSON.parse(completion.content);

  if (!characterData.characters || !Array.isArray(characterData.characters) || characterData.characters.length === 0) {
    throw new Error('No characters array generated or it is empty');
  }

  return characterData;
}

export async function generateCharacterAvatar({
  index,
  character,
  movieTitle,
  genreIdea,
  eraSetting,
  photoStyle
}) {
  const promptPayload = {
    movieTitle,
    genreIdea,
    eraSetting,
    photoStyle,
    shot: {
      camera: "CLOSE-UP portrait",
      environment: "neutral gray studio backdrop",
      action: "head-and-shoulders, neutral expression, facing camera, high-detail, photorealistic"
    },
    characterSheet: [buildCharacterSpec(character)]
  };

  if (character.faceRefUrl) {
    promptPayload.shot.action += ` Must perfectly match the provided reference image for face, hair, and build.`;
  }

  const prompt = await nanoBananaVisualPrompt(promptPayload);

  const imageGenPayload = { prompt, aspect_ratio: "1:1" };
  if (character.faceRefUrl) {
    try {
      const dataUrl = await urlToDataUrl(character.faceRefUrl);
      if (dataUrl) imageGenPayload.image_inputs = [{ url: dataUrl }];
    } catch (e) {
      console.warn("Avatar ref image blocked/failed:", e);
    }
  }

  const res = await wsImageGen(imageGenPayload);
  return res.url;
}

export async function generateExtrasAvatar({
  extra,
  movieTitle,
  genreIdea,
  eraSetting,
  photoStyle
}) {
  const prompt = await nanoBananaVisualPrompt({
    movieTitle,
    genreIdea,
    eraSetting,
    photoStyle,
    shot: { camera: "CLOSE-UP", environment: "neutral gray studio", action: "head-and-shoulders portrait" },
    characterSheet: [buildCharacterSpec(extra)]
  });
  const res = await wsImageGen({ prompt, aspect_ratio: "1:1" });
  return res.url;
}