import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  buildCharacterMangafyPrompt,
  buildPanelGenerationPrompt,
  getStyleDirective,
} from '@/lib/ai/prompts';
import { packPanelReferences } from '@/lib/ai/reference-composer';

async function makeTinyPng(r: number, g: number, b: number): Promise<Buffer> {
  return sharp({
    create: { width: 64, height: 64, channels: 4, background: { r, g, b, alpha: 1 } },
  })
    .png()
    .toBuffer();
}

describe('AI prompts & multi-reference packing', () => {
  it('produces distinct style directives for bw-manga vs vibrant full-color color-anime', () => {
    const bw = getStyleDirective('bw-manga');
    const color = getStyleDirective('color-anime');
    expect(bw).toMatch(/monochrome|black-and-white/i);
    expect(color).toMatch(/full-color|anime/i);
    expect(color).toMatch(/vibrant/i);
    expect(color).toMatch(/cel-shading/i);
    expect(color).toMatch(/specular highlights/i);
  });

  it('instructs vibrant ultra-high-res full-color animated character conversion for color-anime', () => {
    const colorPrompt = buildCharacterMangafyPrompt({
      label: 'Maya',
      notes: 'Warm smile, teal cardigan',
      artStyle: 'color-anime',
    });

    expect(colorPrompt).toMatch(/vibrant.*colorful.*ultra-high-resolution/i);
    expect(colorPrompt).toMatch(/hair color/i);
    expect(colorPrompt).toMatch(/eye color/i);
    expect(colorPrompt).toMatch(/skin tone/i);
    expect(colorPrompt).toMatch(/vibrant clothing colors/i);
    expect(colorPrompt).toMatch(/NEVER.*sepia.*black-and-white/i);
  });

  it('enforces character visual bibles, full character-in-setting scene integration, and no baked-in text in panel prompts', () => {
    const prompt = buildPanelGenerationPrompt({
      panel: {
        id: 'p1',
        projectId: 'proj',
        orderIndex: 0,
        sceneDescription: 'Maya laughs while holding a cake at the cafe table',
        cameraNote: 'Medium full shot',
        characterIds: ['c1'],
        settingId: 's1',
        imageUrl: null,
        bubbles: [],
        status: 'draft',
      },
      characters: [
        {
          id: 'c1',
          projectId: 'proj',
          label: 'Maya',
          notes: '',
          originalImageUrl: '/a.png',
          isOriginalAnimated: false,
          useOriginalAsCanonical: false,
          activeImageUrl: '/b.png',
          retryHistoryUrls: [],
          visualBible: 'Round glasses, shoulder-length wavy black hair, yellow sweater',
          status: 'ready',
          createdAt: '',
        },
      ],
      setting: {
        id: 's1',
        projectId: 'proj',
        label: 'Kyoto Cafe',
        notes: 'Sunlit corner bakery with wooden tables',
        originalImageUrl: '/s.png',
        useOriginalAsCanonical: false,
        activeImageUrl: '/s2.png',
        retryHistoryUrls: ['/s2.png'],
        visualSummary: 'Warm sunlit wooden cafe interior',
        status: 'ready',
        createdAt: '',
      },
      referenceLegend: [
        'Reference Image 1: Character "Maya"',
        'Reference Image 2: Setting "Kyoto Cafe"',
      ],
      artStyle: 'color-anime',
      panelNumber: 1,
      totalPanels: 6,
    });

    expect(prompt).toContain('Round glasses');
    expect(prompt).toContain('Do NOT draw any speech bubbles');
    expect(prompt).toContain('Reference Image 1: Character "Maya"');
    expect(prompt).toMatch(/situated ON and INSIDE the setting/i);
    expect(prompt).toMatch(/waist-up or full-body grounded naturally inside/i);
    expect(prompt).toMatch(/ambient lighting.*cast shadows/i);
    expect(prompt).toMatch(/floating portrait cutouts.*sticker overlays.*white halos/i);
    expect(prompt).toMatch(/upper ~22%/i);
  });

  it('composites >2 characters into a high-res labeled Cast Reference Sheet when a setting is also present', async () => {
    const imgA = await makeTinyPng(220, 80, 60);
    const imgB = await makeTinyPng(60, 140, 220);
    const imgC = await makeTinyPng(80, 180, 120);
    const imgSet = await makeTinyPng(240, 220, 180);

    const packed = await packPanelReferences({
      characters: [
        { label: 'Maya', buffer: imgA, mimeType: 'image/png' },
        { label: 'Leo', buffer: imgB, mimeType: 'image/png' },
        { label: 'Biscuit', buffer: imgC, mimeType: 'image/png' },
      ],
      setting: { label: 'Kyoto Cafe', buffer: imgSet, mimeType: 'image/png' },
    });

    // 1 composite cast sheet + 1 setting = 2 reference images (stays well under 3-image cap)
    expect(packed.references).toHaveLength(2);
    expect(packed.references[0].role).toBe('cast-sheet');
    expect(packed.references[1].role).toBe('setting');

    const meta = await sharp(packed.references[0].buffer).metadata();
    expect(meta.width).toBe(512 * 3);
    expect(meta.height).toBe(560 + 48);
  });
});
