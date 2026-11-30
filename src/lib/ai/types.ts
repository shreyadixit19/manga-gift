import type {
  AIMode,
  ArtStyle,
  BubbleType,
  CharacterAsset,
  ChatWidgetType,
  DirectorPhase,
  PanelItem,
  QuickAction,
  SettingAsset,
  SpeechBubble,
  StorybookProject,
} from '@/types/storybook';

export interface ImageInput {
  buffer: Buffer;
  mimeType: string;
}

export interface CharacterInspectionResult {
  isAnimated: boolean;
  reason: string;
  appearanceNotes: string;
}

export interface MangafyCharacterResult {
  imageBuffer: Buffer;
  mimeType: string;
  visualBible: string;
}

export interface StylizeSettingResult {
  imageBuffer: Buffer;
  mimeType: string;
  visualSummary: string;
}

export interface DraftBubbleSpec {
  speakerLabel: string | null;
  bubbleType: BubbleType;
  text: string;
}

export interface DraftPanelSpec {
  sceneDescription: string;
  cameraNote: string;
  characterLabels: string[];
  settingLabel: string | null;
  bubbles: DraftBubbleSpec[];
}

export interface StoryboardDraftResult {
  title: string;
  panels: DraftPanelSpec[];
}

export interface PanelReferenceImage {
  label: string;
  role: 'character' | 'setting' | 'cast-sheet';
  buffer: Buffer;
  mimeType: string;
}

export interface DirectorToolCall {
  name:
    | 'set_project_preferences'
    | 'show_character_uploader'
    | 'retry_character_mangafy'
    | 'show_setting_uploader'
    | 'retry_setting_stylize'
    | 'show_story_composer'
    | 'draft_or_update_storyboard'
    | 'update_panel_bubbles'
    | 'start_generation'
    | 'regenerate_panel'
    | 'advance_phase';
  args: Record<string, unknown>;
}

export interface DirectorModelResponse {
  replyText: string;
  toolCalls: DirectorToolCall[];
  suggestedWidget?: ChatWidgetType | null;
  suggestedQuickActions?: QuickAction[];
}

export interface MangaAIProvider {
  readonly mode: AIMode;

  inspectCharacterImage(image: ImageInput): Promise<CharacterInspectionResult>;

  mangafyCharacter(params: {
    image: ImageInput;
    label: string;
    notes: string;
    artStyle: ArtStyle;
    retryFeedback?: string;
    attemptNumber: number;
  }): Promise<MangafyCharacterResult>;

  stylizeSetting(params: {
    image: ImageInput;
    label: string;
    notes: string;
    artStyle: ArtStyle;
    retryFeedback?: string;
    attemptNumber: number;
  }): Promise<StylizeSettingResult>;

  generateStoryboard(params: {
    storyPrompt: string;
    panelCountMode: 'fixed' | 'auto';
    targetPanelCount: number;
    artStyle: ArtStyle;
    characters: CharacterAsset[];
    settings: SettingAsset[];
    existingPanels?: PanelItem[];
    editInstruction?: string;
  }): Promise<StoryboardDraftResult>;

  generatePanelArt(params: {
    panel: PanelItem;
    characters: CharacterAsset[];
    setting: SettingAsset | null;
    references: PanelReferenceImage[];
    artStyle: ArtStyle;
    panelNumber: number;
    totalPanels: number;
  }): Promise<ImageInput>;

  placeSpeechBubbles(params: {
    panelImage: ImageInput;
    bubbles: SpeechBubble[];
    characters: CharacterAsset[];
  }): Promise<SpeechBubble[]>;

  runDirectorTurn(params: {
    project: StorybookProject;
    userMessage: string;
  }): Promise<DirectorModelResponse>;
}

export interface DirectorExecutionOutcome {
  assistantMessageText: string;
  widgetType: ChatWidgetType | null;
  widgetPayload: Record<string, unknown> | null;
  quickActions: QuickAction[];
  nextPhase?: DirectorPhase;
  clientAction?: 'trigger-generation' | 'open-reader' | null;
}
