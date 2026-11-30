export type ArtStyle = 'color-anime' | 'bw-manga';
export type ReadingDirection = 'ltr' | 'rtl';
export type ReaderLayout = 'storybook' | 'manga-grid';
export type BubbleType = 'speech' | 'thought' | 'shout' | 'narration';

export interface UserAccount {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export type DirectorPhase =
  | 'welcome'
  | 'characters'
  | 'settings'
  | 'story'
  | 'storyboard'
  | 'generating'
  | 'ready';

export type ChatWidgetType =
  | 'style-picker'
  | 'character-uploader'
  | 'character-preview'
  | 'setting-uploader'
  | 'setting-preview'
  | 'story-composer'
  | 'storyboard-editor'
  | 'generation-progress'
  | 'storybook-ready';

export interface QuickAction {
  label: string;
  prompt?: string;
  action?:
    | 'open-character-upload'
    | 'open-setting-upload'
    | 'generate-storybook'
    | 'open-reader';
  variant?: 'primary' | 'secondary';
}

export interface ChatMessage {
  id: string;
  projectId: string;
  role: 'assistant' | 'user' | 'system';
  content: string;
  widgetType?: ChatWidgetType | null;
  widgetPayload?: Record<string, unknown> | null;
  quickActions?: QuickAction[];
  createdAt: string;
}

export interface SpeechBubble {
  id: string;
  speakerCharacterId: string | null;
  speakerLabel?: string;
  bubbleType: BubbleType;
  text: string;
  /** Normalized 0..100 horizontal center of bubble */
  anchorX: number;
  /** Normalized 0..100 vertical center of bubble */
  anchorY: number;
  /** Normalized 0..100 horizontal tip of speech tail */
  tailTargetX: number;
  /** Normalized 0..100 vertical tip of speech tail */
  tailTargetY: number;
}

export interface CharacterAsset {
  id: string;
  projectId: string;
  label: string;
  notes: string;
  originalImageUrl: string;
  isOriginalAnimated: boolean;
  useOriginalAsCanonical: boolean;
  activeImageUrl: string;
  retryHistoryUrls: string[];
  visualBible: string;
  status: 'converting' | 'ready' | 'error';
  createdAt: string;
}

export interface SettingAsset {
  id: string;
  projectId: string;
  label: string;
  notes: string;
  originalImageUrl: string;
  useOriginalAsCanonical: boolean;
  activeImageUrl: string;
  retryHistoryUrls: string[];
  visualSummary: string;
  status: 'converting' | 'ready' | 'error';
  createdAt: string;
}

export interface PanelItem {
  id: string;
  projectId: string;
  orderIndex: number;
  sceneDescription: string;
  cameraNote: string;
  characterIds: string[];
  settingId: string | null;
  imageUrl: string | null;
  bubbles: SpeechBubble[];
  status: 'draft' | 'generating' | 'ready' | 'error';
  errorMessage?: string | null;
}

export interface StorybookProject {
  id: string;
  ownerId: string | null;
  title: string;
  dedication: string;
  artStyle: ArtStyle;
  readingDirection: ReadingDirection;
  storyPrompt: string;
  panelCountMode: 'fixed' | 'auto';
  targetPanelCount: number;
  coverImageUrl: string | null;
  phase: DirectorPhase;
  characters: CharacterAsset[];
  settings: SettingAsset[];
  panels: PanelItem[];
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  ownerId: string | null;
  title: string;
  artStyle: ArtStyle;
  phase: DirectorPhase;
  coverImageUrl: string | null;
  characterCount: number;
  settingCount: number;
  panelCount: number;
  readyPanelCount: number;
  updatedAt: string;
}

export type AIMode = 'gemini' | 'mock';
