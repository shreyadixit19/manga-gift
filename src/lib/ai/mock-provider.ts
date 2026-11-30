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
  {
    bgTop: '#FFF2DC',
    bgBottom: '#FFD6BA',
    accent: '#FF6B6B',
    glow: '#FFE66D',
    hair: '#24294A',
    hairHi: '#5C6BC0',
    eye: '#3B82F6',
    coat: '#2563EB',
    coatShade: '#1D4ED8',
    shirt: '#FFFDF7',
    skin: '#FFE0C4',
    skinShade: '#F2BC94',
  },
  {
    bgTop: '#DCFCE7',
    bgBottom: '#BAE6FD',
    accent: '#10B981',
    glow: '#FEF08A',
    hair: '#5C2C24',
    hairHi: '#B45309',
    eye: '#059669',
    coat: '#EA580C',
    coatShade: '#C2410C',
    shirt: '#FFFBEB',
    skin: '#FCD5B5',
    skinShade: '#E9AF84',
  },
  {
    bgTop: '#F3E8FF',
    bgBottom: '#FBCFE8',
    accent: '#8B5CF6',
    glow: '#FDE68A',
    hair: '#1E1B4B',
    hairHi: '#7C3AED',
    eye: '#7C3AED',
    coat: '#DB2777',
    coatShade: '#9D174D',
    shirt: '#FFFDF9',
    skin: '#FFE5CC',
    skinShade: '#F0BD95',
  },
  {
    bgTop: '#FEF9C3',
    bgBottom: '#FED7AA',
    accent: '#E11D48',
    glow: '#FDE047',
    hair: '#3F2723',
    hairHi: '#92400E',
    eye: '#D97706',
    coat: '#0F766E',
    coatShade: '#115E59',
    shirt: '#FFFDF7',
    skin: '#F9D2B0',
    skinShade: '#E4AA7C',
  },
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
  const bgTop = isBW ? '#FAF8F3' : pal.bgTop;
  const bgBottom = isBW ? '#EAE5DA' : pal.bgBottom;
  const hair = isBW ? '#181818' : pal.hair;
  const hairHi = isBW ? '#525252' : pal.hairHi;
  const skin = isBW ? '#FFFFFF' : pal.skin;
  const skinShade = isBW ? '#E5E2DC' : pal.skinShade;
  const coat = isBW ? '#2E2E2E' : pal.coat;
  const coatShade = isBW ? '#1A1A1A' : pal.coatShade;
  const accent = isBW ? '#555555' : pal.accent;
  const eyeColor = isBW ? '#262626' : pal.eye;
  const hasGlasses = /glass/i.test(params.feedback || '') || seed % 3 === 0;
  const smileCurve =
    params.attemptNumber % 2 === 1
      ? 'M 464 504 Q 512 552 560 504'
      : 'M 472 512 Q 512 534 552 512';
  const hairVariant = params.attemptNumber % 3;
  const hairPath =
    hairVariant === 0
      ? 'M 308 432 C 294 216, 420 144, 512 152 C 624 144, 730 226, 716 432 C 690 322, 628 280, 580 312 C 544 268, 480 268, 444 312 C 396 280, 334 322, 308 432 Z'
      : hairVariant === 1
      ? 'M 288 504 C 274 196, 400 132, 512 146 C 624 132, 750 196, 736 504 C 692 380, 652 292, 590 288 C 550 326, 474 326, 434 288 C 372 292, 332 380, 288 504 Z'
      : 'M 298 450 C 290 192, 436 130, 512 142 C 616 130, 734 206, 722 450 C 682 310, 610 260, 512 284 C 414 260, 342 310, 298 450 Z';

  return `<svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="portraitBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgTop}"/>
      <stop offset="100%" stop-color="${bgBottom}"/>
    </linearGradient>
    <radialGradient id="auraGlow" cx="50%" cy="46%" r="44%">
      <stop offset="0%" stop-color="${isBW ? '#FFFFFF' : pal.glow}" stop-opacity="${isBW ? '0.65' : '0.78'}"/>
      <stop offset="65%" stop-color="${isBW ? '#D6D1C6' : accent}" stop-opacity="${isBW ? '0.16' : '0.24'}"/>
      <stop offset="100%" stop-color="${bgBottom}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="coatGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${coat}"/>
      <stop offset="100%" stop-color="${coatShade}"/>
    </linearGradient>
    <linearGradient id="irisGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#141413"/>
      <stop offset="55%" stop-color="${eyeColor}"/>
      <stop offset="100%" stop-color="${isBW ? '#737373' : pal.glow}"/>
    </linearGradient>
    <pattern id="tone" width="12" height="12" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.8" fill="${isBW ? '#B9B4A9' : accent}" opacity="0.26"/>
    </pattern>
  </defs>
  <rect width="1024" height="1024" fill="url(#portraitBg)"/>
  <circle cx="512" cy="480" r="420" fill="url(#auraGlow)"/>
  <circle cx="512" cy="480" r="365" fill="url(#tone)"/>
  <!-- Glowing anime bokeh & sparkles -->
  ${
    !isBW
      ? `<g opacity="0.72">
          <circle cx="195" cy="230" r="34" fill="#FFFFFF" opacity="0.45"/>
          <circle cx="838" cy="260" r="46" fill="${pal.glow}" opacity="0.42"/>
          <circle cx="170" cy="700" r="28" fill="${pal.glow}" opacity="0.4"/>
          <circle cx="860" cy="640" r="30" fill="#FFFFFF" opacity="0.48"/>
          <path d="M 190 320 L 200 344 L 224 354 L 200 364 L 190 388 L 180 364 L 156 354 L 180 344 Z" fill="#FFFFFF"/>
          <path d="M 824 190 L 832 210 L 852 218 L 832 226 L 824 246 L 816 226 L 796 218 L 816 210 Z" fill="#FFFFFF"/>
        </g>`
      : ''
  }
  <!-- Dynamic speed lines -->
  <g stroke="${isBW ? '#141413' : accent}" stroke-width="2.5" opacity="0.2">
    <line x1="36" y1="54" x2="215" y2="232"/>
    <line x1="988" y1="54" x2="809" y2="232"/>
    <line x1="28" y1="880" x2="215" y2="720"/>
    <line x1="996" y1="880" x2="809" y2="720"/>
  </g>
  <!-- Shoulders / Anime Jacket -->
  <path d="M 224 964 C 236 732, 366 660, 512 660 C 658 660, 788 732, 800 964 Z" fill="url(#coatGrad)" stroke="#141413" stroke-width="10"/>
  <!-- Cel-shading collar & lapels -->
  <path d="M 432 660 L 512 796 L 592 660 Z" fill="${isBW ? '#FAF7F2' : pal.shirt}" stroke="#141413" stroke-width="8"/>
  <path d="M 396 672 L 480 820 L 444 664 Z" fill="${accent}" stroke="#141413" stroke-width="6"/>
  <path d="M 628 672 L 544 820 L 580 664 Z" fill="${accent}" stroke="#141413" stroke-width="6"/>
  <!-- Neck + cel shadow -->
  <rect x="462" y="586" width="100" height="106" rx="34" fill="${skin}" stroke="#141413" stroke-width="9"/>
  <path d="M 468 618 Q 512 652 556 618 L 556 592 L 468 592 Z" fill="${skinShade}" opacity="0.8"/>
  <!-- Face -->
  <path d="M 350 392 C 350 258, 674 258, 674 392 C 674 542, 588 626, 512 626 C 436 626, 350 542, 350 392 Z" fill="${skin}" stroke="#141413" stroke-width="10"/>
  <!-- Luminous anime eyes -->
  <ellipse cx="438" cy="420" rx="34" ry="42" fill="#FFFFFF" stroke="#141413" stroke-width="6"/>
  <ellipse cx="586" cy="420" rx="34" ry="42" fill="#FFFFFF" stroke="#141413" stroke-width="6"/>
  <ellipse cx="438" cy="424" rx="26" ry="34" fill="url(#irisGrad)"/>
  <ellipse cx="586" cy="424" rx="26" ry="34" fill="url(#irisGrad)"/>
  <ellipse cx="438" cy="424" rx="12" ry="16" fill="#141413"/>
  <ellipse cx="586" cy="424" rx="12" ry="16" fill="#141413"/>
  <circle cx="426" cy="404" r="12" fill="#FFFFFF"/>
  <circle cx="574" cy="404" r="12" fill="#FFFFFF"/>
  <circle cx="450" cy="442" r="6" fill="#FFFFFF"/>
  <circle cx="598" cy="442" r="6" fill="#FFFFFF"/>
  <!-- Upper eyelashes -->
  <path d="M 398 394 Q 438 368 476 392" fill="none" stroke="#141413" stroke-width="9" stroke-linecap="round"/>
  <path d="M 548 392 Q 586 368 626 394" fill="none" stroke="#141413" stroke-width="9" stroke-linecap="round"/>
  <!-- Warm anime cheek blush -->
  <ellipse cx="394" cy="476" rx="26" ry="12" fill="${isBW ? '#CCCCCC' : '#FF8FA3'}" opacity="0.45"/>
  <ellipse cx="630" cy="476" rx="26" ry="12" fill="${isBW ? '#CCCCCC' : '#FF8FA3'}" opacity="0.45"/>
  <g stroke="${isBW ? '#777777' : '#FF5C8A'}" stroke-width="4" opacity="0.65">
    <line x1="382" y1="470" x2="394" y2="484"/>
    <line x1="398" y1="470" x2="410" y2="484"/>
    <line x1="614" y1="470" x2="626" y2="484"/>
    <line x1="630" y1="470" x2="642" y2="484"/>
  </g>
  ${
    hasGlasses
      ? `<g fill="none" stroke="#141413" stroke-width="8">
          <rect x="382" y="378" width="110" height="78" rx="20" fill="#FFFFFF" fill-opacity="0.16"/>
          <rect x="532" y="378" width="110" height="78" rx="20" fill="#FFFFFF" fill-opacity="0.16"/>
          <line x1="492" y1="416" x2="532" y2="416"/>
         </g>`
      : ''
  }
  <!-- Nose & Smile -->
  <path d="M 508 452 L 500 476 L 516 480" fill="none" stroke="#141413" stroke-width="6" stroke-linecap="round"/>
  <path d="${smileCurve}" fill="none" stroke="#141413" stroke-width="8" stroke-linecap="round"/>
  <!-- Stylized Anime Hair + Glossy Specular Highlight Halo -->
  <path d="${hairPath}" fill="${hair}" stroke="#141413" stroke-width="10" stroke-linejoin="round"/>
  <path d="M 366 254 Q 440 210 512 224 Q 584 210 658 254" fill="none" stroke="${hairHi}" stroke-width="16" stroke-linecap="round" opacity="0.82"/>
  <path d="M 404 248 Q 456 226 500 236" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.65"/>
  <path d="M 544 236 Q 588 226 626 248" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.65"/>
  <!-- Subtle stamp mark -->
  <rect x="886" y="886" width="84" height="84" rx="8" fill="none" stroke="#D93829" stroke-width="5" opacity="0.78"/>
  <text x="928" y="942" text-anchor="middle" fill="#D93829" font-family="serif" font-size="34" font-weight="bold" opacity="0.78">v${params.attemptNumber}</text>
</svg>`;
}

function renderSettingSvg(params: {
  label: string;
  artStyle: ArtStyle;
  attemptNumber: number;
}): string {
  const seed = hashString(`${params.label}-${params.attemptNumber}`);
  const isBW = params.artStyle === 'bw-manga';
  const skyTop = isBW ? '#E8E4DA' : seed % 2 === 0 ? '#60A5FA' : '#FB923C';
  const skyMid = isBW ? '#F4F1EA' : seed % 2 === 0 ? '#BAE6FD' : '#FDE68A';
  const skyBottom = isBW ? '#FAF7F2' : '#FFF7ED';
  const buildingA = isBW ? '#D6D1C6' : '#F59E0B';
  const buildingB = isBW ? '#BDB7AA' : '#10B981';
  const foliageA = isBW ? '#A3A098' : '#22C55E';
  const foliageB = isBW ? '#7F7C75' : '#15803D';
  const ground = isBW ? '#DFDBD1' : '#E7D5B9';

  return `<svg width="1024" height="768" viewBox="0 0 1024 768" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="55%" stop-color="${skyMid}"/>
      <stop offset="100%" stop-color="${skyBottom}"/>
    </linearGradient>
    <linearGradient id="sunbeam" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFBEB" stop-opacity="${isBW ? '0.2' : '0.52'}"/>
      <stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>
    </linearGradient>
    <pattern id="ht" width="12" height="12" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.6" fill="#141413" opacity="0.12"/>
    </pattern>
  </defs>
  <rect width="1024" height="768" fill="url(#sky)"/>
  <!-- Glowing sun + clouds -->
  <circle cx="${210 + (seed % 560)}" cy="145" r="64" fill="${isBW ? '#FFFFFF' : '#FDE047'}" stroke="#141413" stroke-width="4"/>
  <path d="M 90 155 Q 150 104 220 142 Q 280 112 330 160 Z" fill="#FFFFFF" stroke="#141413" stroke-width="3.5"/>
  <path d="M 670 170 Q 740 118 815 156 Q 875 130 935 176 Z" fill="#FFFFFF" stroke="#141413" stroke-width="3.5"/>
  <!-- Scenic sunbeam wash -->
  <polygon points="180,0 440,0 820,768 420,768" fill="url(#sunbeam)"/>
  <!-- Lush anime trees behind cafe buildings -->
  <circle cx="140" cy="370" r="95" fill="${foliageB}" stroke="#141413" stroke-width="4"/>
  <circle cx="210" cy="340" r="80" fill="${foliageA}" stroke="#141413" stroke-width="4"/>
  <circle cx="885" cy="355" r="92" fill="${foliageB}" stroke="#141413" stroke-width="4"/>
  <circle cx="815" cy="330" r="78" fill="${foliageA}" stroke="#141413" stroke-width="4"/>
  <!-- Cozy sunlit cafe & architecture -->
  <rect x="85" y="290" width="235" height="255" fill="${buildingA}" stroke="#141413" stroke-width="5"/>
  <rect x="305" y="245" width="390" height="300" fill="${isBW ? '#E8E4DA' : '#FFF3E0'}" stroke="#141413" stroke-width="5"/>
  <rect x="690" y="280" width="245" height="265" fill="${buildingB}" stroke="#141413" stroke-width="5"/>
  <!-- Cafe awning -->
  <path d="M 290 320 L 710 320 L 690 370 L 310 370 Z" fill="${isBW ? '#4A4A4A' : '#E11D48'}" stroke="#141413" stroke-width="5"/>
  <!-- Warm glowing cafe windows -->
  <g stroke="#141413" stroke-width="4">
    <rect x="340" y="388" width="145" height="125" rx="6" fill="${isBW ? '#FAF7F2' : '#FEF3C7'}"/>
    <rect x="515" y="388" width="145" height="125" rx="6" fill="${isBW ? '#FAF7F2' : '#FEF3C7'}"/>
    <rect x="125" y="335" width="66" height="80" fill="${isBW ? '#FAF7F2' : '#E0F2FE'}"/>
    <rect x="215" y="335" width="66" height="80" fill="${isBW ? '#FAF7F2' : '#E0F2FE'}"/>
    <rect x="735" y="330" width="70" height="82" fill="${isBW ? '#FAF7F2' : '#E0F2FE'}"/>
    <rect x="828" y="330" width="70" height="82" fill="${isBW ? '#FAF7F2' : '#E0F2FE'}"/>
  </g>
  <!-- Ground plaza perspective -->
  <rect x="0" y="540" width="1024" height="228" fill="${ground}" stroke="#141413" stroke-width="5"/>
  <rect x="0" y="540" width="1024" height="228" fill="url(#ht)"/>
  <line x1="512" y1="540" x2="180" y2="768" stroke="#141413" stroke-width="3.5" opacity="0.35"/>
  <line x1="512" y1="540" x2="844" y2="768" stroke="#141413" stroke-width="3.5" opacity="0.35"/>
  <!-- Cafe patio table -->
  <ellipse cx="512" cy="665" rx="82" ry="20" fill="${isBW ? '#A3A098' : '#92400E'}" stroke="#141413" stroke-width="4"/>
  <rect x="502" y="675" width="20" height="62" fill="#451A03" stroke="#141413" stroke-width="3"/>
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
  const skyTop = isBW ? '#EBE7DE' : seed % 2 === 0 ? '#38BDF8' : '#FB923C';
  const skyBottom = isBW ? '#FAF7F2' : seed % 2 === 0 ? '#FEF3C7' : '#FFEDD5';
  const wallColor = isBW ? '#E3DFD6' : '#FFF7ED';
  const floorTop = isBW ? '#D6D2C8' : '#D6B692';
  const floorBottom = isBW ? '#C4BFB4' : '#B88D63';
  const foliageA = isBW ? '#A8A49B' : '#22C55E';
  const foliageB = isBW ? '#858279' : '#15803D';
  const cast = params.characters.slice(0, 3);
  const sceneLines = wrapLines(params.panel.sceneDescription, 56, 2);

  // Full-body / 3/4 characters standing/sitting naturally ON the floor inside the setting with grounded cast shadows
  const charSvgs = cast
    .map((ch, idx) => {
      const chSeed = hashString(ch.label);
      const pal = ANIME_PALETTES[chSeed % ANIME_PALETTES.length];
      const cx =
        cast.length === 1
          ? 512
          : cast.length === 2
          ? idx === 0
            ? 325
            : 699
          : 235 + idx * 277;
      const hair = isBW ? '#191919' : pal.hair;
      const hairHi = isBW ? '#595959' : pal.hairHi;
      const eyeColor = isBW ? '#262626' : pal.eye;
      const coat = isBW ? (idx % 2 === 0 ? '#303030' : '#5A5A5A') : pal.coat;
      const coatShade = isBW ? '#1C1C1C' : pal.coatShade;
      const skin = isBW ? '#FFFFFF' : pal.skin;
      const pants = isBW ? '#222222' : idx % 2 === 0 ? '#1E293B' : '#334155';

      return `
      <g transform="translate(${cx}, 400)">
        <!-- Grounded cast shadow connecting character firmly to the floor -->
        <ellipse cx="0" cy="272" rx="92" ry="22" fill="#141413" opacity="${isBW ? '0.24' : '0.28'}"/>
        <!-- Legs & shoes planted firmly on the floor -->
        <rect x="-42" y="172" width="32" height="92" rx="12" fill="${pants}" stroke="#141413" stroke-width="5"/>
        <rect x="10" y="172" width="32" height="92" rx="12" fill="${pants}" stroke="#141413" stroke-width="5"/>
        <ellipse cx="-26" cy="264" rx="24" ry="11" fill="${isBW ? '#141413' : pal.accent}" stroke="#141413" stroke-width="4"/>
        <ellipse cx="26" cy="264" rx="24" ry="11" fill="${isBW ? '#141413' : pal.accent}" stroke="#141413" stroke-width="4"/>
        <!-- Expressive torso / jacket + arms interacting in scene -->
        <path d="M -78 188 C -74 96, -42 64, 0 64 C 42 64, 74 96, 78 188 Z" fill="${coat}" stroke="#141413" stroke-width="6"/>
        <path d="M -30 64 L 0 124 L 30 64 Z" fill="${isBW ? '#FAF7F2' : pal.shirt}" stroke="#141413" stroke-width="5"/>
        <path d="M 38 184 L 78 184 L 68 98 L 42 114 Z" fill="${coatShade}" opacity="0.45"/>
        <!-- Arms -->
        <path d="M -68 92 Q -104 134 -80 176" fill="none" stroke="${coat}" stroke-width="24" stroke-linecap="round"/>
        <path d="M -68 92 Q -104 134 -80 176" fill="none" stroke="#141413" stroke-width="5" stroke-linecap="round"/>
        <path d="M 68 92 Q 104 128 84 168" fill="none" stroke="${coat}" stroke-width="24" stroke-linecap="round"/>
        <path d="M 68 92 Q 104 128 84 168" fill="none" stroke="#141413" stroke-width="5" stroke-linecap="round"/>
        <!-- Neck & Head -->
        <rect x="-18" y="34" width="36" height="38" rx="12" fill="${skin}" stroke="#141413" stroke-width="5"/>
        <ellipse cx="0" cy="-24" rx="64" ry="70" fill="${skin}" stroke="#141413" stroke-width="6"/>
        <!-- Anime Hair with specular highlight -->
        <path d="M -68 -28 C -72 -110, 72 -110, 68 -28 C 48 -68, 22 -74, 0 -62 C -22 -74, -48 -68, -68 -28 Z" fill="${hair}" stroke="#141413" stroke-width="6"/>
        <path d="M -42 -68 Q 0 -86 42 -68" fill="none" stroke="${hairHi}" stroke-width="8" stroke-linecap="round" opacity="0.85"/>
        <!-- Sparkling colored anime eyes -->
        <ellipse cx="-24" cy="-16" rx="12" ry="15" fill="#FFFFFF" stroke="#141413" stroke-width="3"/>
        <ellipse cx="24" cy="-16" rx="12" ry="15" fill="#FFFFFF" stroke="#141413" stroke-width="3"/>
        <ellipse cx="-24" cy="-14" rx="9" ry="12" fill="${eyeColor}"/>
        <ellipse cx="24" cy="-14" rx="9" ry="12" fill="${eyeColor}"/>
        <circle cx="-24" cy="-14" r="4.5" fill="#141413"/>
        <circle cx="24" cy="-14" r="4.5" fill="#141413"/>
        <circle cx="-27" cy="-20" r="4" fill="#FFFFFF"/>
        <circle cx="21" cy="-20" r="4" fill="#FFFFFF"/>
        <!-- Warm blush & smile -->
        ${!isBW ? `<ellipse cx="-38" cy="4" rx="10" ry="5" fill="#FF8FA3" opacity="0.5"/><ellipse cx="38" cy="4" rx="10" ry="5" fill="#FF8FA3" opacity="0.5"/>` : ''}
        <path d="M -16 14 Q 0 30 16 14" fill="none" stroke="#141413" stroke-width="4.5" stroke-linecap="round"/>
      </g>`;
    })
    .join('\n');

  return `<svg width="1024" height="768" viewBox="0 0 1024 768" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="panelSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="100%" stop-color="${skyBottom}"/>
    </linearGradient>
    <linearGradient id="panelFloor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${floorTop}"/>
      <stop offset="100%" stop-color="${floorBottom}"/>
    </linearGradient>
    <linearGradient id="warmBeam" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF08A" stop-opacity="${isBW ? '0.16' : '0.42'}"/>
      <stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>
    </linearGradient>
    <pattern id="screentone" width="10" height="10" patternUnits="userSpaceOnUse">
      <circle cx="2.5" cy="2.5" r="1.4" fill="#141413" opacity="0.12"/>
    </pattern>
  </defs>
  <!-- Upper ~22% clean scenic breathing room for vector SVG speech bubbles -->
  <rect width="1024" height="768" fill="url(#panelSky)"/>
  <rect x="0" y="0" width="1024" height="175" fill="url(#screentone)" opacity="0.32"/>
  <!-- Scenic outdoor trees & skyline visible through sunlit windows -->
  <circle cx="150" cy="340" r="105" fill="${foliageB}" stroke="#141413" stroke-width="3.5"/>
  <circle cx="245" cy="320" r="88" fill="${foliageA}" stroke="#141413" stroke-width="3.5"/>
  <circle cx="875" cy="330" r="102" fill="${foliageB}" stroke="#141413" stroke-width="3.5"/>
  <circle cx="775" cy="312" r="84" fill="${foliageA}" stroke="#141413" stroke-width="3.5"/>
  <!-- Cafe interior/courtyard walls & tall sunlit windows -->
  <rect x="0" y="190" width="1024" height="315" fill="${wallColor}" opacity="0.92" stroke="#141413" stroke-width="4"/>
  <g stroke="#141413" stroke-width="4">
    <rect x="64" y="218" width="230" height="220" rx="8" fill="url(#panelSky)"/>
    <line x1="179" y1="218" x2="179" y2="438"/>
    <line x1="64" y1="328" x2="294" y2="328"/>
    <rect x="396" y="218" width="232" height="220" rx="8" fill="url(#panelSky)"/>
    <line x1="512" y1="218" x2="512" y2="438"/>
    <line x1="396" y1="328" x2="628" y2="328"/>
    <rect x="730" y="218" width="230" height="220" rx="8" fill="url(#panelSky)"/>
    <line x1="845" y1="218" x2="845" y2="438"/>
    <line x1="730" y1="328" x2="960" y2="328"/>
  </g>
  <!-- Foliage peeking through windows -->
  <circle cx="122" cy="400" r="46" fill="${foliageA}" opacity="0.88"/>
  <circle cx="568" cy="404" r="42" fill="${foliageA}" opacity="0.85"/>
  <circle cx="898" cy="396" r="48" fill="${foliageB}" opacity="0.85"/>
  <!-- Perspective wooden/tiled floor -->
  <rect x="0" y="500" width="1024" height="268" fill="url(#panelFloor)" stroke="#141413" stroke-width="4"/>
  <g stroke="#141413" stroke-width="2" opacity="0.22">
    <line x1="512" y1="500" x2="120" y2="768"/>
    <line x1="512" y1="500" x2="340" y2="768"/>
    <line x1="512" y1="500" x2="684" y2="768"/>
    <line x1="512" y1="500" x2="904" y2="768"/>
    <line x1="0" y1="575" x2="1024" y2="575"/>
    <line x1="0" y1="655" x2="1024" y2="655"/>
  </g>
  <!-- Midground cafe table & warm props (cups / gift) -->
  <g>
    <ellipse cx="512" cy="672" rx="110" ry="22" fill="#141413" opacity="0.22"/>
    <rect x="498" y="592" width="28" height="80" fill="${isBW ? '#525252' : '#78350F'}" stroke="#141413" stroke-width="4"/>
    <ellipse cx="512" cy="588" rx="126" ry="30" fill="${isBW ? '#B9B4A9' : '#B45309'}" stroke="#141413" stroke-width="4.5"/>
    <!-- Steaming cafe cups -->
    <rect x="458" y="562" width="24" height="22" rx="4" fill="#FFFFFF" stroke="#141413" stroke-width="3"/>
    <rect x="542" y="564" width="24" height="22" rx="4" fill="${isBW ? '#E5E2DC' : '#FDE68A'}" stroke="#141413" stroke-width="3"/>
  </g>
  <!-- Grounded Characters inside the setting -->
  ${charSvgs}
  <!-- Warm diagonal sunbeams unifying characters and setting lighting -->
  <polygon points="90,218 294,218 690,768 380,768" fill="url(#warmBeam)"/>
  <polygon points="430,218 628,218 980,768 720,768" fill="url(#warmBeam)"/>
  <!-- Subtle bottom scene annotation badge for demo clarity -->
  <rect x="24" y="690" width="976" height="58" rx="8" fill="#FAF7F2" fill-opacity="0.88" stroke="#141413" stroke-width="2.5"/>
  <text x="44" y="716" fill="#141413" font-family="sans-serif" font-size="17" font-weight="700">PANEL ${params.panelNumber}${params.setting ? ` · ${escapeXml(params.setting.label)}` : ''}</text>
  <text x="44" y="738" fill="#4A4945" font-family="sans-serif" font-size="15">${escapeXml(sceneLines.join(' '))}</text>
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
