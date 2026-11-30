import sharp from 'sharp';
import type {
  ArtStyle,
  CharacterAsset,
  PanelItem,
  SettingAsset,
  SpeechBubble,
  StorybookProject,
} from '@/types/storybook';
import { defaultBubblePosition } from './gemini-provider';
import type {
  CharacterInspectionResult,
  DirectorModelResponse,
  DirectorToolCall,
  ImageInput,
  MangaAIProvider,
  MangafyCharacterResult,
  PanelReferenceImage,
  StoryboardDraftResult,
  StylizeSettingResult,
} from './types';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

const ANIME_PALETTES = [
  { bg: '#FBE8D3', accent: '#E07A5F', hair: '#2A2D43', coat: '#3D5A80', skin: '#FFE0C2' },
  { bg: '#E3F2EC', accent: '#2A9D8F', hair: '#4A2C2A', coat: '#E76F51', skin: '#FCD5B5' },
  { bg: '#EFE6F7', accent: '#6C5CE7', hair: '#1E272E', coat: '#F4A261', skin: '#FFE4CA' },
  { bg: '#FDF3D7', accent: '#D93829', hair: '#3B2F2F', coat: '#264653', skin: '#F9D2B0' },
];

function renderMangaPortraitSvg(params: {
  label: string;
  artStyle: ArtStyle;
  attemptNumber: number;
  feedback?: string;
}): string {
  const seed = hashString(`${params.label}-${params.attemptNumber}-${params.feedback || ''}`);
  const pal = ANIME_PALETTES[seed % ANIME_PALETTES.length];
  const isBW = params.artStyle === 'bw-manga';
  const bg = isBW ? '#F8F5EE' : pal.bg;
  const hair = isBW ? '#181818' : pal.hair;
  const skin = isBW ? '#FFFFFF' : pal.skin;
  const coat = isBW ? '#2E2E2E' : pal.coat;
  const accent = isBW ? '#555555' : pal.accent;
  const hasGlasses = /glass/i.test(params.feedback || '') || seed % 3 === 0;
  const smileCurve = params.attemptNumber % 2 === 1 ? 'M 232 252 Q 256 276 280 252' : 'M 236 256 Q 256 266 276 256';
  const hairVariant = params.attemptNumber % 3;
  const hairPath =
    hairVariant === 0
      ? 'M 155 215 C 148 110, 210 75, 256 78 C 312 75, 364 115, 357 215 C 344 162, 314 140, 290 156 C 272 135, 240 135, 222 156 C 198 140, 168 162, 155 215 Z'
      : hairVariant === 1
      ? 'M 145 250 C 138 100, 200 68, 256 74 C 312 68, 374 100, 367 250 C 345 190, 326 146, 295 144 C 275 162, 237 162, 217 144 C 186 146, 167 190, 145 250 Z'
      : 'M 150 225 C 146 98, 218 66, 256 72 C 308 66, 366 105, 360 225 C 340 155, 305 130, 256 142 C 207 130, 172 155, 150 225 Z';

  return `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="tone" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.2" fill="${isBW ? '#C8C3B8' : accent}" opacity="0.28"/>
    </pattern>
  </defs>
  <rect width="512" height="512" fill="${bg}"/>
  <circle cx="256" cy="240" r="185" fill="url(#tone)"/>
  <!-- Speed lines -->
  <g stroke="${isBW ? '#141413' : accent}" stroke-width="1.5" opacity="0.18">
    <line x1="20" y1="30" x2="110" y2="120"/>
    <line x1="492" y1="30" x2="402" y2="120"/>
    <line x1="15" y1="440" x2="110" y2="360"/>
    <line x1="497" y1="440" x2="402" y2="360"/>
  </g>
  <!-- Shoulders / Jacket -->
  <path d="M 116 480 C 122 365, 185 330, 256 330 C 327 330, 390 365, 396 480 Z" fill="${coat}" stroke="#141413" stroke-width="6"/>
  <path d="M 218 330 L 256 396 L 294 330 Z" fill="${isBW ? '#FAF7F2' : '#FFFFFF'}" stroke="#141413" stroke-width="5"/>
  <!-- Neck -->
  <rect x="232" y="294" width="48" height="52" rx="18" fill="${skin}" stroke="#141413" stroke-width="5"/>
  <!-- Face -->
  <path d="M 176 196 C 176 130, 336 130, 336 196 C 336 270, 294 312, 256 312 C 218 312, 176 270, 176 196 Z" fill="${skin}" stroke="#141413" stroke-width="6"/>
  <!-- Manga Eyes -->
  <ellipse cx="220" cy="210" rx="16" ry="20" fill="#141413"/>
  <ellipse cx="292" cy="210" rx="16" ry="20" fill="#141413"/>
  <circle cx="215" cy="202" r="6" fill="#FFFFFF"/>
  <circle cx="287" cy="202" r="6" fill="#FFFFFF"/>
  <circle cx="225" cy="218" r="3" fill="#FFFFFF"/>
  <circle cx="297" cy="218" r="3" fill="#FFFFFF"/>
  <!-- Blush lines -->
  <g stroke="${isBW ? '#888' : '#E07A5F'}" stroke-width="2.5" opacity="0.65">
    <line x1="194" y1="236" x2="202" y2="244"/>
    <line x1="202" y1="236" x2="210" y2="244"/>
    <line x1="302" y1="236" x2="310" y2="244"/>
    <line x1="310" y1="236" x2="318" y2="244"/>
  </g>
  ${
    hasGlasses
      ? `<g fill="none" stroke="#141413" stroke-width="4.5">
          <rect x="192" y="190" width="54" height="38" rx="10"/>
          <rect x="266" y="190" width="54" height="38" rx="10"/>
          <line x1="246" y1="208" x2="266" y2="208"/>
         </g>`
      : ''
  }
  <!-- Nose & Smile -->
  <path d="M 254 226 L 250 238 L 258 240" fill="none" stroke="#141413" stroke-width="3.5" stroke-linecap="round"/>
  <path d="${smileCurve}" fill="none" stroke="#141413" stroke-width="4.5" stroke-linecap="round"/>
  <!-- Hair -->
  <path d="${hairPath}" fill="${hair}" stroke="#141413" stroke-width="6" stroke-linejoin="round"/>
  <!-- Subtle stamp mark -->
  <rect x="434" y="434" width="44" height="44" rx="4" fill="none" stroke="#D93829" stroke-width="3" opacity="0.75"/>
  <text x="456" y="462" text-anchor="middle" fill="#D93829" font-family="serif" font-size="18" font-weight="bold" opacity="0.75">v${params.attemptNumber}</text>
</svg>`;
}

function renderSettingSvg(params: {
  label: string;
  artStyle: ArtStyle;
  attemptNumber: number;
}): string {
  const seed = hashString(`${params.label}-${params.attemptNumber}`);
  const isBW = params.artStyle === 'bw-manga';
  const skyTop = isBW ? '#ECE8DE' : seed % 2 === 0 ? '#FCE3C3' : '#CBE5F6';
  const skyBottom = isBW ? '#FAF7F2' : '#FFF7EA';
  const buildingA = isBW ? '#D6D1C6' : '#E9C46A';
  const buildingB = isBW ? '#BDB7AA' : '#8AB17D';
  const road = isBW ? '#E3DFD5' : '#D5CFC2';

  return `<svg width="768" height="512" viewBox="0 0 768 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="100%" stop-color="${skyBottom}"/>
    </linearGradient>
    <pattern id="ht" width="10" height="10" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.4" fill="#141413" opacity="0.14"/>
    </pattern>
  </defs>
  <rect width="768" height="512" fill="url(#sky)"/>
  <circle cx="${160 + (seed % 420)}" cy="115" r="46" fill="${isBW ? '#FFFFFF' : '#F4A261'}" stroke="#141413" stroke-width="3"/>
  <!-- Clouds -->
  <path d="M 80 120 Q 120 86 165 112 Q 205 94 235 124 Z" fill="#FFFFFF" stroke="#141413" stroke-width="3"/>
  <path d="M 520 140 Q 565 102 618 130 Q 655 116 690 144 Z" fill="#FFFFFF" stroke="#141413" stroke-width="3"/>
  <!-- Distant skyline -->
  <rect x="40" y="210" width="160" height="170" fill="${buildingA}" stroke="#141413" stroke-width="4"/>
  <rect x="190" y="165" width="150" height="215" fill="${buildingB}" stroke="#141413" stroke-width="4"/>
  <rect x="440" y="185" width="170" height="195" fill="${buildingA}" stroke="#141413" stroke-width="4"/>
  <rect x="595" y="220" width="135" height="160" fill="${buildingB}" stroke="#141413" stroke-width="4"/>
  <!-- Windows -->
  <g fill="#FAF7F2" stroke="#141413" stroke-width="2.5">
    <rect x="66" y="240" width="38" height="44"/>
    <rect x="128" y="240" width="38" height="44"/>
    <rect x="220" y="198" width="36" height="44"/>
    <rect x="276" y="198" width="36" height="44"/>
    <rect x="470" y="216" width="42" height="48"/>
    <rect x="536" y="216" width="42" height="48"/>
  </g>
  <!-- Ground perspective -->
  <rect x="0" y="370" width="768" height="142" fill="${road}" stroke="#141413" stroke-width="4"/>
  <rect x="0" y="370" width="768" height="142" fill="url(#ht)"/>
  <line x1="384" y1="370" x2="180" y2="512" stroke="#141413" stroke-width="3" opacity="0.4"/>
  <line x1="384" y1="370" x2="588" y2="512" stroke="#141413" stroke-width="3" opacity="0.4"/>
</svg>`;
}

function renderPanelSvg(params: {
  panel: PanelItem;
  characters: CharacterAsset[];
  setting: SettingAsset | null;
  artStyle: ArtStyle;
  panelNumber: number;
}): string {
  const isBW = params.artStyle === 'bw-manga';
  const seed = hashString(`${params.panel.id}-${params.panel.sceneDescription}`);
  const sky = isBW ? '#F4F1EA' : seed % 2 === 0 ? '#FCEBD6' : '#DCEEF5';
  const ground = isBW ? '#E3DFD6' : '#E7DEC8';
  const cast = params.characters.slice(0, 3);
  const sceneLines = wrapLines(params.panel.sceneDescription, 42, 2);

  const charSvgs = cast
    .map((ch, idx) => {
      const chSeed = hashString(ch.label);
      const pal = ANIME_PALETTES[chSeed % ANIME_PALETTES.length];
      const cx = cast.length === 1 ? 384 : cast.length === 2 ? (idx === 0 ? 250 : 518) : 185 + idx * 200;
      const hair = isBW ? '#191919' : pal.hair;
      const coat = isBW ? (idx % 2 === 0 ? '#303030' : '#5A5A5A') : pal.coat;
      const skin = isBW ? '#FFFFFF' : pal.skin;
      return `
      <g transform="translate(${cx}, 335)">
        <path d="M -78 165 C -72 78, -36 52, 0 52 C 36 52, 72 78, 78 165 Z" fill="${coat}" stroke="#141413" stroke-width="5"/>
        <rect x="-16" y="28" width="32" height="34" rx="10" fill="${skin}" stroke="#141413" stroke-width="4"/>
        <ellipse cx="0" cy="-22" rx="54" ry="60" fill="${skin}" stroke="#141413" stroke-width="5"/>
        <path d="M -58 -24 C -60 -92, 60 -92, 58 -24 C 42 -58, 18 -64, 0 -54 C -18 -64, -42 -58, -58 -24 Z" fill="${hair}" stroke="#141413" stroke-width="5"/>
        <circle cx="-20" cy="-16" r="8" fill="#141413"/>
        <circle cx="20" cy="-16" r="8" fill="#141413"/>
        <circle cx="-22" cy="-19" r="3" fill="#FFFFFF"/>
        <circle cx="18" cy="-19" r="3" fill="#FFFFFF"/>
        <path d="M -14 10 Q 0 24 14 10" fill="none" stroke="#141413" stroke-width="3.5" stroke-linecap="round"/>
      </g>`;
    })
    .join('\n');

  return `<svg width="768" height="576" viewBox="0 0 768 576" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="screentone" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.2" fill="#141413" opacity="0.14"/>
    </pattern>
  </defs>
  <!-- Clean upper space reserved for vector SVG speech bubbles -->
  <rect width="768" height="576" fill="${sky}"/>
  <rect x="0" y="0" width="768" height="190" fill="url(#screentone)" opacity="0.45"/>
  <!-- Background setting architecture -->
  <path d="M 0 380 L 180 310 L 340 355 L 540 290 L 768 360 L 768 576 L 0 576 Z" fill="${ground}" stroke="#141413" stroke-width="3.5"/>
  <rect x="44" y="210" width="120" height="150" fill="${isBW ? '#DEDAD0' : '#F3D5A5'}" stroke="#141413" stroke-width="3" opacity="0.85"/>
  <rect x="604" y="195" width="122" height="165" fill="${isBW ? '#D0CBC0' : '#B9D6C4'}" stroke="#141413" stroke-width="3" opacity="0.85"/>
  <!-- Characters -->
  ${charSvgs}
  <!-- Subtle bottom scene annotation badge for demo clarity -->
  <rect x="18" y="514" width="732" height="44" rx="6" fill="#FAF7F2" fill-opacity="0.86" stroke="#141413" stroke-width="2"/>
  <text x="34" y="535" fill="#141413" font-family="sans-serif" font-size="13" font-weight="700">PANEL ${params.panelNumber}${params.setting ? ` · ${escapeXml(params.setting.label)}` : ''}</text>
  <text x="34" y="551" fill="#4A4945" font-family="sans-serif" font-size="12">${escapeXml(sceneLines.join(' '))}</text>
</svg>`;
}

export class MockAIProvider implements MangaAIProvider {
  readonly mode = 'mock' as const;

  async inspectCharacterImage(image: ImageInput): Promise<CharacterInspectionResult> {
    // Heuristic in mock mode: PNGs with tiny dimensions or SVG behave like animated; typical photos trigger manga-fy
    const meta = await sharp(image.buffer).metadata().catch(() => ({ width: 500, height: 500 }));
    const looksLikePhoto = (meta.width ?? 500) >= 64;
    return {
      isAnimated: !looksLikePhoto,
      reason: looksLikePhoto
        ? 'Uploaded image appears to be a photo/non-animated portrait, so we generated an animated manga reference.'
        : 'Image already appears illustrated.',
      appearanceNotes: 'Expressive eyes, clean stylized hair, warm friendly demeanor',
    };
  }

  async mangafyCharacter(params: {
    image: ImageInput;
    label: string;
    notes: string;
    artStyle: ArtStyle;
    retryFeedback?: string;
    attemptNumber: number;
  }): Promise<MangafyCharacterResult> {
    const svg = renderMangaPortraitSvg({
      label: params.label,
      artStyle: params.artStyle,
      attemptNumber: params.attemptNumber,
      feedback: params.retryFeedback,
    });
    const imageBuffer = await sharp(Buffer.from(svg)).png().toBuffer();
    const feedbackClause = params.retryFeedback
      ? ` Adjusted per request: ${params.retryFeedback}.`
      : '';
    return {
      imageBuffer,
      mimeType: 'image/png',
      visualBible: `${params.label} drawn in ${params.artStyle === 'bw-manga' ? 'classic B&W ink manga' : 'warm full-color anime'} style with expressive eyes and consistent outfit.${params.notes ? ` Notes: ${params.notes}.` : ''}${feedbackClause}`,
    };
  }

  async stylizeSetting(params: {
    image: ImageInput;
    label: string;
    notes: string;
    artStyle: ArtStyle;
    retryFeedback?: string;
    attemptNumber: number;
  }): Promise<StylizeSettingResult> {
    const svg = renderSettingSvg({
      label: params.label,
      artStyle: params.artStyle,
      attemptNumber: params.attemptNumber,
    });
    const imageBuffer = await sharp(Buffer.from(svg)).png().toBuffer();
    return {
      imageBuffer,
      mimeType: 'image/png',
      visualSummary: `${params.label} manga background (${params.artStyle})${params.retryFeedback ? ` — ${params.retryFeedback}` : ''}`,
    };
  }

  async generateStoryboard(params: {
    storyPrompt: string;
    panelCountMode: 'fixed' | 'auto';
    targetPanelCount: number;
    artStyle: ArtStyle;
    characters: CharacterAsset[];
    settings: SettingAsset[];
    existingPanels?: PanelItem[];
    editInstruction?: string;
  }): Promise<StoryboardDraftResult> {
    const count =
      params.panelCountMode === 'fixed'
        ? Math.max(2, Math.min(16, params.targetPanelCount))
        : 6;

    const charLabels =
      params.characters.length > 0
        ? params.characters.map((c) => c.label)
        : ['Hana', 'Kenji'];
    const settingLabels =
      params.settings.length > 0
        ? params.settings.map((s) => s.label)
        : ['Sunlit Neighborhood Cafe'];

    const lead = charLabels[0];
    const coLead = charLabels[1] ?? lead;
    const primarySetting = settingLabels[0];
    const secondSetting = settingLabels[1] ?? primarySetting;
    const cleanStory = params.storyPrompt.trim() || 'A heartfelt surprise adventure together.';
    const snippet = cleanStory.slice(0, 72);

    const beats = [
      {
        scene: `${lead} arrives at ${primarySetting} carrying a mysterious wrapped keepsake as the story begins: ${snippet}`,
        camera: 'Wide establishing shot',
        chars: [lead],
        setting: primarySetting,
        bubbles: [
          {
            speakerLabel: null,
            bubbleType: 'narration' as const,
            text: `It all started at ${primarySetting}...`,
          },
          {
            speakerLabel: lead,
            bubbleType: 'speech' as const,
            text: "Okay, deep breath — today has to be unforgettable!",
          },
        ],
      },
      {
        scene: `${coLead} spots ${lead} across ${primarySetting} and rushes over with a surprised grin.`,
        camera: 'Medium two-shot',
        chars: Array.from(new Set([lead, coLead])),
        setting: primarySetting,
        bubbles: [
          {
            speakerLabel: coLead,
            bubbleType: 'shout' as const,
            text: `Hey ${lead}! What are you hiding behind your back?`,
          },
        ],
      },
      {
        scene: `Close-up as ${lead} laughs nervously while a sudden twist unfolds in the middle of ${secondSetting}.`,
        camera: 'Expressive close-up',
        chars: Array.from(new Set([lead, coLead])),
        setting: secondSetting,
        bubbles: [
          {
            speakerLabel: lead,
            bubbleType: 'thought' as const,
            text: 'No way — that was NOT part of the plan!',
          },
        ],
      },
      {
        scene: `${lead} and ${coLead} team up in ${secondSetting}, racing together with bright determination.`,
        camera: 'Dynamic low-angle action shot',
        chars: Array.from(new Set([lead, coLead])),
        setting: secondSetting,
        bubbles: [
          {
            speakerLabel: coLead,
            bubbleType: 'speech' as const,
            text: "Come on, let's improvise — we've got this!",
          },
        ],
      },
      {
        scene: `Golden light fills ${secondSetting} as ${lead} finally shares the heartfelt gift with ${coLead}.`,
        camera: 'Warm over-the-shoulder shot',
        chars: Array.from(new Set([lead, coLead])),
        setting: secondSetting,
        bubbles: [
          {
            speakerLabel: lead,
            bubbleType: 'speech' as const,
            text: 'I made this just for you. Happy memories forever!',
          },
        ],
      },
      {
        scene: `${lead} and ${coLead} laugh together under the warm sky at ${primarySetting}, closing their chapter with joy.`,
        camera: 'Wide keepsake finale',
        chars: Array.from(new Set([lead, coLead])),
        setting: primarySetting,
        bubbles: [
          {
            speakerLabel: coLead,
            bubbleType: 'speech' as const,
            text: "Best gift I've ever received!",
          },
          {
            speakerLabel: null,
            bubbleType: 'narration' as const,
            text: 'To many more chapters together.',
          },
        ],
      },
    ];

    const panels = Array.from({ length: count }, (_, i) => {
      const b = beats[i % beats.length];
      const revisedNote = params.editInstruction
        ? ` (${params.editInstruction})`
        : '';
      return {
        sceneDescription:
          i === 0 && params.editInstruction
            ? `${b.scene}${revisedNote}`
            : b.scene,
        cameraNote: b.camera,
        characterLabels: b.chars,
        settingLabel: b.setting,
        bubbles: b.bubbles,
      };
    });

    const title =
      params.storyPrompt.length > 8
        ? `${lead}'s Keepsake Story`
        : 'Our Manga Keepsake';

    return { title, panels };
  }

  async generatePanelArt(params: {
    panel: PanelItem;
    characters: CharacterAsset[];
    setting: SettingAsset | null;
    references: PanelReferenceImage[];
    artStyle: ArtStyle;
    panelNumber: number;
    totalPanels: number;
  }): Promise<ImageInput> {
    const svg = renderPanelSvg({
      panel: params.panel,
      characters: params.characters,
      setting: params.setting,
      artStyle: params.artStyle,
      panelNumber: params.panelNumber,
    });
    const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
    return { buffer, mimeType: 'image/png' };
  }

  async placeSpeechBubbles(params: {
    panelImage: ImageInput;
    bubbles: SpeechBubble[];
    characters: CharacterAsset[];
  }): Promise<SpeechBubble[]> {
    return params.bubbles.map((b, idx) =>
      defaultBubblePosition(b, idx, params.bubbles.length)
    );
  }

  async runDirectorTurn(params: {
    project: StorybookProject;
    userMessage: string;
  }): Promise<DirectorModelResponse> {
    const text = params.userMessage.trim();
    const lower = text.toLowerCase();
    const toolCalls: DirectorToolCall[] = [];

    // 1. Style switches
    if (/(color|colour|anime|full[- ]?color)/i.test(lower)) {
      toolCalls.push({
        name: 'set_project_preferences',
        args: { artStyle: 'color-anime' },
      });
    } else if (/(black\s*(and|&)\s*white|b&w|bw|monochrome|classic manga)/i.test(lower)) {
      toolCalls.push({
        name: 'set_project_preferences',
        args: { artStyle: 'bw-manga' },
      });
    }

    // 2. Reading direction
    if (/(right[- ]to[- ]left|rtl)/i.test(lower)) {
      toolCalls.push({
        name: 'set_project_preferences',
        args: { readingDirection: 'rtl' },
      });
    } else if (/(left[- ]to[- ]right|ltr)/i.test(lower)) {
      toolCalls.push({
        name: 'set_project_preferences',
        args: { readingDirection: 'ltr' },
      });
    }

    // 3. Panel count config
    const panelCountMatch = lower.match(/(\d+)\s*panels?/);
    if (panelCountMatch) {
      const count = Math.max(2, Math.min(16, Number(panelCountMatch[1])));
      toolCalls.push({
        name: 'set_project_preferences',
        args: { panelCountMode: 'fixed', targetPanelCount: count },
      });
    } else if (/(let ai decide|auto panels?|decide how many panels)/i.test(lower)) {
      toolCalls.push({
        name: 'set_project_preferences',
        args: { panelCountMode: 'auto' },
      });
    }

    // 4. Retry character manga-fy
    if (/(retry|redo|regenerate|re-?animate|remake)/i.test(lower)) {
      const matchedChar = params.project.characters.find((c) =>
        lower.includes(c.label.toLowerCase())
      );
      const panelMatch = lower.match(/panel\s*#?(\d+)/);

      if (panelMatch) {
        toolCalls.push({
          name: 'regenerate_panel',
          args: {
            panelNumber: Number(panelMatch[1]),
            sceneAdjustment: text,
          },
        });
      } else if (matchedChar) {
        toolCalls.push({
          name: 'retry_character_mangafy',
          args: {
            characterLabel: matchedChar.label,
            feedback: text,
          },
        });
      } else {
        const matchedSetting = params.project.settings.find((s) =>
          lower.includes(s.label.toLowerCase())
        );
        if (matchedSetting) {
          toolCalls.push({
            name: 'retry_setting_stylize',
            args: {
              settingLabel: matchedSetting.label,
              feedback: text,
            },
          });
        }
      }
    }

    // 5. Edit speech bubble on a specific panel
    const quotedBubbleMatch = text.match(/panel\s*#?(\d+)[^"'\n]*["']([^"'\n]+)["']/i);
    const unquotedBubbleMatch = text.match(
      /panel\s*#?(\d+).*?(?:to\s+say|says?|dialogue\s*[:=]|bubble\s*[:=])\s+([^\n]+)/i
    );
    const bubblePanelMatch = quotedBubbleMatch || unquotedBubbleMatch;
    if (bubblePanelMatch && params.project.panels.length > 0) {
      toolCalls.push({
        name: 'update_panel_bubbles',
        args: {
          panelNumber: Number(bubblePanelMatch[1]),
          text: bubblePanelMatch[2].trim().replace(/^["']|["']$/g, ''),
          bubbleType: /shout|yell/i.test(lower)
            ? 'shout'
            : /think|thought/i.test(lower)
            ? 'thought'
            : 'speech',
        },
      });
    }

    // 6. Trigger generation
    if (
      /(generate|create|draw|render)\s+(the\s+)?(storybook|manga|panels|book)/i.test(lower) &&
      params.project.panels.length > 0
    ) {
      toolCalls.push({ name: 'start_generation', args: {} });
    }

    // 7. Navigation / guided intent jumps
    if (/(upload|add).*(character|person|cast)/i.test(lower) && toolCalls.length === 0) {
      toolCalls.push({ name: 'show_character_uploader', args: {} });
    } else if (/(upload|add|next).*(setting|location|background|place)/i.test(lower) && toolCalls.length === 0) {
      toolCalls.push({ name: 'show_setting_uploader', args: {} });
    } else if (/(next.*story|write.*story|describe.*story|skip.*setting|ready.*story)/i.test(lower) && toolCalls.length === 0) {
      toolCalls.push({ name: 'show_story_composer', args: {} });
    }

    // 8. If user wrote a rich freeform story prompt directly in chat
    if (
      toolCalls.length === 0 &&
      text.length >= 25 &&
      !lower.startsWith('how ') &&
      !lower.startsWith('what ')
    ) {
      toolCalls.push({
        name: 'draft_or_update_storyboard',
        args: {
          storyPrompt: params.project.storyPrompt
            ? `${params.project.storyPrompt}\n${text}`
            : text,
          panelCountMode: params.project.panelCountMode,
          targetPanelCount: params.project.targetPanelCount,
          editInstruction: params.project.panels.length > 0 ? text : undefined,
        },
      });
    }

    if (toolCalls.length > 0) {
      return {
        replyText: '',
        toolCalls,
      };
    }

    // Helpful contextual guidance
    if (params.project.characters.length === 0) {
      return {
        replyText:
          "Let's start by uploading your first character! If their image isn't already animated, I'll automatically create an animated manga version (with a Retry button). You can also tell me what style you'd like or jump straight into your story.",
        toolCalls: [{ name: 'show_character_uploader', args: {} }],
      };
    }
    if (params.project.settings.length === 0 && params.project.panels.length === 0) {
      return {
        replyText:
          "Your cast is looking great! Want to upload a setting photo next, or jump straight into describing your story and choosing how many panels you'd like?",
        toolCalls: [{ name: 'show_setting_uploader', args: {} }],
      };
    }
    if (params.project.panels.length === 0) {
      return {
        replyText:
          "Tell me the story you want to bring to life — or use the composer below to pick your panel count (4, 6, 8, or 12, or let AI decide) and draft your panels!",
        toolCalls: [{ name: 'show_story_composer', args: {} }],
      };
    }
    return {
      replyText:
        "You can ask me to tweak any panel (e.g., \"Change panel 2 bubble to say 'Wait for me!'\"), retry a character, switch styles, or click Generate Storybook whenever you're ready!",
      toolCalls: [],
    };
  }
}
