import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SqliteProjectRepository } from '@/lib/storage/sqlite-repository';

describe('SqliteProjectRepository', () => {
  let tmpDir: string;
  let repo: SqliteProjectRepository;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-gift-db-'));
    repo = new SqliteProjectRepository(path.join(tmpDir, 'test.db'));
  });

  afterEach(() => {
    repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates a project seeded with Manga Director onboarding messages', () => {
    const project = repo.createProject({
      title: 'Birthday Adventure',
      artStyle: 'color-anime',
    });

    expect(project.title).toBe('Birthday Adventure');
    expect(project.artStyle).toBe('color-anime');
    expect(project.messages.length).toBe(2);
    expect(project.messages[0].widgetType).toBe('style-picker');
    expect(project.messages[1].widgetType).toBe('character-uploader');
  });

  it('persists characters with retry history, settings, panels, and speech bubbles', () => {
    const project = repo.createProject({ title: 'Keepsake' });

    repo.addCharacter({
      id: 'char-1',
      projectId: project.id,
      label: 'Maya',
      notes: 'red scarf',
      originalImageUrl: '/api/assets/p/characters/orig.png',
      isOriginalAnimated: false,
      useOriginalAsCanonical: false,
      activeImageUrl: '/api/assets/p/characters/v1.png',
      retryHistoryUrls: ['/api/assets/p/characters/v1.png'],
      visualBible: 'Warm anime portrait with red scarf',
      status: 'ready',
      createdAt: new Date().toISOString(),
    });

    const retried = repo.updateCharacter(project.id, 'char-1', {
      activeImageUrl: '/api/assets/p/characters/v2.png',
      retryHistoryUrls: [
        '/api/assets/p/characters/v1.png',
        '/api/assets/p/characters/v2.png',
      ],
    });
    expect(retried?.retryHistoryUrls).toHaveLength(2);

    repo.addSetting({
      id: 'set-1',
      projectId: project.id,
      label: 'Kyoto Cafe',
      notes: 'rainy evening',
      originalImageUrl: '/api/assets/p/settings/orig.png',
      useOriginalAsCanonical: true,
      activeImageUrl: '/api/assets/p/settings/orig.png',
      retryHistoryUrls: [],
      visualSummary: 'Cozy wooden cafe',
      status: 'ready',
      createdAt: new Date().toISOString(),
    });

    repo.replacePanels(project.id, [
      {
        id: 'panel-1',
        projectId: project.id,
        orderIndex: 0,
        sceneDescription: 'Maya enters Kyoto Cafe',
        cameraNote: 'Wide shot',
        characterIds: ['char-1'],
        settingId: 'set-1',
        imageUrl: null,
        bubbles: [
          {
            id: 'b-1',
            speakerCharacterId: 'char-1',
            speakerLabel: 'Maya',
            bubbleType: 'speech',
            text: 'Smells like fresh matcha!',
            anchorX: 30,
            anchorY: 20,
            tailTargetX: 38,
            tailTargetY: 45,
          },
        ],
        status: 'draft',
      },
    ]);

    repo.updatePanelBubbles(project.id, 'panel-1', [
      {
        id: 'b-1',
        speakerCharacterId: 'char-1',
        speakerLabel: 'Maya',
        bubbleType: 'shout',
        text: 'Best cafe ever!',
        anchorX: 40,
        anchorY: 18,
        tailTargetX: 46,
        tailTargetY: 42,
      },
    ]);

    const loaded = repo.getProject(project.id)!;
    expect(loaded.characters).toHaveLength(1);
    expect(loaded.settings).toHaveLength(1);
    expect(loaded.panels).toHaveLength(1);
    expect(loaded.panels[0].bubbles[0].bubbleType).toBe('shout');
    expect(loaded.panels[0].bubbles[0].text).toBe('Best cafe ever!');

    const list = repo.listProjects();
    expect(list[0].characterCount).toBe(1);
    expect(list[0].settingCount).toBe(1);
    expect(list[0].panelCount).toBe(1);

    expect(repo.deleteProject(project.id)).toBe(true);
    expect(repo.getProject(project.id)).toBeNull();
  });
});
