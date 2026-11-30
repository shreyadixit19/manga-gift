import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  generateSinglePanel,
  handleDirectorChatTurn,
  runCharacterMangafy,
  runSettingStylize,
} from '@/lib/ai/director';
import { MockAIProvider } from '@/lib/ai/mock-provider';
import { LocalBlobStorage } from '@/lib/storage/local-blob-storage';
import { SqliteProjectRepository } from '@/lib/storage/sqlite-repository';

async function makePhotoBuffer(): Promise<Buffer> {
  return sharp({
    create: {
      width: 256,
      height: 256,
      channels: 4,
      background: { r: 210, g: 180, b: 150, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

describe('End-to-end Guided Director & Generation Flow (MockAIProvider)', () => {
  let tmpDir: string;
  let repo: SqliteProjectRepository;
  let blob: LocalBlobStorage;
  let ai: MockAIProvider;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-gift-e2e-'));
    repo = new SqliteProjectRepository(path.join(tmpDir, 'e2e.db'));
    blob = new LocalBlobStorage(tmpDir);
    ai = new MockAIProvider();
  });

  afterEach(() => {
    repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('runs the full guided + freeform chatbot workflow from character upload to storybook panels', async () => {
    const project = repo.createProject({ artStyle: 'bw-manga' });
    const photo = await makePhotoBuffer();

    // 1. Upload non-animated character -> detect + manga-fy v1
    const origChar = await blob.saveBuffer({
      projectId: project.id,
      category: 'characters',
      filename: 'c1-orig.png',
      buffer: photo,
      mimeType: 'image/png',
    });

    const inspection = await ai.inspectCharacterImage({
      buffer: photo,
      mimeType: 'image/png',
    });
    expect(inspection.isAnimated).toBe(false);

    repo.addCharacter({
      id: 'c1',
      projectId: project.id,
      label: 'Maya',
      notes: 'warm smile',
      originalImageUrl: origChar.publicUrl,
      isOriginalAnimated: false,
      useOriginalAsCanonical: false,
      activeImageUrl: origChar.publicUrl,
      retryHistoryUrls: [],
      visualBible: '',
      status: 'converting',
      createdAt: new Date().toISOString(),
    });

    const v1 = await runCharacterMangafy({
      repo,
      blob,
      ai,
      projectId: project.id,
      charId: 'c1',
    });
    expect(v1.retryHistoryUrls).toHaveLength(1);
    expect(v1.activeImageUrl).toContain('manga-v1');

    // 2. Freeform chat: retry Maya with glasses + switch to color anime + 4 panels
    const retryTurn = await handleDirectorChatTurn({
      repo,
      blob,
      ai,
      projectId: project.id,
      userText: 'Switch to full-color anime, make it 4 panels, and retry Maya with round glasses',
    });
    expect(retryTurn.project.artStyle).toBe('color-anime');
    expect(retryTurn.project.targetPanelCount).toBe(4);
    expect(retryTurn.project.characters[0].retryHistoryUrls).toHaveLength(2);

    // 3. Upload setting + optional stylize
    const origSetting = await blob.saveBuffer({
      projectId: project.id,
      category: 'settings',
      filename: 's1-orig.png',
      buffer: photo,
      mimeType: 'image/png',
    });
    repo.addSetting({
      id: 's1',
      projectId: project.id,
      label: 'Rainy Cafe',
      notes: 'warm lights',
      originalImageUrl: origSetting.publicUrl,
      useOriginalAsCanonical: true,
      activeImageUrl: origSetting.publicUrl,
      retryHistoryUrls: [],
      visualSummary: 'Rainy Cafe',
      status: 'ready',
      createdAt: new Date().toISOString(),
    });

    const stylizedSetting = await runSettingStylize({
      repo,
      blob,
      ai,
      projectId: project.id,
      settingId: 's1',
    });
    expect(stylizedSetting.useOriginalAsCanonical).toBe(false);
    expect(stylizedSetting.retryHistoryUrls).toHaveLength(1);

    // 4. Freeform chat: describe story -> automatically drafts 4-panel storyboard
    const storyTurn = await handleDirectorChatTurn({
      repo,
      blob,
      ai,
      projectId: project.id,
      userText:
        'Maya surprises her best friend at Rainy Cafe with a hand-drawn comic book on a stormy afternoon.',
    });
    expect(storyTurn.project.panels).toHaveLength(4);
    expect(storyTurn.assistantMessage.widgetType).toBe('storyboard-editor');

    // 5. Freeform chat: edit Panel 2 speech bubble
    const editBubbleTurn = await handleDirectorChatTurn({
      repo,
      blob,
      ai,
      projectId: project.id,
      userText: 'Change panel 2 bubble to say "Wait for me in the rain!"',
    });
    expect(editBubbleTurn.project.panels[1].bubbles[0].text).toBe(
      'Wait for me in the rain!'
    );

    // 6. Generate panel 1 & verify image + positioned SVG speech bubbles
    const generated = await generateSinglePanel({
      repo,
      blob,
      ai,
      projectId: project.id,
      panelId: editBubbleTurn.project.panels[0].id,
    });
    expect(generated.status).toBe('ready');
    expect(generated.imageUrl).toContain('/api/assets/');
    expect(generated.bubbles.length).toBeGreaterThan(0);

    const savedImg = await blob.readBufferFromPublicUrl(generated.imageUrl!);
    expect(savedImg?.buffer.length).toBeGreaterThan(100);
  });
});
