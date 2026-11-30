import sharp from 'sharp';
import type { PanelReferenceImage } from './types';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Normalizes and packs reference images for Gemini multi-reference panel generation.
 * Keeps total reference images <= 3 (the strictest cross-model limit) by compositing
 * multiple characters into a crisp labeled Cast Reference Sheet when >2 characters
 * appear alongside a setting.
 */
export async function packPanelReferences(params: {
  characters: Array<{ label: string; buffer: Buffer; mimeType: string }>;
  setting: { label: string; buffer: Buffer; mimeType: string } | null;
}): Promise<{ references: PanelReferenceImage[]; legend: string[] }> {
  const { characters, setting } = params;
  const references: PanelReferenceImage[] = [];
  const legend: string[] = [];

  const maxDirectChars = setting ? 2 : 3;

  if (characters.length <= maxDirectChars) {
    for (const ch of characters) {
      const normalized = await sharp(ch.buffer)
        .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
      references.push({
        label: ch.label,
        role: 'character',
        buffer: normalized,
        mimeType: 'image/png',
      });
      legend.push(`Reference Image ${references.length}: Character "${ch.label}"`);
    }
  } else {
    // Composite all participating characters into a single high-resolution labeled side-by-side cast sheet
    const slice = characters.slice(0, 4);
    const tileW = 512;
    const tileH = 560;
    const labelH = 48;
    const sheetW = tileW * slice.length;
    const sheetH = tileH + labelH;

    const composites: sharp.OverlayOptions[] = [];
    for (let i = 0; i < slice.length; i++) {
      const ch = slice[i];
      const resized = await sharp(ch.buffer)
        .resize(tileW - 16, tileH - 16, { fit: 'cover' })
        .png()
        .toBuffer();
      composites.push({
        input: resized,
        left: i * tileW + 8,
        top: 8,
      });

      const labelSvg = Buffer.from(
        `<svg width="${tileW}" height="${labelH}" xmlns="http://www.w3.org/2000/svg">
          <rect width="100%" height="100%" fill="#141413"/>
          <text x="50%" y="32" text-anchor="middle" fill="#FAF7F2" font-family="sans-serif" font-size="24" font-weight="bold">${escapeXml(ch.label)}</text>
        </svg>`
      );
      composites.push({
        input: labelSvg,
        left: i * tileW,
        top: tileH,
      });
    }

    const castSheet = await sharp({
      create: {
        width: sheetW,
        height: sheetH,
        channels: 4,
        background: { r: 250, g: 247, b: 242, alpha: 1 },
      },
    })
      .composite(composites)
      .png()
      .toBuffer();

    const names = slice.map((c) => c.label).join(', ');
    references.push({
      label: `Cast Sheet (${names})`,
      role: 'cast-sheet',
      buffer: castSheet,
      mimeType: 'image/png',
    });
    legend.push(
      `Reference Image ${references.length}: Cast Reference Sheet showing (left to right) ${names}`
    );
  }

  if (setting) {
    const normalizedSetting = await sharp(setting.buffer)
      .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer();
    references.push({
      label: setting.label,
      role: 'setting',
      buffer: normalizedSetting,
      mimeType: 'image/png',
    });
    legend.push(`Reference Image ${references.length}: Setting "${setting.label}"`);
  }

  return { references, legend };
}
