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

export interface CreateProjectInput {
  title?: string;
  dedication?: string;
  artStyle?: ArtStyle;
  readingDirection?: ReadingDirection;
}

export interface UpdateProjectInput {
  title?: string;
  dedication?: string;
  artStyle?: ArtStyle;
  readingDirection?: ReadingDirection;
  storyPrompt?: string;
  panelCountMode?: 'fixed' | 'auto';
  targetPanelCount?: number;
  coverImageUrl?: string | null;
  phase?: DirectorPhase;
}

export interface ProjectRepository {
  listProjects(): ProjectSummary[];
  createProject(input?: CreateProjectInput): StorybookProject;
  getProject(projectId: string): StorybookProject | null;
  updateProject(projectId: string, patch: UpdateProjectInput): StorybookProject | null;
  deleteProject(projectId: string): boolean;

  addCharacter(character: CharacterAsset): CharacterAsset;
  updateCharacter(
    projectId: string,
    charId: string,
    patch: Partial<Omit<CharacterAsset, 'id' | 'projectId' | 'createdAt'>>
  ): CharacterAsset | null;
  deleteCharacter(projectId: string, charId: string): boolean;

  addSetting(setting: SettingAsset): SettingAsset;
  updateSetting(
    projectId: string,
    settingId: string,
    patch: Partial<Omit<SettingAsset, 'id' | 'projectId' | 'createdAt'>>
  ): SettingAsset | null;
  deleteSetting(projectId: string, settingId: string): boolean;

  replacePanels(projectId: string, panels: PanelItem[]): PanelItem[];
  updatePanel(
    projectId: string,
    panelId: string,
    patch: Partial<Omit<PanelItem, 'id' | 'projectId'>>
  ): PanelItem | null;
  updatePanelBubbles(
    projectId: string,
    panelId: string,
    bubbles: SpeechBubble[]
  ): PanelItem | null;

  addMessage(message: ChatMessage): ChatMessage;
}

export interface StoredBlob {
  relativePath: string;
  publicUrl: string;
  mimeType: string;
}

export interface BlobStorage {
  saveBuffer(params: {
    projectId: string;
    category: 'characters' | 'settings' | 'panels' | 'covers';
    filename: string;
    buffer: Buffer;
    mimeType: string;
  }): Promise<StoredBlob>;
  readBuffer(relativePath: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  readBufferFromPublicUrl(publicUrl: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  deleteProjectAssets(projectId: string): Promise<void>;
}
