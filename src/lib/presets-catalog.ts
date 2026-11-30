import type { ArtStyle } from '@/types/storybook';

export interface PresetCharacterSummary {
  id: string;
  defaultLabel: string;
  tagline: string;
  coatColor: string;
  hairColor: string;
  glasses?: boolean;
  isDog?: boolean;
}

export interface PresetSettingSummary {
  id: string;
  defaultLabel: string;
  tagline: string;
  skyColor: string;
  accentColor: string;
}

export const PRESET_CHARACTER_CATALOG: PresetCharacterSummary[] = [
  {
    id: 'preset-hana',
    defaultLabel: 'Hana',
    tagline: 'Cheerful artist with round glasses',
    coatColor: '#2A9D8F',
    hairColor: '#252438',
    glasses: true,
  },
  {
    id: 'preset-kenji',
    defaultLabel: 'Kenji',
    tagline: 'Energetic traveler in a cozy hoodie',
    coatColor: '#E76F51',
    hairColor: '#3B2822',
  },
  {
    id: 'preset-yoshi',
    defaultLabel: 'Grandma Yoshi',
    tagline: 'Warm baker with silver bun & glasses',
    coatColor: '#6D597A',
    hairColor: '#9A9A9A',
    glasses: true,
  },
  {
    id: 'preset-mochi',
    defaultLabel: 'Mochi',
    tagline: 'Loyal Shiba Inu wearing a bandana',
    coatColor: '#D93829',
    hairColor: '#C87D32',
    isDog: true,
  },
];

export const PRESET_SETTING_CATALOG: PresetSettingSummary[] = [
  {
    id: 'preset-cafe',
    defaultLabel: 'Kyoto Rainy Cafe',
    tagline: 'Warm wooden cafe with gentle rain outside',
    skyColor: '#FCE3C3',
    accentColor: '#E9C46A',
  },
  {
    id: 'preset-kitchen',
    defaultLabel: 'Sunlit Kitchen',
    tagline: 'Cozy home kitchen smelling of fresh cake',
    skyColor: '#FFF2D6',
    accentColor: '#E07A5F',
  },
  {
    id: 'preset-park',
    defaultLabel: 'Sakura Park',
    tagline: 'Cherry blossom petals drifting in spring',
    skyColor: '#FADCE6',
    accentColor: '#8AB17D',
  },
  {
    id: 'preset-rooftop',
    defaultLabel: 'Sunset Rooftop',
    tagline: 'Golden skyline overlooking the city',
    skyColor: '#F4A261',
    accentColor: '#3D5A80',
  },
];

export function presetCharacterPreviewUrl(
  preset: PresetCharacterSummary,
  artStyle: ArtStyle
): string {
  const isBW = artStyle === 'bw-manga';
  const bg = isBW ? '#F8F5EE' : '#FBE8D3';
  const coat = isBW ? '#2E2E2C' : preset.coatColor;
  const hair = isBW ? '#181818' : preset.hairColor;
  const skin = isBW ? '#FFFFFF' : '#FFE0C2';

  const svg = preset.isDog
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <rect width="240" height="240" fill="${bg}"/>
        <polygon points="62,92 84,36 112,78" fill="${hair}" stroke="#141413" stroke-width="5"/>
        <polygon points="178,92 156,36 128,78" fill="${hair}" stroke="#141413" stroke-width="5"/>
        <ellipse cx="120" cy="126" rx="64" ry="56" fill="${hair}" stroke="#141413" stroke-width="5"/>
        <ellipse cx="120" cy="144" rx="44" ry="34" fill="#FFFDF9"/>
        <circle cx="96" cy="116" r="7" fill="#141413"/><circle cx="144" cy="116" r="7" fill="#141413"/>
        <ellipse cx="120" cy="134" rx="10" ry="7" fill="#141413"/>
        <path d="M106 148 Q120 160 134 148" fill="none" stroke="#141413" stroke-width="4" stroke-linecap="round"/>
        <path d="M62 184 Q120 210 178 184 L164 232 L76 232 Z" fill="${isBW ? '#3A3A38' : '#D93829'}" stroke="#141413" stroke-width="5"/>
      </svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <rect width="240" height="240" fill="${bg}"/>
        <path d="M52 240 C58 175 88 156 120 156 C152 156 182 175 188 240 Z" fill="${coat}" stroke="#141413" stroke-width="5"/>
        <ellipse cx="120" cy="104" rx="44" ry="48" fill="${skin}" stroke="#141413" stroke-width="5"/>
        <path d="M72 106 C68 42 172 42 168 106 C154 74 134 68 120 76 C106 68 86 74 72 106 Z" fill="${hair}" stroke="#141413" stroke-width="5"/>
        <ellipse cx="102" cy="104" rx="7" ry="9" fill="#141413"/><ellipse cx="138" cy="104" rx="7" ry="9" fill="#141413"/>
        <circle cx="100" cy="100" r="2.5" fill="#FFF"/><circle cx="136" cy="100" r="2.5" fill="#FFF"/>
        ${preset.glasses ? `<g fill="none" stroke="#141413" stroke-width="3"><rect x="88" y="94" width="26" height="20" rx="5"/><rect x="126" y="94" width="26" height="20" rx="5"/><line x1="114" y1="104" x2="126" y2="104"/></g>` : ''}
        <path d="M104 126 Q120 140 136 126" fill="none" stroke="#141413" stroke-width="3.5" stroke-linecap="round"/>
      </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function presetSettingPreviewUrl(
  preset: PresetSettingSummary,
  artStyle: ArtStyle
): string {
  const isBW = artStyle === 'bw-manga';
  const sky = isBW ? '#ECE8DE' : preset.skyColor;
  const bldg = isBW ? '#D4CFC4' : preset.accentColor;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
    <rect width="320" height="200" fill="${sky}"/>
    <circle cx="250" cy="48" r="22" fill="${isBW ? '#FFFFFF' : '#FFF3C4'}" stroke="#141413" stroke-width="2.5"/>
    <rect x="24" y="68" width="90" height="86" fill="${bldg}" stroke="#141413" stroke-width="3"/>
    <rect x="126" y="48" width="84" height="106" fill="${bldg}" stroke="#141413" stroke-width="3"/>
    <rect x="220" y="76" width="76" height="78" fill="${bldg}" stroke="#141413" stroke-width="3"/>
    <rect x="0" y="150" width="320" height="50" fill="${isBW ? '#DED9CE' : '#E3D9C6'}" stroke="#141413" stroke-width="3"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
