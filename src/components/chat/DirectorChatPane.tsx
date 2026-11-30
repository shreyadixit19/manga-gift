'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  BookOpen,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  ArtStyle,
  ChatMessage,
  QuickAction,
  StorybookProject,
} from '@/types/storybook';
import { CharacterPreviewWidget } from './widgets/CharacterPreviewWidget';
import { CharacterUploadWidget } from './widgets/CharacterUploadWidget';
import { PresetPickerModal } from './widgets/PresetPickerModal';
import { SettingPreviewWidget } from './widgets/SettingPreviewWidget';
import { SettingUploadWidget } from './widgets/SettingUploadWidget';
import { StoryComposerWidget } from './widgets/StoryComposerWidget';
import { StoryboardEditorWidget } from './widgets/StoryboardEditorWidget';

interface GenerationProgressState {
  active: boolean;
  completed: number;
  total: number;
  currentIndex: number | null;
}

interface DirectorChatPaneProps {
  project: StorybookProject;
  generating: GenerationProgressState;
  onProjectUpdate: (project: StorybookProject) => void;
  onSendChat: (text: string) => Promise<void>;
  onUpdateStyle: (style: ArtStyle) => Promise<void>;
  onStartGenerate: () => void;
  sendingChat: boolean;
}

function renderFormattedText(content: string) {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[var(--ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function DirectorChatPane({
  project,
  generating,
  onProjectUpdate,
  onSendChat,
  onUpdateStyle,
  onStartGenerate,
  sendingChat,
}: DirectorChatPaneProps) {
  const [input, setInput] = useState('');
  const [inlineUploader, setInlineUploader] = useState<
    'character' | 'setting' | null
  >(null);
  const [presetModalKind, setPresetModalKind] = useState<
    'character' | 'setting' | null
  >(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [
    project.messages.length,
    inlineUploader,
    generating.completed,
    sendingChat,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sendingChat) return;
    setInput('');
    setInlineUploader(null);
    setAttachMenuOpen(false);
    await onSendChat(trimmed);
  };

  const handleQuickAction = async (qa: QuickAction) => {
    setAttachMenuOpen(false);
    if (qa.action === 'open-character-upload') {
      setInlineUploader('character');
      return;
    }
    if (qa.action === 'open-setting-upload') {
      setInlineUploader('setting');
      return;
    }
    if (qa.action === 'generate-storybook') {
      onStartGenerate();
      return;
    }
    if (qa.action === 'open-reader') {
      window.location.href = `/book/${project.id}`;
      return;
    }
    if (qa.prompt) {
      setInlineUploader(null);
      await onSendChat(qa.prompt);
    }
  };

  const renderWidget = (msg: ChatMessage, isLatestOfType: boolean) => {
    switch (msg.widgetType) {
      case 'style-picker':
        return (
          <div className="mt-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'bw-manga' as const, label: 'Classic B&W Manga' },
                  { id: 'color-anime' as const, label: 'Full-Color Anime' },
                ] as const
              ).map((opt) => {
                const active = project.artStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateStyle(opt.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                        : 'border-[var(--border-soft)] bg-[var(--paper-card)] text-[var(--ink-muted)] hover:border-[var(--ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setInlineUploader('character')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--stamp)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--stamp-dark)]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Upload Your Own Character
              </button>
              <button
                type="button"
                onClick={() => setPresetModalKind('character')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--paper-card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)]"
              >
                <Users className="h-3.5 w-3.5 text-[var(--stamp)]" />
                Pick Pre-existing Character
              </button>
            </div>
          </div>
        );

      case 'character-uploader':
        return (
          <div className="space-y-2">
            <CharacterUploadWidget
              projectId={project.id}
              onProjectUpdate={onProjectUpdate}
            />
            <button
              type="button"
              onClick={() => setPresetModalKind('character')}
              className="text-xs font-semibold text-[var(--stamp)] hover:underline"
            >
              Or pick from pre-existing characters →
            </button>
          </div>
        );

      case 'character-preview': {
        const charId = String(msg.widgetPayload?.characterId || '');
        const char = project.characters.find((c) => c.id === charId);
        if (!char) return null;
        return (
          <CharacterPreviewWidget
            projectId={project.id}
            character={char}
            onProjectUpdate={onProjectUpdate}
          />
        );
      }

      case 'setting-uploader':
        return (
          <div className="space-y-2">
            <SettingUploadWidget
              projectId={project.id}
              onProjectUpdate={onProjectUpdate}
            />
            <button
              type="button"
              onClick={() => setPresetModalKind('setting')}
              className="text-xs font-semibold text-[var(--stamp)] hover:underline"
            >
              Or pick from pre-existing settings →
            </button>
          </div>
        );

      case 'setting-preview': {
        const settingId = String(msg.widgetPayload?.settingId || '');
        const setting = project.settings.find((s) => s.id === settingId);
        if (!setting) return null;
        return (
          <SettingPreviewWidget
            projectId={project.id}
            setting={setting}
            onProjectUpdate={onProjectUpdate}
          />
        );
      }

      case 'story-composer':
        return (
          <StoryComposerWidget
            project={project}
            onProjectUpdate={onProjectUpdate}
          />
        );

      case 'storyboard-editor':
        if (!isLatestOfType) {
          return (
            <p className="mt-2 text-xs italic text-[var(--ink-soft)]">
              (Storyboard updated below)
            </p>
          );
        }
        return (
          <StoryboardEditorWidget
            project={project}
            onProjectUpdate={onProjectUpdate}
            onStartGenerate={onStartGenerate}
          />
        );

      case 'generation-progress':
        return (
          <div className="mt-3 rounded-xl border border-[var(--border-soft)] bg-[var(--paper-card)] p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                {generating.active ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--stamp)]" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[var(--moss)]" />
                )}
                {generating.active
                  ? `Illustrating panel ${(generating.currentIndex ?? 0) + 1} of ${generating.total}...`
                  : 'Panel illustration complete'}
              </span>
              <span>
                {generating.completed}/{generating.total || project.panels.length}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--paper-warm)]">
              <div
                className="h-full bg-[var(--stamp)] transition-all duration-300"
                style={{
                  width: `${
                    generating.total > 0
                      ? Math.round((generating.completed / generating.total) * 100)
                      : 100
                  }%`,
                }}
              />
            </div>
          </div>
        );

      case 'storybook-ready': {
        const readyCount = project.panels.filter((p) => p.status === 'ready').length;
        return (
          <div className="mt-3 rounded-xl border border-[var(--border-soft)] bg-[var(--paper-card)] p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {project.coverImageUrl && (
                <img
                  src={project.coverImageUrl}
                  alt={project.title}
                  className="aspect-[4/3] w-full rounded-lg border border-[var(--border-soft)] object-cover sm:w-36"
                />
              )}
              <div className="flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--stamp)]">
                  Storybook Complete
                </p>
                <h4 className="font-editorial text-xl font-bold text-[var(--ink)]">
                  {project.title}
                </h4>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {readyCount} illustrated panels with editable speech bubbles.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/book/${project.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--stamp)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--stamp-dark)]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Open Storybook Reader
                  </Link>
                </div>
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const latestWidgetIndex = new Map<string, number>();
  project.messages.forEach((m, idx) => {
    if (m.widgetType) latestWidgetIndex.set(m.widgetType, idx);
  });

  // Contextual suggestion pills above composer (authentic chatbot guidance)
  const contextualSuggestions: Array<{ label: string; onClick: () => void }> = [];
  if (project.characters.length === 0) {
    contextualSuggestions.push({
      label: 'Upload Character',
      onClick: () => setInlineUploader('character'),
    });
    contextualSuggestions.push({
      label: 'Pre-existing Character',
      onClick: () => setPresetModalKind('character'),
    });
  } else if (project.panels.length === 0) {
    contextualSuggestions.push({
      label: '+ Character',
      onClick: () => setInlineUploader('character'),
    });
    contextualSuggestions.push({
      label: '+ Setting',
      onClick: () => setInlineUploader('setting'),
    });
    contextualSuggestions.push({
      label: 'Pre-existing Setting',
      onClick: () => setPresetModalKind('setting'),
    });
    contextualSuggestions.push({
      label: 'Story & Panels →',
      onClick: () =>
        void onSendChat("Let's describe the story and choose how many panels."),
    });
  } else if (!generating.active) {
    contextualSuggestions.push({
      label: 'Generate Storybook',
      onClick: onStartGenerate,
    });
    contextualSuggestions.push({
      label: '+ Character',
      onClick: () => setInlineUploader('character'),
    });
    contextualSuggestions.push({
      label: '+ Setting',
      onClick: () => setInlineUploader('setting'),
    });
  }

  return (
    <div className="relative flex h-full flex-col bg-[var(--paper)]">
      {/* Centered Single-Column Chatbot Conversation */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 pt-6 pb-8 sm:px-6"
      >
        <div className="mx-auto max-w-2xl space-y-6">
          {project.messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLatestOfType = msg.widgetType
              ? latestWidgetIndex.get(msg.widgetType) === idx
              : true;

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[var(--ink)] px-4 py-2.5 text-sm leading-relaxed text-[var(--paper)]">
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--stamp)] font-editorial text-xs font-bold text-white">
                  漫
                </span>
                <div className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--ink)]">
                  <p className="whitespace-pre-wrap">
                    {renderFormattedText(msg.content)}
                  </p>

                  {renderWidget(msg, isLatestOfType)}

                  {msg.quickActions &&
                    msg.quickActions.length > 0 &&
                    idx === project.messages.length - 1 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {msg.quickActions.map((qa, qaIdx) => (
                          <button
                            key={qaIdx}
                            type="button"
                            disabled={sendingChat}
                            onClick={() => handleQuickAction(qa)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                              qa.variant === 'primary'
                                ? 'bg-[var(--ink)] text-white hover:opacity-85'
                                : 'border border-[var(--border-soft)] bg-[var(--paper-card)] text-[var(--ink)] hover:border-[var(--ink)]'
                            }`}
                          >
                            {qa.label}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            );
          })}

          {/* On-demand Inline Character / Setting Upload Card */}
          {inlineUploader === 'character' && (
            <div className="pl-10">
              <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
                <span>Upload Character</span>
                <button
                  type="button"
                  onClick={() => setInlineUploader(null)}
                  className="text-[var(--ink-soft)] hover:text-[var(--ink)]"
                >
                  Close
                </button>
              </div>
              <CharacterUploadWidget
                projectId={project.id}
                onProjectUpdate={(p) => {
                  setInlineUploader(null);
                  onProjectUpdate(p);
                }}
              />
            </div>
          )}

          {inlineUploader === 'setting' && (
            <div className="pl-10">
              <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
                <span>Upload Setting</span>
                <button
                  type="button"
                  onClick={() => setInlineUploader(null)}
                  className="text-[var(--ink-soft)] hover:text-[var(--ink)]"
                >
                  Close
                </button>
              </div>
              <SettingUploadWidget
                projectId={project.id}
                onProjectUpdate={(p) => {
                  setInlineUploader(null);
                  onProjectUpdate(p);
                }}
              />
            </div>
          )}

          {/* Live SSE Generation Progress */}
          {generating.active && (
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--stamp)] font-editorial text-xs font-bold text-white">
                漫
              </span>
              <div className="flex-1 rounded-xl border border-[var(--border-soft)] bg-[var(--paper-card)] p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--stamp)]" />
                    Illustrating Panel {(generating.currentIndex ?? 0) + 1} of{' '}
                    {generating.total} with consistent characters &amp; speech bubbles...
                  </span>
                  <span>
                    {generating.completed}/{generating.total}
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--paper-warm)]">
                  <div
                    className="h-full bg-[var(--stamp)] transition-all duration-300"
                    style={{
                      width: `${
                        generating.total > 0
                          ? Math.round((generating.completed / generating.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {sendingChat && (
            <div className="flex items-center gap-2.5 pl-10 text-xs text-[var(--ink-soft)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--stamp)]" />
              <span>Manga Director is thinking...</span>
            </div>
          )}
        </div>
      </div>

      {/* Floating ChatGPT/Claude-Style Bottom Composer */}
      <div className="shrink-0 bg-gradient-to-t from-[var(--paper)] via-[var(--paper)] to-transparent px-4 pt-2 pb-4 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-2">
          {/* Contextual Suggestion Pills */}
          {contextualSuggestions.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
              {contextualSuggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={s.onClick}
                  className="rounded-full border border-[var(--border-soft)] bg-[var(--paper-card)] px-3 py-1 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {/* Rounded Pill Composer Bar */}
          <form
            onSubmit={handleSubmit}
            className="relative flex items-end gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--paper-card)] px-3 py-2 shadow-[0_2px_12px_rgba(20,20,19,0.06)] focus-within:border-[var(--ink)]"
          >
            {/* + Attachment Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setAttachMenuOpen((o) => !o)}
                title="Upload or pick characters & settings"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-soft)] bg-[var(--paper)] text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
              >
                <Plus className="h-4 w-4" />
              </button>

              {attachMenuOpen && (
                <div className="absolute bottom-11 left-0 z-30 w-56 space-y-1 rounded-xl border border-[var(--border-soft)] bg-[var(--paper-card)] p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setInlineUploader('character');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-warm)]"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[var(--stamp)]" />
                    Upload Character Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setPresetModalKind('character');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-warm)]"
                  >
                    <Users className="h-3.5 w-3.5 text-[var(--stamp)]" />
                    Pick Pre-existing Character
                  </button>
                  <div className="my-1 border-t border-[var(--border-soft)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setInlineUploader('setting');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-warm)]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[var(--moss)]" />
                    Upload Setting Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setPresetModalKind('setting');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-warm)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--moss)]" />
                    Pick Pre-existing Setting
                  </button>
                </div>
              )}
            </div>

            <textarea
              id="director-chat-input"
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit(e);
                }
              }}
              placeholder="Message Manga Director... (or tap + to add photos)"
              className="max-h-32 flex-1 resize-none bg-transparent py-1.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus:outline-none"
            />

            <button
              id="director-chat-send"
              type="submit"
              disabled={sendingChat || !input.trim()}
              aria-label="Send message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-white transition-opacity hover:opacity-85 disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Pre-existing Character & Setting Picker Modal */}
      {presetModalKind && (
        <PresetPickerModal
          kind={presetModalKind}
          projectId={project.id}
          artStyle={project.artStyle}
          onClose={() => setPresetModalKind(null)}
          onSwitchToUpload={() => {
            const target = presetModalKind;
            setPresetModalKind(null);
            setInlineUploader(target);
          }}
          onProjectUpdate={onProjectUpdate}
        />
      )}
    </div>
  );
}
