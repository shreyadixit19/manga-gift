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
  UserAccount,
} from '@/types/storybook';
import type {
  CreateProjectInput,
  ProjectRepository,
  UpdateProjectInput,
  UserWithPasswordHash,
} from './types';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  created_at: string;
}

interface ProjectRow {
  id: string;
  owner_id: string | null;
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
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        dedication TEXT NOT NULL DEFAULT '',
        art_style TEXT NOT NULL DEFAULT 'color-anime',
        reading_direction TEXT NOT NULL DEFAULT 'ltr',
        story_prompt TEXT NOT NULL DEFAULT '',
        panel_count_mode TEXT NOT NULL DEFAULT 'fixed',
        target_panel_count INTEGER NOT NULL DEFAULT 6,
        cover_image_url TEXT,
        phase TEXT NOT NULL DEFAULT 'characters',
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

      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_characters_project ON characters(project_id);
      CREATE INDEX IF NOT EXISTS idx_settings_project ON settings(project_id);
      CREATE INDEX IF NOT EXISTS idx_panels_project ON panels(project_id, order_index);
      CREATE INDEX IF NOT EXISTS idx_messages_project ON messages(project_id, created_at);
    `);

    // Safe forward migration for existing local databases created before owner_id existed
    const columns = this.db
      .prepare('PRAGMA table_info(projects)')
      .all() as unknown as Array<{ name: string }>;
    if (!columns.some((c) => c.name === 'owner_id')) {
      this.db.exec(
        'ALTER TABLE projects ADD COLUMN owner_id TEXT REFERENCES users(id) ON DELETE SET NULL'
      );
    }
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id)'
    );
  }

  close(): void {
    this.db.close();
  }

  // ---------- Users & Sessions ----------

  createUser(input: {
    email: string;
    displayName: string;
    passwordHash: string;
  }): UserAccount {
    const id = nanoid(12);
    const normalizedEmail = input.email.trim().toLowerCase();
    const displayName = input.displayName.trim() || normalizedEmail.split('@')[0];
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO users (id, email, display_name, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, normalizedEmail, displayName, input.passwordHash, now);

    return {
      id,
      email: normalizedEmail,
      displayName,
      createdAt: now,
    };
  }

  getUserByEmail(email: string): UserWithPasswordHash | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as unknown as UserRow | undefined;
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      passwordHash: row.password_hash,
      createdAt: row.created_at,
    };
  }

  getUserById(userId: string): UserAccount | null {
    const row = this.db
      .prepare('SELECT id, email, display_name, created_at FROM users WHERE id = ?')
      .get(userId) as unknown as Omit<UserRow, 'password_hash'> | undefined;
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      createdAt: row.created_at,
    };
  }

  createSession(userId: string, token: string, expiresAt: string): void {
    this.db
      .prepare(
        `INSERT INTO sessions (token, user_id, expires_at, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(token, userId, expiresAt, new Date().toISOString());
  }

  getSessionUser(token: string): UserAccount | null {
    const row = this.db
      .prepare(
        `SELECT u.id, u.email, u.display_name, u.created_at, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token) as unknown as
      | (Omit<UserRow, 'password_hash'> & { expires_at: string })
      | undefined;

    if (!row) return null;
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      this.deleteSession(token);
      return null;
    }

    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      createdAt: row.created_at,
    };
  }

  deleteSession(token: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }

  claimGuestProjects(userId: string, projectIds?: string[]): number {
    if (projectIds && projectIds.length > 0) {
      let claimed = 0;
      const stmt = this.db.prepare(
        'UPDATE projects SET owner_id = ? WHERE id = ? AND owner_id IS NULL'
      );
      for (const pid of projectIds) {
        const res = stmt.run(userId, pid);
        claimed += Number(res.changes);
      }
      return claimed;
    }
    const res = this.db
      .prepare('UPDATE projects SET owner_id = ? WHERE owner_id IS NULL')
      .run(userId);
    return Number(res.changes);
  }

  // ---------- Projects ----------

  private touchProject(projectId: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE projects SET updated_at = ? WHERE id = ?')
      .run(now, projectId);
  }

  listProjects(ownerId?: string | null): ProjectSummary[] {
    const baseSelect = `
      SELECT
        p.id,
        p.owner_id,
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
    `;

    type SummaryRow = {
      id: string;
      owner_id: string | null;
      title: string;
      art_style: string;
      phase: string;
      cover_image_url: string | null;
      updated_at: string;
      character_count: number;
      setting_count: number;
      panel_count: number;
      ready_panel_count: number;
    };

    const rows = (
      ownerId
        ? this.db
            .prepare(`${baseSelect} WHERE p.owner_id = ? ORDER BY p.updated_at DESC`)
            .all(ownerId)
        : ownerId === null
        ? this.db
            .prepare(`${baseSelect} WHERE p.owner_id IS NULL ORDER BY p.updated_at DESC`)
            .all()
        : this.db
            .prepare(`${baseSelect} ORDER BY p.updated_at DESC`)
            .all()
    ) as unknown as SummaryRow[];

    return rows.map((r) => ({
      id: r.id,
      ownerId: r.owner_id ?? null,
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
    const ownerId = input.ownerId ?? null;
    const title = input.title?.trim() || 'Untitled Manga Gift';
    const dedication = input.dedication?.trim() || '';
    const artStyle: ArtStyle = input.artStyle ?? 'color-anime';
    const readingDirection: ReadingDirection = input.readingDirection ?? 'ltr';

    this.db
      .prepare(
        `INSERT INTO projects (
          id, owner_id, title, dedication, art_style, reading_direction,
          story_prompt, panel_count_mode, target_panel_count,
          cover_image_url, phase, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, '', 'fixed', 6, NULL, 'characters', ?, ?)`
      )
      .run(id, ownerId, title, dedication, artStyle, readingDirection, now, now);

    const welcomeMsg: ChatMessage = {
      id: nanoid(10),
      projectId: id,
      role: 'assistant',
      content:
        "Hi! I'm your **Manga Director** — I'll walk you step-by-step through creating a vibrant, full-color animated manga storybook, or you can ask me anything freeform along the way.\n\nLet's start with your **characters**! Upload as many of your own photos as you want (I'll turn non-animated photos into colorful, high-resolution animated anime versions with a Retry button) or pick from pre-existing characters.",
      widgetType: 'style-picker',
      widgetPayload: { artStyle },
      quickActions: [],
      createdAt: now,
    };

    this.addMessage(welcomeMsg);

    return this.getProject(id)!;
  }

  getProject(projectId: string): StorybookProject | null {
    const row = this.db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .get(projectId) as unknown as ProjectRow | undefined;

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
      ownerId: row.owner_id ?? null,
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
          owner_id = ?,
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
        patch.ownerId !== undefined ? patch.ownerId : existing.ownerId,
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
    return Number(res.changes) > 0;
  }

  // ---------- Characters & Settings ----------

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
      .get(charId, projectId) as unknown as CharacterRow | undefined;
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
    if (Number(res.changes) > 0) this.touchProject(projectId);
    return Number(res.changes) > 0;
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
      .get(settingId, projectId) as unknown as SettingRow | undefined;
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
    if (Number(res.changes) > 0) this.touchProject(projectId);
    return Number(res.changes) > 0;
  }

  // ---------- Panels & Messages ----------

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
      .get(panelId, projectId) as unknown as PanelRow | undefined;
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
