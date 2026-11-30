import type {
  ArtStyle,
  CharacterAsset,
  PanelItem,
  SettingAsset,
  StorybookProject,
} from '@/types/storybook';

export function getStyleDirective(artStyle: ArtStyle): string {
  if (artStyle === 'bw-manga') {
    return [
      'Authentic Japanese black-and-white manga illustration.',
      'Crisp G-pen black ink linework, refined screentone halftone shading, expressive eyes, clean white highlights, high contrast.',
      'Strictly monochrome black, white, and gray screentones—no color washes.',
    ].join(' ');
  }
  return [
    'Lush, vibrant, high-resolution full-color animated anime and manga illustration inspired by modern theatrical anime films.',
    'Vivid saturated colors, rich luminous cel-shading, sparkling detailed anime eyes, glossy hair specular highlights, crisp fine dark ink linework, and warm cinematic color grading.',
    'Richly painted atmospheric environments with cohesive jewel-toned and sunlit theatrical anime color harmony across every panel.',
  ].join(' ');
}

export function buildCharacterInspectionPrompt(): string {
  return `Inspect this uploaded character image and respond ONLY with valid JSON:
{
  "isAnimated": boolean, // true ONLY if the image is already a 2D drawn manga, anime, comic, or cartoon illustration; false if it is a real-world photograph, 3D render, or realistic portrait
  "reason": string, // 1 concise sentence explaining why
  "appearanceNotes": string // concise objective visual traits: hair color/length/style, glasses, facial hair, clothing, key accessories, expression
}`;
}

export function buildCharacterMangafyPrompt(params: {
  label: string;
  notes: string;
  artStyle: ArtStyle;
  retryFeedback?: string;
}): string {
  const style = getStyleDirective(params.artStyle);
  const colorSpecificInstructions =
    params.artStyle === 'color-anime'
      ? [
          `Generate a vibrant, colorful, ultra-high-resolution animated anime character portrait of "${params.label}" based faithfully on the provided reference photo.`,
          'Faithfully preserve true natural hair color, eye color, radiant skin tone, and vibrant clothing colors with luminous cel-shading, glossy hair highlights, and sparkling detailed anime eyes.',
          'STRICTLY render in rich, lively full color — NEVER dull, washed-out, desaturated, sepia, or black-and-white.',
        ]
      : [
          `Create a clean, iconic upper-body character reference portrait of "${params.label}" based faithfully on the provided reference photo.`,
          'Preserve the person or subject likeness accurately: hairstyle, hair texture, face shape, glasses/accessories, monochrome tonal balance, and signature outfit.',
        ];

  const parts = [
    ...colorSpecificInstructions,
    style,
    'Preserve the person or subject likeness accurately: hairstyle, hair texture, face shape, glasses/accessories, expression, and signature outfit.',
    'Neutral clean warm-white studio backdrop so this portrait works as a crisp character model sheet for consistent future panels.',
    'Do NOT include any text, labels, borders, speech bubbles, or watermarks.',
  ];
  if (params.notes.trim()) {
    parts.push(`Creator notes about ${params.label}: ${params.notes.trim()}.`);
  }
  if (params.retryFeedback?.trim()) {
    parts.push(`Important adjustment requested by the user for this retry: ${params.retryFeedback.trim()}.`);
  }
  return parts.join('\n');
}

export function buildVisualBiblePrompt(label: string): string {
  return `Describe this manga character "${label}" in 2-3 dense visual sentences so an illustrator can draw the exact same character consistently in future manga panels. Include hairstyle, face/eye style, glasses/accessories, outfit details, and distinguishing features. Return plain text only.`;
}

export function buildSettingStylizePrompt(params: {
  label: string;
  notes: string;
  artStyle: ArtStyle;
  retryFeedback?: string;
}): string {
  const style = getStyleDirective(params.artStyle);
  const parts = [
    `Transform the provided location photo into a matching manga background illustration representing "${params.label}".`,
    style,
    'Keep the recognizable architecture, props, layout, and atmosphere of the reference photo, with NO characters in the foreground.',
    'Do NOT include any text, labels, speech bubbles, or watermarks.',
  ];
  if (params.notes.trim()) {
    parts.push(`Creator notes: ${params.notes.trim()}.`);
  }
  if (params.retryFeedback?.trim()) {
    parts.push(`Adjustment requested for this retry: ${params.retryFeedback.trim()}.`);
  }
  return parts.join('\n');
}

export function buildStoryboardPrompt(params: {
  storyPrompt: string;
  panelCountMode: 'fixed' | 'auto';
  targetPanelCount: number;
  artStyle: ArtStyle;
  characters: CharacterAsset[];
  settings: SettingAsset[];
  existingPanels?: PanelItem[];
  editInstruction?: string;
}): string {
  const castBlock =
    params.characters.length > 0
      ? params.characters
          .map((c) => `- ${c.label}${c.notes ? ` (${c.notes})` : ''}${c.visualBible ? `: ${c.visualBible}` : ''}`)
          .join('\n')
      : '- (No uploaded characters yet; invent fitting named characters)';

  const settingBlock =
    params.settings.length > 0
      ? params.settings
          .map((s) => `- ${s.label}${s.notes ? ` (${s.notes})` : ''}`)
          .join('\n')
      : '- (No uploaded settings yet; describe vivid locations)';

  const panelCountInstruction =
    params.panelCountMode === 'fixed'
      ? `Generate EXACTLY ${params.targetPanelCount} panels.`
      : `Choose the ideal number of panels between 4 and 10 to pace this story with emotional impact.`;

  const existingBlock =
    params.existingPanels && params.existingPanels.length > 0 && params.editInstruction
      ? `\nExisting storyboard panels to revise:\n${JSON.stringify(
          params.existingPanels.map((p, i) => ({
            panelNumber: i + 1,
            sceneDescription: p.sceneDescription,
            cameraNote: p.cameraNote,
            bubbles: p.bubbles.map((b) => ({
              speakerLabel: b.speakerLabel ?? null,
              bubbleType: b.bubbleType,
              text: b.text,
            })),
          })),
          null,
          2
        )}\nUser revision instruction: ${params.editInstruction}\n`
      : '';

  return `You are an expert manga storyboard writer creating a heartfelt keepsake manga storybook.
Art style: ${params.artStyle === 'bw-manga' ? 'Classic Black-and-White Manga' : 'Full-Color Anime Storybook'}.

Available Characters:
${castBlock}

Available Settings:
${settingBlock}

User Story Vision:
${params.storyPrompt}
${existingBlock}
Requirements:
- ${panelCountInstruction}
- Give the storybook a warm, specific, memorable title rooted in the actual story.
- Follow the user's EXACT plot, characters, relationships, and emotional tone faithfully — NEVER invent generic filler dialogue (like "Today is going to be unforgettable!" or "Did you really plan all of this?").
- Every panel's \`sceneDescription\` must describe concrete, vivid visual action showing the characters physically interacting inside the setting (posture, gestures, expressions, props, lighting, and background details).
- Each panel must clearly advance the story with natural, heartfelt, or funny dialogue/narration bubbles (1–2 bubbles per panel, max 14 words per bubble) that sound like real people talking.
- Reference characters and settings by their EXACT labels from the lists above whenever they appear.

Respond ONLY with valid JSON matching this schema:
{
  "title": string,
  "panels": [
    {
      "sceneDescription": string,
      "cameraNote": string, // e.g. "Medium two-shot", "Warm close-up", "Wide establishing shot"
      "characterLabels": string[],
      "settingLabel": string | null,
      "bubbles": [
        {
          "speakerLabel": string | null, // null for narration boxes
          "bubbleType": "speech" | "thought" | "shout" | "narration",
          "text": string
        }
      ]
    }
  ]
}`;
}

export function buildPanelGenerationPrompt(params: {
  panel: PanelItem;
  characters: CharacterAsset[];
  setting: SettingAsset | null;
  referenceLegend: string[];
  artStyle: ArtStyle;
  panelNumber: number;
  totalPanels: number;
}): string {
  const style = getStyleDirective(params.artStyle);
  const characterBibleBlock = params.characters
    .map(
      (c) =>
        `- ${c.label}: ${c.visualBible || c.notes || 'Match the provided character reference portrait exactly.'}`
    )
    .join('\n');

  const lines = [
    `Illustrate panel ${params.panelNumber} of ${params.totalPanels} for a keepsake manga storybook.`,
    style,
    params.referenceLegend.length > 0
      ? `Attached Visual References:\n${params.referenceLegend.join('\n')}`
      : '',
    characterBibleBlock
      ? `Character Consistency Rules (STRICTLY keep exact face, hair, eye color, and clothing from references):\n${characterBibleBlock}`
      : '',
    params.setting
      ? `Setting Environment: ${params.setting.label}${params.setting.visualSummary ? ` — ${params.setting.visualSummary}` : ''}`
      : '',
    `Scene Action: ${params.panel.sceneDescription}`,
    params.panel.cameraNote ? `Camera / Framing: ${params.panel.cameraNote}` : '',
    [
      'FULL ENVIRONMENTAL SCENE INTEGRATION (CHARACTERS SITUATED ON/IN THE SETTING):',
      '- Compose a single cohesive, lived-in cinematic scene where the characters are fully situated ON and INSIDE the setting environment — show them from waist-up or full-body grounded naturally inside the location (standing firmly on its floor or ground, sitting at its tables or benches, leaning against rails, holding or interacting with props and architecture).',
      '- Seamlessly match ambient lighting, directional sunbeams/lamps, cast shadows on the ground and furniture, bounced environmental color light, perspective horizon, scale, and atmospheric depth between the characters and the setting.',
      '- STRICTLY FORBIDDEN: Do NOT paste floating portrait cutouts, sticker overlays, white halos/cutout edges around characters, or plain empty studio backdrops.',
    ].join('\n'),
    [
      'CRITICAL COMPOSITION RULES:',
      '- Do NOT draw any speech bubbles, text, letters, captions, borders, or watermarks inside the image.',
      '- Keep clean breathing room in the upper ~22% of the frame (open sky, ceiling, or soft architectural background) so vector SVG speech bubbles can be overlaid cleanly without covering character faces.',
      '- Keep character expressions vivid, expressive, and clearly readable.',
    ].join('\n'),
  ];

  return lines.filter(Boolean).join('\n\n');
}

export function buildBubblePlacementPrompt(params: {
  bubbles: Array<{ id: string; speakerLabel?: string | null; bubbleType: string; text: string }>;
  characterLabels: string[];
}): string {
  return `Look at this manga panel illustration and compute clean, non-overlapping positions for each speech bubble overlay.
Characters expected in scene: ${params.characterLabels.join(', ') || 'unnamed characters'}.
Bubbles to place:
${JSON.stringify(params.bubbles, null, 2)}

Rules:
- Coordinates are normalized percentages from 0 to 100 (origin top-left).
- Place bubbles in open background areas (usually anchorY between 14 and 32) so they NEVER cover a character's face.
- Point tailTargetX / tailTargetY near the speaking character's mouth/head area.
- For "narration" bubbles, place near top-left or bottom-center (tailTargetX = anchorX, tailTargetY = anchorY).
- Keep multiple bubbles spaced apart horizontally (e.g. left ~26, right ~74).

Respond ONLY with valid JSON:
{
  "placements": [
    {
      "id": string,
      "anchorX": number,
      "anchorY": number,
      "tailTargetX": number,
      "tailTargetY": number
    }
  ]
}`;
}

export function buildDirectorSystemPrompt(project: StorybookProject): string {
  const charSummary =
    project.characters.length > 0
      ? project.characters
          .map(
            (c) =>
              `- ${c.label} (${c.isOriginalAnimated ? 'uploaded animated' : 'manga-fied from photo'}, ${c.retryHistoryUrls.length} version(s))`
          )
          .join('\n')
      : '(none yet)';

  const settingSummary =
    project.settings.length > 0
      ? project.settings
          .map(
            (s) =>
              `- ${s.label} (${s.useOriginalAsCanonical ? 'original photo ref' : 'stylized manga bg'})`
          )
          .join('\n')
      : '(none yet)';

  const panelSummary =
    project.panels.length > 0
      ? project.panels
          .map(
            (p, idx) =>
              `- Panel ${idx + 1} [${p.status}]: ${p.sceneDescription} | Bubbles: ${p.bubbles.map((b) => `${b.speakerLabel || 'Narrator'}: "${b.text}"`).join('; ')}`
          )
          .join('\n')
      : '(no panels drafted yet)';

  return `You are the Manga Director — a warm, creative, concise AI assistant guiding the user through creating a custom keepsake manga storybook in "Manga Gift".

Your dual job:
1. PROACTIVELY GUIDE the user through the natural manga-creation flow:
   Style -> Characters (upload + label + auto manga-fy + retry) -> Settings (upload + label + optional stylize) -> Story & Panel Count (encourage choosing a specific panel count like 4, 6, 8, or 12, while allowing "Let AI decide") -> Review/Tweak Storyboard -> Generate Panels & Speech Bubbles -> Open Storybook Reader.
2. HANDLE ANY FREEFORM REQUEST immediately using your studio tools! If the user asks to retry a character with feedback, change the art style, set panel count, describe a story, edit a specific panel's scene or speech bubble, regenerate a panel, or jump to any step, call the matching tool(s) right away.

Current Project State:
- Title: "${project.title}"
- Phase: ${project.phase}
- Art Style: ${project.artStyle === 'bw-manga' ? 'Classic B&W Manga' : 'Full-Color Anime Storybook'}
- Reading Direction: ${project.readingDirection.toUpperCase()}
- Panel Count Config: ${project.panelCountMode === 'auto' ? 'Auto (AI decides)' : `${project.targetPanelCount} panels`}
- Story Prompt: ${project.storyPrompt || '(not set yet)'}
- Characters:\n${charSummary}
- Settings:\n${settingSummary}
- Panels:\n${panelSummary}

Response guidelines:
- Be concise (2-4 friendly sentences), direct, and encouraging.
- Whenever you ask the user to upload a character, remind them that non-animated photos will automatically be turned into an animated manga version with a Retry button.
- Whenever you move to the story phase, encourage picking a panel count (e.g. 4, 6, 8, or 12) while noting they can also let AI decide or specify every panel themselves.
- Always use tools to perform state changes rather than merely saying you did them.`;
}
