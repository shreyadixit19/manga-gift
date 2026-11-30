import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { nanoid } from 'nanoid';
import type {
  ArtStyle,
  CharacterAsset,
  ChatMessage,
  DirectorPhase,
  PanelItem,
  ProjectSummary,
  ReadingDirection,
  SettingAsset,
  SpeechBubble,
  StorybookProject,
} from '@/types/storybook';
import type {
  CreateProjectInput,
  ProjectRepository,
  UpdateProjectInput,
} from './types';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface ProjectRow {
  id: string;
  title: string;
  dedication: string;
  art_style: string;
  reading_direction: string;
  story_prompt: string;
  panel_count_mode: string;
  target_panel_count: number;
  cover_image_url: string | null;
  phase: string;
  created_at: string;
  updated_at: string;
}

interface CharacterRow {
  id: string;
  project_id: string;
  label: string;
  notes: string;
  original_image_url: string;
  is_original_animated: number;
  use_original_as_canonical: number;
  active_image_url: string;
  retry_history_urls: string;
  visual_bible: string;
  status: string;
  created_at: string;
}

interface SettingRow {
  id: string;
  project_id: string;
  label: string;
  notes: string;
  original_image_url: string;
  use_original_as_canonical: number;
  active_image_url: string;
  retry_history_urls: string;
  visual_summary: string;
  status: string;
  created_at: string;
}

interface PanelRow {
  id: string;
  project_id: string;
  order_index: number;
  scene_description: string;
  camera_note: string;
  character_ids: string;
  setting_id: string | null;
  image_url: string | null;
  bubbles_json: string;
  status: string;
  error_message: string | null;
}

interface MessageRow {
  id: string;
  project_id: string;
  role: string;
  content: string;
  widget_type: string | null;
  widget_payload: string | null;
  quick_actions: string | null;
  created_at: string;
}

export class SqliteProjectRepository implements ProjectRepository {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        dedication TEXT NOT NULL DEFAULT '',
        art_style TEXT NOT NULL DEFAULT 'bw-manga',
        reading_direction TEXT NOT NULL DEFAULT 'ltr',
        story_prompt TEXT NOT NULL DEFAULT '',
        panel_count_mode TEXT NOT NULL DEFAULT 'fixed',
        target_panel_count INTEGER NOT NULL DEFAULT 6,
        cover_image_url TEXT,
        phase TEXT NOT NULL DEFAULT 'welcome',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        original_image_url TEXT NOT NULL,
        is_original_animated INTEGER NOT NULL DEFAULT 0,
        use_original_as_canonical INTEGER NOT NULL DEFAULT 0,
        active_image_url TEXT NOT NULL,
        retry_history_urls TEXT NOT NULL DEFAULT '[]',
        visual_bible TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'ready',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        original_image_url TEXT NOT NULL,
        use_original_as_canonical INTEGER NOT NULL DEFAULT 1,
        active_image_url TEXT NOT NULL,
        retry_history_urls TEXT NOT NULL DEFAULT '[]',
        visual_summary TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'ready',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS panels (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        order_index INTEGER NOT NULL,
        scene_description TEXT NOT NULL,
        camera_note TEXT NOT NULL DEFAULT '',
        character_ids TEXT NOT NULL DEFAULT '[]',
        setting_id TEXT,
        image_url TEXT,
        bubbles_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'draft',
        error_message TEXT
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        widget_type TEXT,
        widget_payload TEXT,
        quick_actions TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_characters_project ON characters(project_id);
      CREATE INDEX IF NOT EXISTS idx_settings_project ON settings(project_id);
      CREATE INDEX IF NOT EXISTS idx_panels_project ON panels(project_id, order_index);
      CREATE INDEX IF NOT EXISTS idx_messages_project ON messages(project_id, created_at);
    `);
  }

  close(): void {
    this.db.close();
  }

  private touchProject(projectId: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE projects SET updated_at = ? WHERE id = ?')
      .run(now, projectId);
  }

  listProjects(): ProjectSummary[] {
    const rows = this.db
      .prepare(
        `
        SELECT
          p.id,
          p.title,
          p.art_style,
          p.phase,
          p.cover_image_url,
          p.updated_at,
          (SELECT COUNT(*) FROM characters c WHERE c.project_id = p.id) AS character_count,
          (SELECT COUNT(*) FROM settings s WHERE s.project_id = p.id) AS setting_count,
          (SELECT COUNT(*) FROM panels pn WHERE pn.project_id = p.id) AS panel_count,
          (SELECT COUNT(*) FROM panels pn WHERE pn.project_id = p.id AND pn.status = 'ready') AS ready_panel_count
        FROM projects p
        ORDER BY p.updated_at DESC
        `
      )
      .all() as Array<{
      id: string;
      title: string;
      art_style: string;
      phase: string;
      cover_image_url: string | null;
      updated_at: string;
      character_count: number;
      setting_count: number;
      panel_count: number;
      ready_panel_count: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      artStyle: r.art_style as ArtStyle,
      phase: r.phase as DirectorPhase,
      coverImageUrl: r.cover_image_url,
      characterCount: r.character_count,
      settingCount: r.setting_count,
      panelCount: r.panel_count,
      readyPanelCount: r.ready_panel_count,
      updatedAt: r.updated_at,
    }));
  }

  createProject(input: CreateProjectInput = {}): StorybookProject {
    const id = nanoid(10);
    const now = new Date().toISOString();
    const title = input.title?.trim() || 'Untitled Manga Gift';
    const dedication = input.dedication?.trim() || '';
    const artStyle: ArtStyle = input.artStyle ?? 'bw-manga';
    const readingDirection: ReadingDirection = input.readingDirection ?? 'ltr';

    this.db
      .prepare(
        `INSERT INTO projects (
          id, title, dedication, art_style, reading_direction,
          story_prompt, panel_count_mode, target_panel_count,
          cover_image_url, phase, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, '', 'fixed', 6, NULL, 'characters', ?, ?)`
      )
      .run(id, title, dedication, artStyle, readingDirection, now, now);

    // Seed welcoming Manga Director conversation with style picker & character upload prompt
    const welcomeMsg: ChatMessage = {
      id: nanoid(10),
      projectId: id,
      role: 'assistant',
      content:
        "Welcome to your Manga Gift studio! I'm your Manga Director — I'll walk you step-by-step through adding your characters, settings, and story, or you can ask me to change anything freeform along the way.\n\nFirst, pick your book's visual style and upload your first character. If a character photo isn't animated yet, we'll automatically turn them into a consistent animated manga character (with a Retry button if you want another take).",
      widgetType: 'style-picker',
      widgetPayload: { artStyle },
      quickActions: [
        {
          label: 'Upload a Character',
          action: 'open-character-upload',
          variant: 'primary',
        },
        {
          label: 'Skip to Settings',
          prompt: "Let's add a setting first.",
          variant: 'secondary',
        },
      ],
      createdAt: now,
    };

    const uploaderMsg: ChatMessage = {
      id: nanoid(10),
      projectId: id,
      role: 'assistant',
      content: 'Ready to meet your cast? Upload a photo and give your character a name below.',
      widgetType: 'character-uploader',
      widgetPayload: {},
      quickActions: [],
      createdAt: new Date(Date.now() + 10).toISOString(),
    };

    this.addMessage(welcomeMsg);
    this.addMessage(uploaderMsg);

    return this.getProject(id)!;
  }

  getProject(projectId: string): StorybookProject | null {
    const row = this.db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .get(projectId) as ProjectRow | undefined;

    if (!row) return null;

    const characters = (
      this.db
        .prepare('SELECT * FROM characters WHERE project_id = ? ORDER BY created_at ASC')
        .all(projectId) as unknown as CharacterRow[]
    ).map(this.mapCharacter);

    const settings = (
      this.db
        .prepare('SELECT * FROM settings WHERE project_id = ? ORDER BY created_at ASC')
        .all(projectId) as unknown as SettingRow[]
    ).map(this.mapSetting);

    const panels = (
      this.db
        .prepare('SELECT * FROM panels WHERE project_id = ? ORDER BY order_index ASC')
        .all(projectId) as unknown as PanelRow[]
    ).map(this.mapPanel);

    const messages = (
      this.db
        .prepare('SELECT * FROM messages WHERE project_id = ? ORDER BY created_at ASC')
        .all(projectId) as unknown as MessageRow[]
    ).map(this.mapMessage);

    return {
      id: row.id,
      title: row.title,
      dedication: row.dedication,
      artStyle: row.art_style as ArtStyle,
      readingDirection: row.reading_direction as ReadingDirection,
      storyPrompt: row.story_prompt,
      panelCountMode: row.panel_count_mode === 'auto' ? 'auto' : 'fixed',
      targetPanelCount: row.target_panel_count,
      coverImageUrl: row.cover_image_url,
      phase: row.phase as DirectorPhase,
      characters,
      settings,
      panels,
      messages,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  updateProject(projectId: string, patch: UpdateProjectInput): StorybookProject | null {
    const existing = this.getProject(projectId);
    if (!existing) return null;

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE projects SET
          title = ?,
          dedication = ?,
          art_style = ?,
          reading_direction = ?,
          story_prompt = ?,
          panel_count_mode = ?,
          target_panel_count = ?,
          cover_image_url = ?,
          phase = ?,
          updated_at = ?
        WHERE id = ?`
      )
      .run(
        patch.title !== undefined ? patch.title : existing.title,
        patch.dedication !== undefined ? patch.dedication : existing.dedication,
        patch.artStyle !== undefined ? patch.artStyle : existing.artStyle,
        patch.readingDirection !== undefined
          ? patch.readingDirection
          : existing.readingDirection,
        patch.storyPrompt !== undefined ? patch.storyPrompt : existing.storyPrompt,
        patch.panelCountMode !== undefined ? patch.panelCountMode : existing.panelCountMode,
        patch.targetPanelCount !== undefined
          ? patch.targetPanelCount
          : existing.targetPanelCount,
        patch.coverImageUrl !== undefined ? patch.coverImageUrl : existing.coverImageUrl,
        patch.phase !== undefined ? patch.phase : existing.phase,
        now,
        projectId
      );

    return this.getProject(projectId);
  }

  deleteProject(projectId: string): boolean {
    const res = this.db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    return res.changes > 0;
  }

  addCharacter(character: CharacterAsset): CharacterAsset {
    this.db
      .prepare(
        `INSERT INTO characters (
          id, project_id, label, notes, original_image_url,
          is_original_animated, use_original_as_canonical,
          active_image_url, retry_history_urls, visual_bible, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        character.id,
        character.projectId,
        character.label,
        character.notes,
        character.originalImageUrl,
        character.isOriginalAnimated ? 1 : 0,
        character.useOriginalAsCanonical ? 1 : 0,
        character.activeImageUrl,
        JSON.stringify(character.retryHistoryUrls),
        character.visualBible,
        character.status,
        character.createdAt
      );
    this.touchProject(character.projectId);
    return character;
  }

  updateCharacter(
    projectId: string,
    charId: string,
    patch: Partial<Omit<CharacterAsset, 'id' | 'projectId' | 'createdAt'>>
  ): CharacterAsset | null {
    const row = this.db
      .prepare('SELECT * FROM characters WHERE id = ? AND project_id = ?')
      .get(charId, projectId) as CharacterRow | undefined;
    if (!row) return null;

    const current = this.mapCharacter(row);
    const next: CharacterAsset = {
      ...current,
      ...patch,
    };

    this.db
      .prepare(
        `UPDATE characters SET
          label = ?,
          notes = ?,
          original_image_url = ?,
          is_original_animated = ?,
          use_original_as_canonical = ?,
          active_image_url = ?,
          retry_history_urls = ?,
          visual_bible = ?,
          status = ?
        WHERE id = ? AND project_id = ?`
      )
      .run(
        next.label,
        next.notes,
        next.originalImageUrl,
        next.isOriginalAnimated ? 1 : 0,
        next.useOriginalAsCanonical ? 1 : 0,
        next.activeImageUrl,
        JSON.stringify(next.retryHistoryUrls),
        next.visualBible,
        next.status,
        charId,
        projectId
      );
    this.touchProject(projectId);
    return next;
  }

  deleteCharacter(projectId: string, charId: string): boolean {
    const res = this.db
      .prepare('DELETE FROM characters WHERE id = ? AND project_id = ?')
      .run(charId, projectId);
    if (res.changes > 0) this.touchProject(projectId);
    return res.changes > 0;
  }

  addSetting(setting: SettingAsset): SettingAsset {
    this.db
      .prepare(
        `INSERT INTO settings (
          id, project_id, label, notes, original_image_url,
          use_original_as_canonical, active_image_url, retry_history_urls,
          visual_summary, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        setting.id,
        setting.projectId,
        setting.label,
        setting.notes,
        setting.originalImageUrl,
        setting.useOriginalAsCanonical ? 1 : 0,
        setting.activeImageUrl,
        JSON.stringify(setting.retryHistoryUrls),
        setting.visualSummary,
        setting.status,
        setting.createdAt
      );
    this.touchProject(setting.projectId);
    return setting;
  }

  updateSetting(
    projectId: string,
    settingId: string,
    patch: Partial<Omit<SettingAsset, 'id' | 'projectId' | 'createdAt'>>
  ): SettingAsset | null {
    const row = this.db
      .prepare('SELECT * FROM settings WHERE id = ? AND project_id = ?')
      .get(settingId, projectId) as SettingRow | undefined;
    if (!row) return null;

    const current = this.mapSetting(row);
    const next: SettingAsset = { ...current, ...patch };

    this.db
      .prepare(
        `UPDATE settings SET
          label = ?,
          notes = ?,
          original_image_url = ?,
          use_original_as_canonical = ?,
          active_image_url = ?,
          retry_history_urls = ?,
          visual_summary = ?,
          status = ?
        WHERE id = ? AND project_id = ?`
      )
      .run(
        next.label,
        next.notes,
        next.originalImageUrl,
        next.useOriginalAsCanonical ? 1 : 0,
        next.activeImageUrl,
        JSON.stringify(next.retryHistoryUrls),
        next.visualSummary,
        next.status,
        settingId,
        projectId
      );
    this.touchProject(projectId);
    return next;
  }

  deleteSetting(projectId: string, settingId: string): boolean {
    const res = this.db
      .prepare('DELETE FROM settings WHERE id = ? AND project_id = ?')
      .run(settingId, projectId);
    if (res.changes > 0) this.touchProject(projectId);
    return res.changes > 0;
  }

  replacePanels(projectId: string, panels: PanelItem[]): PanelItem[] {
    this.db.exec('BEGIN');
    try {
      this.db.prepare('DELETE FROM panels WHERE project_id = ?').run(projectId);
      const stmt = this.db.prepare(
        `INSERT INTO panels (
          id, project_id, order_index, scene_description, camera_note,
          character_ids, setting_id, image_url, bubbles_json, status, error_message
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      panels.forEach((p, idx) => {
        stmt.run(
          p.id,
          projectId,
          idx,
          p.sceneDescription,
          p.cameraNote ?? '',
          JSON.stringify(p.characterIds ?? []),
          p.settingId ?? null,
          p.imageUrl ?? null,
          JSON.stringify(p.bubbles ?? []),
          p.status ?? 'draft',
          p.errorMessage ?? null
        );
      });
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    this.touchProject(projectId);
    return panels.map((p, idx) => ({ ...p, orderIndex: idx }));
  }

  updatePanel(
    projectId: string,
    panelId: string,
    patch: Partial<Omit<PanelItem, 'id' | 'projectId'>>
  ): PanelItem | null {
    const row = this.db
      .prepare('SELECT * FROM panels WHERE id = ? AND project_id = ?')
      .get(panelId, projectId) as PanelRow | undefined;
    if (!row) return null;

    const current = this.mapPanel(row);
    const next: PanelItem = { ...current, ...patch };

    this.db
      .prepare(
        `UPDATE panels SET
          order_index = ?,
          scene_description = ?,
          camera_note = ?,
          character_ids = ?,
          setting_id = ?,
          image_url = ?,
          bubbles_json = ?,
          status = ?,
          error_message = ?
        WHERE id = ? AND project_id = ?`
      )
      .run(
        next.orderIndex,
        next.sceneDescription,
        next.cameraNote,
        JSON.stringify(next.characterIds),
        next.settingId,
        next.imageUrl,
        JSON.stringify(next.bubbles),
        next.status,
        next.errorMessage ?? null,
        panelId,
        projectId
      );
    this.touchProject(projectId);
    return next;
  }

  updatePanelBubbles(
    projectId: string,
    panelId: string,
    bubbles: SpeechBubble[]
  ): PanelItem | null {
    return this.updatePanel(projectId, panelId, { bubbles });
  }

  addMessage(message: ChatMessage): ChatMessage {
    this.db
      .prepare(
        `INSERT INTO messages (
          id, project_id, role, content, widget_type, widget_payload, quick_actions, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        message.id,
        message.projectId,
        message.role,
        message.content,
        message.widgetType ?? null,
        message.widgetPayload ? JSON.stringify(message.widgetPayload) : null,
        message.quickActions ? JSON.stringify(message.quickActions) : null,
        message.createdAt
      );
    this.touchProject(message.projectId);
    return message;
  }

  private mapCharacter = (r: CharacterRow): CharacterAsset => ({
    id: r.id,
    projectId: r.project_id,
    label: r.label,
    notes: r.notes,
    originalImageUrl: r.original_image_url,
    isOriginalAnimated: Boolean(r.is_original_animated),
    useOriginalAsCanonical: Boolean(r.use_original_as_canonical),
    activeImageUrl: r.active_image_url,
    retryHistoryUrls: safeJsonParse<string[]>(r.retry_history_urls, []),
    visualBible: r.visual_bible,
    status: r.status as CharacterAsset['status'],
    createdAt: r.created_at,
  });

  private mapSetting = (r: SettingRow): SettingAsset => ({
    id: r.id,
    projectId: r.project_id,
    label: r.label,
    notes: r.notes,
    originalImageUrl: r.original_image_url,
    useOriginalAsCanonical: Boolean(r.use_original_as_canonical),
    activeImageUrl: r.active_image_url,
    retryHistoryUrls: safeJsonParse<string[]>(r.retry_history_urls, []),
    visualSummary: r.visual_summary,
    status: r.status as SettingAsset['status'],
    createdAt: r.created_at,
  });

  private mapPanel = (r: PanelRow): PanelItem => ({
    id: r.id,
    projectId: r.project_id,
    orderIndex: r.order_index,
    sceneDescription: r.scene_description,
    cameraNote: r.camera_note,
    characterIds: safeJsonParse<string[]>(r.character_ids, []),
    settingId: r.setting_id,
    imageUrl: r.image_url,
    bubbles: safeJsonParse<SpeechBubble[]>(r.bubbles_json, []),
    status: r.status as PanelItem['status'],
    errorMessage: r.error_message,
  });

  private mapMessage = (r: MessageRow): ChatMessage => ({
    id: r.id,
    projectId: r.project_id,
    role: r.role as ChatMessage['role'],
    content: r.content,
    widgetType: (r.widget_type as ChatMessage['widgetType']) ?? null,
    widgetPayload: safeJsonParse<Record<string, unknown> | null>(
      r.widget_payload,
      null
    ),
    quickActions: safeJsonParse(r.quick_actions, []),
    createdAt: r.created_at,
  });
}
