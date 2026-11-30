import sharp from 'sharp';
import type { ArtStyle } from '@/types/storybook';

export interface PresetCharacterDef {
  id: string;
  defaultLabel: string;
  tagline: string;
  visualBible: string;
  coatColor: string;
  hairColor: string;
  glasses?: boolean;
  isDog?: boolean;
}

export interface PresetSettingDef {
  id: string;
  defaultLabel: string;
  tagline: string;
  visualSummary: string;
  skyColor: string;
  accentColor: string;
}

export const PRESET_CHARACTERS: PresetCharacterDef[] = [
  {
    id: 'preset-hana',
    defaultLabel: 'Hana',
    tagline: 'Cheerful artist with round glasses',
    visualBible:
      'Expressive manga character with shoulder-length dark hair, round glasses, warm smile, and teal cardigan.',
    coatColor: '#2A9D8F',
    hairColor: '#252438',
    glasses: true,
  },
  {
    id: 'preset-kenji',
    defaultLabel: 'Kenji',
    tagline: 'Energetic traveler in a cozy hoodie',
    visualBible:
      'Upbeat manga character with tousled dark brown hair, bright eyes, and coral-red casual hoodie.',
    coatColor: '#E76F51',
    hairColor: '#3B2822',
  },
  {
    id: 'preset-yoshi',
    defaultLabel: 'Grandma Yoshi',
    tagline: 'Warm baker with silver bun & glasses',
    visualBible:
      'Kind older manga character with silver hair tied in a bun, oval glasses, gentle crinkles around smiling eyes, and plum apron.',
    coatColor: '#6D597A',
    hairColor: '#9A9A9A',
    glasses: true,
  },
  {
    id: 'preset-mochi',
    defaultLabel: 'Mochi',
    tagline: 'Loyal Shiba Inu wearing a red bandana',
    visualBible:
      'Playful animated Shiba Inu dog with perky triangular ears, warm golden-tan fur, cream cheeks, and a vermilion bandana.',
    coatColor: '#D93829',
    hairColor: '#C87D32',
    isDog: true,
  },
];

export const PRESET_SETTINGS: PresetSettingDef[] = [
  {
    id: 'preset-cafe',
    defaultLabel: 'Kyoto Rainy Cafe',
    tagline: 'Warm wooden cafe with gentle rain outside',
    visualSummary:
      'Cozy timber Japanese neighborhood cafe with glowing pendant lamps, steaming cups, and raindrops on glass windows.',
    skyColor: '#FCE3C3',
    accentColor: '#E9C46A',
  },
  {
    id: 'preset-kitchen',
    defaultLabel: 'Sunlit Kitchen',
    tagline: 'Cozy home kitchen smelling of fresh cake',
    visualSummary:
      'Warm family kitchen filled with morning sunlight, mixing bowls, potted herbs on the windowsill, and handmade ceramics.',
    skyColor: '#FFF2D6',
    accentColor: '#E07A5F',
  },
  {
    id: 'preset-park',
    defaultLabel: 'Sakura Park',
    tagline: 'Cherry blossom petals drifting in spring',
    visualSummary:
      'Peaceful springtime park lined with blooming cherry blossom trees, wooden benches, and softly drifting petals.',
    skyColor: '#FADCE6',
    accentColor: '#8AB17D',
  },
  {
    id: 'preset-rooftop',
    defaultLabel: 'Sunset Rooftop',
    tagline: 'Golden skyline overlooking the city',
    visualSummary:
      'Open apartment rooftop at golden hour with string lights, chain-link railing, and warm sunset clouds over the skyline.',
    skyColor: '#F4A261',
    accentColor: '#3D5A80',
  },
];

export function renderPresetCharacterSvg(
  preset: PresetCharacterDef,
  artStyle: ArtStyle
): string {
  const isBW = artStyle === 'bw-manga';
  const bg = isBW ? '#F8F5EE' : '#FBE8D3';
  const coat = isBW ? '#2E2E2C' : preset.coatColor;
  const hair = isBW ? '#181818' : preset.hairColor;
  const skin = isBW ? '#FFFFFF' : '#FFE0C2';

  if (preset.isDog) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 240 240">
      <rect width="240" height="240" fill="${bg}"/>
      <polygon points="62,92 84,36 112,78" fill="${hair}" stroke="#141413" stroke-width="5"/>
      <polygon points="178,92 156,36 128,78" fill="${hair}" stroke="#141413" stroke-width="5"/>
      <ellipse cx="120" cy="126" rx="64" ry="56" fill="${hair}" stroke="#141413" stroke-width="5"/>
      <ellipse cx="120" cy="144" rx="44" ry="34" fill="#FFFDF9"/>
      <circle cx="96" cy="116" r="7" fill="#141413"/>
      <circle cx="144" cy="116" r="7" fill="#141413"/>
      <ellipse cx="120" cy="134" rx="10" ry="7" fill="#141413"/>
      <path d="M106 148 Q120 160 134 148" fill="none" stroke="#141413" stroke-width="4" stroke-linecap="round"/>
      <path d="M62 184 Q120 210 178 184 L164 232 L76 232 Z" fill="${isBW ? '#3A3A38' : '#D93829'}" stroke="#141413" stroke-width="5"/>
    </svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 240 240">
    <rect width="240" height="240" fill="${bg}"/>
    <path d="M52 240 C58 175 88 156 120 156 C152 156 182 175 188 240 Z" fill="${coat}" stroke="#141413" stroke-width="5"/>
    <ellipse cx="120" cy="104" rx="44" ry="48" fill="${skin}" stroke="#141413" stroke-width="5"/>
    <path d="M72 106 C68 42 172 42 168 106 C154 74 134 68 120 76 C106 68 86 74 72 106 Z" fill="${hair}" stroke="#141413" stroke-width="5"/>
    <ellipse cx="102" cy="104" rx="7" ry="9" fill="#141413"/>
    <ellipse cx="138" cy="104" rx="7" ry="9" fill="#141413"/>
    <circle cx="100" cy="100" r="2.5" fill="#FFF"/>
    <circle cx="136" cy="100" r="2.5" fill="#FFF"/>
    ${
      preset.glasses
        ? `<g fill="none" stroke="#141413" stroke-width="3"><rect x="88" y="94" width="26" height="20" rx="5"/><rect x="126" y="94" width="26" height="20" rx="5"/><line x1="114" y1="104" x2="126" y2="104"/></g>`
        : ''
    }
    <path d="M104 126 Q120 140 136 126" fill="none" stroke="#141413" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
}

export function renderPresetSettingSvg(
  preset: PresetSettingDef,
  artStyle: ArtStyle
): string {
  const isBW = artStyle === 'bw-manga';
  const sky = isBW ? '#ECE8DE' : preset.skyColor;
  const bldg = isBW ? '#D4CFC4' : preset.accentColor;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="480" viewBox="0 0 320 200">
    <rect width="320" height="200" fill="${sky}"/>
    <circle cx="250" cy="48" r="22" fill="${isBW ? '#FFFFFF' : '#FFF3C4'}" stroke="#141413" stroke-width="2.5"/>
    <rect x="24" y="68" width="90" height="86" fill="${bldg}" stroke="#141413" stroke-width="3"/>
    <rect x="126" y="48" width="84" height="106" fill="${bldg}" stroke="#141413" stroke-width="3"/>
    <rect x="220" y="76" width="76" height="78" fill="${bldg}" stroke="#141413" stroke-width="3"/>
    <g fill="#FAF7F2" stroke="#141413" stroke-width="1.8">
      <rect x="40" y="84" width="20" height="24"/>
      <rect x="76" y="84" width="20" height="24"/>
      <rect x="142" y="68" width="22" height="24"/>
      <rect x="176" y="68" width="22" height="24"/>
    </g>
    <rect x="0" y="150" width="320" height="50" fill="${isBW ? '#DED9CE' : '#E3D9C6'}" stroke="#141413" stroke-width="3"/>
  </svg>`;
}

export async function renderPresetCharacterPng(
  preset: PresetCharacterDef,
  artStyle: ArtStyle
): Promise<Buffer> {
  return sharp(Buffer.from(renderPresetCharacterSvg(preset, artStyle)))
    .png()
    .toBuffer();
}

export async function renderPresetSettingPng(
  preset: PresetSettingDef,
  artStyle: ArtStyle
): Promise<Buffer> {
  return sharp(Buffer.from(renderPresetSettingSvg(preset, artStyle)))
    .png()
    .toBuffer();
}
