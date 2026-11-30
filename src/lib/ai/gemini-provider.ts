import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import type {
  ArtStyle,
  CharacterAsset,
  PanelItem,
  SettingAsset,
  SpeechBubble,
  StorybookProject,
} from '@/types/storybook';
import {
  buildBubblePlacementPrompt,
  buildCharacterInspectionPrompt,
  buildCharacterMangafyPrompt,
  buildDirectorSystemPrompt,
  buildPanelGenerationPrompt,
  buildSettingStylizePrompt,
  buildStoryboardPrompt,
  buildVisualBiblePrompt,
} from './prompts';
import type {
  CharacterInspectionResult,
  DirectorModelResponse,
  DirectorToolCall,
  ImageInput,
  MangaAIProvider,
  MangafyCharacterResult,
  PanelReferenceImage,
  StoryboardDraftResult,
  StylizeSettingResult,
} from './types';

const inspectionSchema = z.object({
  isAnimated: z.boolean(),
  reason: z.string(),
  appearanceNotes: z.string(),
});

const storyboardSchema = z.object({
  title: z.string().min(1),
  panels: z
    .array(
      z.object({
        sceneDescription: z.string().min(1),
        cameraNote: z.string().optional().default('Medium shot'),
        characterLabels: z.array(z.string()).default([]),
        settingLabel: z.string().nullable().optional().default(null),
        bubbles: z
          .array(
            z.object({
              speakerLabel: z.string().nullable().optional().default(null),
              bubbleType: z
                .enum(['speech', 'thought', 'shout', 'narration'])
                .default('speech'),
              text: z.string().min(1),
            })
          )
          .default([]),
      })
    )
    .min(1),
});

const bubblePlacementSchema = z.object({
  placements: z.array(
    z.object({
      id: z.string(),
      anchorX: z.number(),
      anchorY: z.number(),
      tailTargetX: z.number(),
      tailTargetY: z.number(),
    })
  ),
});

const DIRECTOR_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'set_project_preferences',
    description:
      'Update storybook title, dedication, art style (bw-manga or color-anime), reading direction (ltr or rtl), or panel count configuration.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        dedication: { type: Type.STRING },
        artStyle: { type: Type.STRING, enum: ['bw-manga', 'color-anime'] },
        readingDirection: { type: Type.STRING, enum: ['ltr', 'rtl'] },
        panelCountMode: { type: Type.STRING, enum: ['fixed', 'auto'] },
        targetPanelCount: { type: Type.INTEGER },
      },
    },
  },
  {
    name: 'show_character_uploader',
    description:
      'Display the inline Character Upload card so the user can upload a character photo and label them.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'retry_character_mangafy',
    description:
      'Regenerate the animated manga version of an already-uploaded character with optional user feedback.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        characterLabel: {
          type: Type.STRING,
          description: 'Label/name of the character to retry.',
        },
        feedback: {
          type: Type.STRING,
          description: 'What to adjust in the new manga portrait.',
        },
      },
      required: ['characterLabel'],
    },
  },
  {
    name: 'show_setting_uploader',
    description:
      'Display the inline Setting Upload card so the user can upload a location image and label it.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'retry_setting_stylize',
    description:
      'Stylize or retry manga background conversion for an uploaded setting.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        settingLabel: { type: Type.STRING },
        feedback: { type: Type.STRING },
      },
      required: ['settingLabel'],
    },
  },
  {
    name: 'show_story_composer',
    description:
      'Display the inline Story & Panel Count composer card so the user can describe their story and pick how many panels they want.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'draft_or_update_storyboard',
    description:
      'Create a fresh panel-by-panel storyboard from a story description, or revise existing panels based on freeform instructions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        storyPrompt: { type: Type.STRING },
        panelCountMode: { type: Type.STRING, enum: ['fixed', 'auto'] },
        targetPanelCount: { type: Type.INTEGER },
        editInstruction: {
          type: Type.STRING,
          description: 'Specific edits to apply to an existing storyboard.',
        },
      },
    },
  },
  {
    name: 'update_panel_bubbles',
    description:
      'Edit or replace speech bubble text on a specific panel (1-indexed panelNumber).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        panelNumber: { type: Type.INTEGER },
        speakerLabel: { type: Type.STRING },
        bubbleType: {
          type: Type.STRING,
          enum: ['speech', 'thought', 'shout', 'narration'],
        },
        text: { type: Type.STRING },
      },
      required: ['panelNumber', 'text'],
    },
  },
  {
    name: 'start_generation',
    description:
      'Start generating the illustrated manga panels and speech bubbles for the current storyboard.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'regenerate_panel',
    description:
      'Regenerate artwork for one specific panel (1-indexed) with an optional scene adjustment.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        panelNumber: { type: Type.INTEGER },
        sceneAdjustment: { type: Type.STRING },
      },
      required: ['panelNumber'],
    },
  },
];

function stripCodeFences(raw: string): string {
  return raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (!/429|503|quota|rate|temporarily/i.test(msg) || i === maxAttempts - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 900 * (i + 1)));
    }
  }
  throw lastErr;
}

export class GeminiAIProvider implements MangaAIProvider {
  readonly mode = 'gemini' as const;
  private readonly ai: GoogleGenAI;
  private readonly textModel: string;
  private readonly imageModel: string;
  private readonly imageSize: string;

  constructor(params: {
    apiKey: string;
    textModel?: string;
    imageModel?: string;
    imageSize?: string;
  }) {
    this.ai = new GoogleGenAI({ apiKey: params.apiKey });
    this.textModel = params.textModel || 'gemini-3.5-flash';
    this.imageModel = params.imageModel || 'gemini-3-pro-image';
    this.imageSize = params.imageSize || '2K';
  }

  private async generateImageWithFallback(
    parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }>,
    aspectRatio: '1:1' | '4:3'
  ) {
    try {
      return await withRetry(() =>
        this.ai.models.generateContent({
          model: this.imageModel,
          contents: [{ role: 'user', parts }],
          config: {
            responseModalities: ['IMAGE'],
            imageConfig: {
              aspectRatio,
              imageSize: this.imageSize,
            },
          },
        })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/imageSize|image_size|imageConfig|image_config|INVALID_ARGUMENT|400|not supported|unknown name|unrecognized/i.test(msg)) {
        throw err;
      }
      // Graceful fallback for older image models that reject imageConfig.imageSize
      try {
        return await withRetry(() =>
          this.ai.models.generateContent({
            model: this.imageModel,
            contents: [{ role: 'user', parts }],
            config: {
              responseModalities: ['IMAGE'],
              imageConfig: {
                aspectRatio,
              },
            },
          })
        );
      } catch (fallbackErr) {
        const fallbackMsg =
          fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        if (!/imageConfig|image_config|aspectRatio|aspect_ratio|INVALID_ARGUMENT|400|not supported|unknown name|unrecognized/i.test(fallbackMsg)) {
          throw fallbackErr;
        }
        return await withRetry(() =>
          this.ai.models.generateContent({
            model: this.imageModel,
            contents: [{ role: 'user', parts }],
            config: {
              responseModalities: ['IMAGE'],
            },
          })
        );
      }
    }
  }

  private extractImageFromResponse(response: {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
        }>;
      };
    }>;
  }): ImageInput {
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (part.inlineData?.data) {
        return {
          buffer: Buffer.from(part.inlineData.data, 'base64'),
          mimeType: part.inlineData.mimeType || 'image/png',
        };
      }
    }
    throw new Error('Gemini image model did not return an image part.');
  }

  async inspectCharacterImage(image: ImageInput): Promise<CharacterInspectionResult> {
    const response = await withRetry(() =>
      this.ai.models.generateContent({
        model: this.textModel,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: image.mimeType,
                  data: image.buffer.toString('base64'),
                },
              },
              { text: buildCharacterInspectionPrompt() },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
        },
      })
    );

    const parsed = JSON.parse(stripCodeFences(response.text || '{}'));
    return inspectionSchema.parse(parsed);
  }

  async mangafyCharacter(params: {
    image: ImageInput;
    label: string;
    notes: string;
    artStyle: ArtStyle;
    retryFeedback?: string;
    attemptNumber: number;
  }): Promise<MangafyCharacterResult> {
    const prompt = buildCharacterMangafyPrompt({
      label: params.label,
      notes: params.notes,
      artStyle: params.artStyle,
      retryFeedback: params.retryFeedback,
    });

    const imageResp = await this.generateImageWithFallback(
      [
        {
          inlineData: {
            mimeType: params.image.mimeType,
            data: params.image.buffer.toString('base64'),
          },
        },
        { text: prompt },
      ],
      '1:1'
    );

    const generated = this.extractImageFromResponse(imageResp);

    const bibleResp = await withRetry(() =>
      this.ai.models.generateContent({
        model: this.textModel,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: generated.mimeType,
                  data: generated.buffer.toString('base64'),
                },
              },
              { text: buildVisualBiblePrompt(params.label) },
            ],
          },
        ],
      })
    );

    return {
      imageBuffer: generated.buffer,
      mimeType: generated.mimeType,
      visualBible: (bibleResp.text || params.notes || params.label).trim(),
    };
  }

  async stylizeSetting(params: {
    image: ImageInput;
    label: string;
    notes: string;
    artStyle: ArtStyle;
    retryFeedback?: string;
    attemptNumber: number;
  }): Promise<StylizeSettingResult> {
    const prompt = buildSettingStylizePrompt({
      label: params.label,
      notes: params.notes,
      artStyle: params.artStyle,
      retryFeedback: params.retryFeedback,
    });

    const imageResp = await this.generateImageWithFallback(
      [
        {
          inlineData: {
            mimeType: params.image.mimeType,
            data: params.image.buffer.toString('base64'),
          },
        },
        { text: prompt },
      ],
      '4:3'
    );

    const generated = this.extractImageFromResponse(imageResp);
    return {
      imageBuffer: generated.buffer,
      mimeType: generated.mimeType,
      visualSummary: params.notes || `${params.label} illustrated in ${params.artStyle} style`,
    };
  }

  async generateStoryboard(params: {
    storyPrompt: string;
    panelCountMode: 'fixed' | 'auto';
    targetPanelCount: number;
    artStyle: ArtStyle;
    characters: CharacterAsset[];
    settings: SettingAsset[];
    existingPanels?: PanelItem[];
    editInstruction?: string;
  }): Promise<StoryboardDraftResult> {
    const prompt = buildStoryboardPrompt(params);
    const response = await withRetry(() =>
      this.ai.models.generateContent({
        model: this.textModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      })
    );

    const parsed = JSON.parse(stripCodeFences(response.text || '{}'));
    return storyboardSchema.parse(parsed);
  }

  async generatePanelArt(params: {
    panel: PanelItem;
    characters: CharacterAsset[];
    setting: SettingAsset | null;
    references: PanelReferenceImage[];
    artStyle: ArtStyle;
    panelNumber: number;
    totalPanels: number;
  }): Promise<ImageInput> {
    const legend = params.references.map(
      (r, idx) =>
        `Reference Image ${idx + 1}: ${
          r.role === 'setting'
            ? 'Setting'
            : r.role === 'cast-sheet'
            ? 'Cast Reference Sheet'
            : 'Character'
        } "${r.label}"`
    );

    const prompt = buildPanelGenerationPrompt({
      panel: params.panel,
      characters: params.characters,
      setting: params.setting,
      referenceLegend: legend,
      artStyle: params.artStyle,
      panelNumber: params.panelNumber,
      totalPanels: params.totalPanels,
    });

    const parts: Array<
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    > = params.references.map((ref) => ({
      inlineData: {
        mimeType: ref.mimeType,
        data: ref.buffer.toString('base64'),
      },
    }));
    parts.push({ text: prompt });

    const response = await this.generateImageWithFallback(parts, '4:3');

    return this.extractImageFromResponse(response);
  }

  async placeSpeechBubbles(params: {
    panelImage: ImageInput;
    bubbles: SpeechBubble[];
    characters: CharacterAsset[];
  }): Promise<SpeechBubble[]> {
    if (params.bubbles.length === 0) return [];

    try {
      const prompt = buildBubblePlacementPrompt({
        bubbles: params.bubbles.map((b) => ({
          id: b.id,
          speakerLabel: b.speakerLabel,
          bubbleType: b.bubbleType,
          text: b.text,
        })),
        characterLabels: params.characters.map((c) => c.label),
      });

      const response = await withRetry(() =>
        this.ai.models.generateContent({
          model: this.textModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: params.panelImage.mimeType,
                    data: params.panelImage.buffer.toString('base64'),
                  },
                },
                { text: prompt },
              ],
            },
          ],
          config: {
            responseMimeType: 'application/json',
          },
        })
      );

      const parsed = bubblePlacementSchema.parse(
        JSON.parse(stripCodeFences(response.text || '{}'))
      );
      const map = new Map(parsed.placements.map((p) => [p.id, p]));

      return params.bubbles.map((b, idx) => {
        const hit = map.get(b.id);
        if (!hit) return defaultBubblePosition(b, idx, params.bubbles.length);
        return {
          ...b,
          anchorX: clamp(hit.anchorX, 16, 84),
          anchorY: clamp(hit.anchorY, 12, 82),
          tailTargetX: clamp(hit.tailTargetX, 10, 90),
          tailTargetY: clamp(hit.tailTargetY, 15, 92),
        };
      });
    } catch {
      return params.bubbles.map((b, idx) =>
        defaultBubblePosition(b, idx, params.bubbles.length)
      );
    }
  }

  async runDirectorTurn(params: {
    project: StorybookProject;
    userMessage: string;
  }): Promise<DirectorModelResponse> {
    const recentHistory = params.project.messages.slice(-10).map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      parts: [{ text: m.content }],
    }));

    const response = await withRetry(() =>
      this.ai.models.generateContent({
        model: this.textModel,
        contents: [
          ...recentHistory,
          { role: 'user', parts: [{ text: params.userMessage }] },
        ],
        config: {
          systemInstruction: buildDirectorSystemPrompt(params.project),
          tools: [{ functionDeclarations: DIRECTOR_FUNCTION_DECLARATIONS }],
        },
      })
    );

    const toolCalls: DirectorToolCall[] = (response.functionCalls ?? [])
      .filter((fc): fc is { name: string; args?: Record<string, unknown> } =>
        Boolean(fc.name)
      )
      .map((fc) => ({
        name: fc.name as DirectorToolCall['name'],
        args: (fc.args ?? {}) as Record<string, unknown>,
      }));

    return {
      replyText: (response.text || '').trim(),
      toolCalls,
    };
  }
}

export function defaultBubblePosition(
  bubble: SpeechBubble,
  idx: number,
  total: number
): SpeechBubble {
  if (bubble.bubbleType === 'narration') {
    return {
      ...bubble,
      anchorX: 50,
      anchorY: idx === 0 ? 12 : 88,
      tailTargetX: 50,
      tailTargetY: idx === 0 ? 12 : 88,
    };
  }
  const xSlots = total === 1 ? [28] : [26, 74, 50];
  const anchorX = xSlots[idx % xSlots.length];
  const anchorY = idx === 2 ? 78 : 20;
  return {
    ...bubble,
    anchorX,
    anchorY,
    tailTargetX: anchorX < 50 ? anchorX + 8 : anchorX - 8,
    tailTargetY: Math.min(anchorY + 22, 65),
  };
}
