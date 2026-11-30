import { nanoid } from 'nanoid';
import type {
  ArtStyle,
  BubbleType,
  ChatMessage,
  ChatWidgetType,
  PanelItem,
  QuickAction,
  ReadingDirection,
  SpeechBubble,
  StorybookProject,
} from '@/types/storybook';
import { extensionForMime } from '@/lib/storage/local-blob-storage';
import type { BlobStorage, ProjectRepository } from '@/lib/storage/types';
import { defaultBubblePosition } from './gemini-provider';
import { packPanelReferences } from './reference-composer';
import type { DraftPanelSpec, MangaAIProvider } from './types';

export function draftSpecsToPanels(
  project: StorybookProject,
  specs: DraftPanelSpec[]
): PanelItem[] {
  return specs.map((spec, idx) => {
    const characterIds = spec.characterLabels
      .map((lbl) =>
        project.characters.find(
          (c) => c.label.toLowerCase() === lbl.toLowerCase()
        )?.id
      )
      .filter((id): id is string => Boolean(id));

    const settingId = spec.settingLabel
      ? project.settings.find(
          (s) => s.label.toLowerCase() === spec.settingLabel!.toLowerCase()
        )?.id ?? null
      : null;

    const bubbles: SpeechBubble[] = spec.bubbles.map((b, bIdx) => {
      const speaker = b.speakerLabel
        ? project.characters.find(
            (c) => c.label.toLowerCase() === b.speakerLabel!.toLowerCase()
          )
        : undefined;
      return defaultBubblePosition(
        {
          id: nanoid(8),
          speakerCharacterId: speaker?.id ?? null,
          speakerLabel: speaker?.label ?? b.speakerLabel ?? undefined,
          bubbleType: b.bubbleType,
          text: b.text,
          anchorX: 50,
          anchorY: 20,
          tailTargetX: 50,
          tailTargetY: 42,
        },
        bIdx,
        spec.bubbles.length
      );
    });

    return {
      id: nanoid(10),
      projectId: project.id,
      orderIndex: idx,
      sceneDescription: spec.sceneDescription,
      cameraNote: spec.cameraNote || 'Medium shot',
      characterIds,
      settingId,
      imageUrl: null,
      bubbles,
      status: 'draft',
      errorMessage: null,
    };
  });
}

export async function runCharacterMangafy(params: {
  repo: ProjectRepository;
  blob: BlobStorage;
  ai: MangaAIProvider;
  projectId: string;
  charId: string;
  feedback?: string;
  artStyleOverride?: ArtStyle;
}) {
  const project = params.repo.getProject(params.projectId);
  if (!project) throw new Error('Project not found');
  const character = project.characters.find((c) => c.id === params.charId);
  if (!character) throw new Error('Character not found');

  const original = await params.blob.readBufferFromPublicUrl(
    character.originalImageUrl
  );
  if (!original) throw new Error('Original character image not found');

  const attemptNumber = character.retryHistoryUrls.length + 1;
  const result = await params.ai.mangafyCharacter({
    image: original,
    label: character.label,
    notes: character.notes,
    artStyle: params.artStyleOverride ?? project.artStyle,
    retryFeedback: params.feedback,
    attemptNumber,
  });

  const saved = await params.blob.saveBuffer({
    projectId: project.id,
    category: 'characters',
    filename: `${character.id}-manga-v${attemptNumber}${extensionForMime(result.mimeType)}`,
    buffer: result.imageBuffer,
    mimeType: result.mimeType,
  });

  const retryHistoryUrls = [...character.retryHistoryUrls, saved.publicUrl];
  const updated = params.repo.updateCharacter(project.id, character.id, {
    activeImageUrl: saved.publicUrl,
    useOriginalAsCanonical: false,
    retryHistoryUrls,
    visualBible: result.visualBible,
    status: 'ready',
  });

  return updated!;
}

export async function runSettingStylize(params: {
  repo: ProjectRepository;
  blob: BlobStorage;
  ai: MangaAIProvider;
  projectId: string;
  settingId: string;
  feedback?: string;
  artStyleOverride?: ArtStyle;
}) {
  const project = params.repo.getProject(params.projectId);
  if (!project) throw new Error('Project not found');
  const setting = project.settings.find((s) => s.id === params.settingId);
  if (!setting) throw new Error('Setting not found');

  const original = await params.blob.readBufferFromPublicUrl(
    setting.originalImageUrl
  );
  if (!original) throw new Error('Original setting image not found');

  const attemptNumber = setting.retryHistoryUrls.length + 1;
  const result = await params.ai.stylizeSetting({
    image: original,
    label: setting.label,
    notes: setting.notes,
    artStyle: params.artStyleOverride ?? project.artStyle,
    retryFeedback: params.feedback,
    attemptNumber,
  });

  const saved = await params.blob.saveBuffer({
    projectId: project.id,
    category: 'settings',
    filename: `${setting.id}-manga-v${attemptNumber}${extensionForMime(result.mimeType)}`,
    buffer: result.imageBuffer,
    mimeType: result.mimeType,
  });

  const retryHistoryUrls = [...setting.retryHistoryUrls, saved.publicUrl];
  const updated = params.repo.updateSetting(project.id, setting.id, {
    activeImageUrl: saved.publicUrl,
    useOriginalAsCanonical: false,
    retryHistoryUrls,
    visualSummary: result.visualSummary,
    status: 'ready',
  });

  return updated!;
}

export async function generateSinglePanel(params: {
  repo: ProjectRepository;
  blob: BlobStorage;
  ai: MangaAIProvider;
  projectId: string;
  panelId: string;
  sceneAdjustment?: string;
}): Promise<PanelItem> {
  const project = params.repo.getProject(params.projectId);
  if (!project) throw new Error('Project not found');
  const panelIdx = project.panels.findIndex((p) => p.id === params.panelId);
  if (panelIdx === -1) throw new Error('Panel not found');

  let panel = project.panels[panelIdx];
  if (params.sceneAdjustment?.trim()) {
    panel =
      params.repo.updatePanel(project.id, panel.id, {
        sceneDescription: `${panel.sceneDescription} (${params.sceneAdjustment.trim()})`,
        status: 'generating',
        errorMessage: null,
      }) ?? panel;
  } else {
    params.repo.updatePanel(project.id, panel.id, {
      status: 'generating',
      errorMessage: null,
    });
  }

  const panelCharacters = panel.characterIds
    .map((id) => project.characters.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const panelSetting = panel.settingId
    ? project.settings.find((s) => s.id === panel.settingId) ?? null
    : null;

  const charRefInputs: Array<{ label: string; buffer: Buffer; mimeType: string }> =
    [];
  for (const ch of panelCharacters) {
    const imgUrl = ch.useOriginalAsCanonical
      ? ch.originalImageUrl
      : ch.activeImageUrl;
    const loaded = await params.blob.readBufferFromPublicUrl(imgUrl);
    if (loaded) {
      charRefInputs.push({
        label: ch.label,
        buffer: loaded.buffer,
        mimeType: loaded.mimeType,
      });
    }
  }

  let settingRefInput: { label: string; buffer: Buffer; mimeType: string } | null =
    null;
  if (panelSetting) {
    const imgUrl = panelSetting.useOriginalAsCanonical
      ? panelSetting.originalImageUrl
      : panelSetting.activeImageUrl;
    const loaded = await params.blob.readBufferFromPublicUrl(imgUrl);
    if (loaded) {
      settingRefInput = {
        label: panelSetting.label,
        buffer: loaded.buffer,
        mimeType: loaded.mimeType,
      };
    }
  }

  const packed = await packPanelReferences({
    characters: charRefInputs,
    setting: settingRefInput,
  });

  const generated = await params.ai.generatePanelArt({
    panel,
    characters: panelCharacters,
    setting: panelSetting,
    references: packed.references,
    artStyle: project.artStyle,
    panelNumber: panelIdx + 1,
    totalPanels: project.panels.length,
  });

  const saved = await params.blob.saveBuffer({
    projectId: project.id,
    category: 'panels',
    filename: `${panel.id}-${Date.now()}${extensionForMime(generated.mimeType)}`,
    buffer: generated.buffer,
    mimeType: generated.mimeType,
  });

  const positionedBubbles = await params.ai.placeSpeechBubbles({
    panelImage: generated,
    bubbles: panel.bubbles,
    characters: panelCharacters,
  });

  const updated = params.repo.updatePanel(project.id, panel.id, {
    imageUrl: saved.publicUrl,
    bubbles: positionedBubbles,
    status: 'ready',
    errorMessage: null,
  });

  if (panelIdx === 0 || !project.coverImageUrl) {
    params.repo.updateProject(project.id, { coverImageUrl: saved.publicUrl });
  }

  return updated!;
}

export async function handleDirectorChatTurn(params: {
  repo: ProjectRepository;
  blob: BlobStorage;
  ai: MangaAIProvider;
  projectId: string;
  userText: string;
}): Promise<{
  assistantMessage: ChatMessage;
  project: StorybookProject;
  clientAction: 'trigger-generation' | 'open-reader' | null;
}> {
  const project = params.repo.getProject(params.projectId);
  if (!project) throw new Error('Project not found');

  // Persist user message first
  params.repo.addMessage({
    id: nanoid(10),
    projectId: project.id,
    role: 'user',
    content: params.userText,
    createdAt: new Date().toISOString(),
  });

  const latestProject = params.repo.getProject(project.id)!;
  const modelResp = await params.ai.runDirectorTurn({
    project: latestProject,
    userMessage: params.userText,
  });

  const actionNotes: string[] = [];
  let widgetType: ChatWidgetType | null = modelResp.suggestedWidget ?? null;
  let widgetPayload: Record<string, unknown> | null = null;
  let quickActions: QuickAction[] = modelResp.suggestedQuickActions ?? [];
  let clientAction: 'trigger-generation' | 'open-reader' | null = null;

  for (const call of modelResp.toolCalls) {
    const fresh = params.repo.getProject(project.id)!;

    switch (call.name) {
      case 'set_project_preferences': {
        const patch: Record<string, unknown> = {};
        if (typeof call.args.title === 'string' && call.args.title.trim()) {
          patch.title = call.args.title.trim();
          actionNotes.push(`Updated title to "${patch.title}"`);
        }
        if (typeof call.args.dedication === 'string') {
          patch.dedication = call.args.dedication.trim();
          actionNotes.push('Updated gift dedication');
        }
        if (
          call.args.artStyle === 'bw-manga' ||
          call.args.artStyle === 'color-anime'
        ) {
          patch.artStyle = call.args.artStyle;
          actionNotes.push(
            `Switched art style to ${call.args.artStyle === 'bw-manga' ? 'Classic B&W Manga' : 'Full-Color Anime Storybook'}`
          );
        }
        if (
          call.args.readingDirection === 'ltr' ||
          call.args.readingDirection === 'rtl'
        ) {
          patch.readingDirection = call.args.readingDirection as ReadingDirection;
          actionNotes.push(
            `Set reading direction to ${call.args.readingDirection === 'rtl' ? 'Right-to-Left (Manga)' : 'Left-to-Right (Storybook)'}`
          );
        }
        if (
          call.args.panelCountMode === 'fixed' ||
          call.args.panelCountMode === 'auto'
        ) {
          patch.panelCountMode = call.args.panelCountMode;
        }
        if (typeof call.args.targetPanelCount === 'number') {
          const clamped = Math.max(2, Math.min(16, Math.round(call.args.targetPanelCount)));
          patch.targetPanelCount = clamped;
          patch.panelCountMode = 'fixed';
          actionNotes.push(`Configured storyboard for ${clamped} panels`);
        } else if (call.args.panelCountMode === 'auto') {
          actionNotes.push('Set panel count to Auto (AI decides)');
        }
        params.repo.updateProject(project.id, patch);
        break;
      }

      case 'show_character_uploader': {
        params.repo.updateProject(project.id, { phase: 'characters' });
        widgetType = 'character-uploader';
        widgetPayload = {};
        quickActions = [
          {
            label: 'Next: Add Settings',
            prompt: "Let's add settings next.",
            variant: 'secondary',
          },
          {
            label: 'Skip to Story',
            prompt: "I'm ready to write the story now.",
            variant: 'secondary',
          },
        ];
        break;
      }

      case 'retry_character_mangafy': {
        const label = String(call.args.characterLabel || '').trim();
        const feedback =
          typeof call.args.feedback === 'string' ? call.args.feedback : undefined;
        const char = fresh.characters.find(
          (c) => c.label.toLowerCase() === label.toLowerCase()
        );
        if (char) {
          const updated = await runCharacterMangafy({
            repo: params.repo,
            blob: params.blob,
            ai: params.ai,
            projectId: project.id,
            charId: char.id,
            feedback,
          });
          actionNotes.push(
            `Generated take v${updated.retryHistoryUrls.length} for ${updated.label}`
          );
          widgetType = 'character-preview';
          widgetPayload = { characterId: updated.id };
          quickActions = [
            {
              label: 'Upload Another Character',
              action: 'open-character-upload',
              variant: 'secondary',
            },
            {
              label: 'Next: Add Settings',
              prompt: "Looks great! Let's add settings next.",
              variant: 'primary',
            },
          ];
        } else {
          actionNotes.push(`I couldn't find a character named "${label}" yet.`);
        }
        break;
      }

      case 'show_setting_uploader': {
        params.repo.updateProject(project.id, { phase: 'settings' });
        widgetType = 'setting-uploader';
        widgetPayload = {};
        quickActions = [
          {
            label: 'Next: Describe Story & Panels',
            prompt: "Let's write the story and choose how many panels!",
            variant: 'primary',
          },
        ];
        break;
      }

      case 'retry_setting_stylize': {
        const label = String(call.args.settingLabel || '').trim();
        const feedback =
          typeof call.args.feedback === 'string' ? call.args.feedback : undefined;
        const setting = fresh.settings.find(
          (s) => s.label.toLowerCase() === label.toLowerCase()
        );
        if (setting) {
          const updated = await runSettingStylize({
            repo: params.repo,
            blob: params.blob,
            ai: params.ai,
            projectId: project.id,
            settingId: setting.id,
            feedback,
          });
          actionNotes.push(`Stylized setting "${updated.label}"`);
          widgetType = 'setting-preview';
          widgetPayload = { settingId: updated.id };
        }
        break;
      }

      case 'show_story_composer': {
        params.repo.updateProject(project.id, { phase: 'story' });
        widgetType = 'story-composer';
        widgetPayload = {};
        break;
      }

      case 'draft_or_update_storyboard': {
        const storyPrompt =
          typeof call.args.storyPrompt === 'string' && call.args.storyPrompt.trim()
            ? call.args.storyPrompt.trim()
            : fresh.storyPrompt || params.userText;
        const panelCountMode =
          call.args.panelCountMode === 'auto' || call.args.panelCountMode === 'fixed'
            ? call.args.panelCountMode
            : fresh.panelCountMode;
        const targetPanelCount =
          typeof call.args.targetPanelCount === 'number'
            ? Math.max(2, Math.min(16, Math.round(call.args.targetPanelCount)))
            : fresh.targetPanelCount;
        const editInstruction =
          typeof call.args.editInstruction === 'string'
            ? call.args.editInstruction
            : undefined;

        const draft = await params.ai.generateStoryboard({
          storyPrompt,
          panelCountMode,
          targetPanelCount,
          artStyle: fresh.artStyle,
          characters: fresh.characters,
          settings: fresh.settings,
          existingPanels: fresh.panels.length > 0 ? fresh.panels : undefined,
          editInstruction,
        });

        const panels = draftSpecsToPanels(fresh, draft.panels);
        params.repo.replacePanels(project.id, panels);
        params.repo.updateProject(project.id, {
          title: fresh.title === 'Untitled Manga Gift' ? draft.title : fresh.title,
          storyPrompt,
          panelCountMode,
          targetPanelCount: panels.length,
          phase: 'storyboard',
        });

        actionNotes.push(`Drafted a ${panels.length}-panel storyboard ("${draft.title}")`);
        widgetType = 'storyboard-editor';
        widgetPayload = {};
        quickActions = [
          {
            label: 'Generate Storybook Now',
            action: 'generate-storybook',
            variant: 'primary',
          },
          {
            label: 'Make it 8 panels',
            prompt: 'Update the storyboard to 8 panels.',
            variant: 'secondary',
          },
        ];
        break;
      }

      case 'update_panel_bubbles': {
        const panelNumber = Number(call.args.panelNumber);
        const newText = String(call.args.text || '').trim();
        const panel = fresh.panels[panelNumber - 1];
        if (panel && newText) {
          const speakerLabel =
            typeof call.args.speakerLabel === 'string'
              ? call.args.speakerLabel
              : panel.bubbles[0]?.speakerLabel;
          const bubbleType = (['speech', 'thought', 'shout', 'narration'].includes(
            String(call.args.bubbleType)
          )
            ? call.args.bubbleType
            : panel.bubbles[0]?.bubbleType || 'speech') as BubbleType;

          const updatedBubbles: SpeechBubble[] =
            panel.bubbles.length > 0
              ? [{ ...panel.bubbles[0], text: newText, bubbleType, speakerLabel }, ...panel.bubbles.slice(1)]
              : [
                  defaultBubblePosition(
                    {
                      id: nanoid(8),
                      speakerCharacterId: null,
                      speakerLabel,
                      bubbleType,
                      text: newText,
                      anchorX: 30,
                      anchorY: 20,
                      tailTargetX: 38,
                      tailTargetY: 42,
                    },
                    0,
                    1
                  ),
                ];

          params.repo.updatePanelBubbles(project.id, panel.id, updatedBubbles);
          actionNotes.push(`Updated speech bubble on Panel ${panelNumber} to "${newText}"`);
          if (fresh.panels.every((p) => p.status === 'ready')) {
            widgetType = 'storybook-ready';
            widgetPayload = {};
          } else {
            widgetType = 'storyboard-editor';
            widgetPayload = {};
          }
        }
        break;
      }

      case 'start_generation': {
        if (fresh.panels.length === 0) {
          actionNotes.push('Let’s draft your storyboard panels first before generating artwork.');
          widgetType = 'story-composer';
          widgetPayload = {};
        } else {
          params.repo.updateProject(project.id, { phase: 'generating' });
          widgetType = 'generation-progress';
          widgetPayload = {};
          clientAction = 'trigger-generation';
        }
        break;
      }

      case 'regenerate_panel': {
        const panelNumber = Number(call.args.panelNumber);
        const panel = fresh.panels[panelNumber - 1];
        if (panel) {
          const sceneAdjustment =
            typeof call.args.sceneAdjustment === 'string'
              ? call.args.sceneAdjustment
              : undefined;
          await generateSinglePanel({
            repo: params.repo,
            blob: params.blob,
            ai: params.ai,
            projectId: project.id,
            panelId: panel.id,
            sceneAdjustment,
          });
          actionNotes.push(`Regenerated Panel ${panelNumber} with your adjustment`);
          widgetType = 'storybook-ready';
          widgetPayload = {};
        }
        break;
      }

      default:
        break;
    }
  }

  const finalText =
    modelResp.replyText ||
    (actionNotes.length > 0
      ? `${actionNotes.join('. ')}. What would you like to do next?`
      : 'Got it! Let me know how you’d like to shape your manga storybook.');

  const assistantMessage = params.repo.addMessage({
    id: nanoid(10),
    projectId: project.id,
    role: 'assistant',
    content: finalText,
    widgetType,
    widgetPayload,
    quickActions,
    createdAt: new Date(Date.now() + 5).toISOString(),
  });

  return {
    assistantMessage,
    project: params.repo.getProject(project.id)!,
    clientAction,
  };
}
