'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ImagePlus,
  Loader2,
  MapPin,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  ArtStyle,
  ChatMessage,
  QuickAction,
  StorybookProject,
} from '@/types/storybook';
import { CharacterPreviewWidget } from './widgets/CharacterPreviewWidget';
import { CharacterUploadWidget } from './widgets/CharacterUploadWidget';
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
  // Light inline bold rendering (**text**) without unsafe HTML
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
  const [inlineDrawer, setInlineDrawer] = useState<
    'character' | 'setting' | null
  >(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [project.messages.length, inlineDrawer, generating.completed, sendingChat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sendingChat) return;
    setInput('');
    setInlineDrawer(null);
    await onSendChat(trimmed);
  };

  const handleQuickAction = async (qa: QuickAction) => {
    if (qa.action === 'open-character-upload') {
      setInlineDrawer('character');
      return;
    }
    if (qa.action === 'open-setting-upload') {
      setInlineDrawer('setting');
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
      setInlineDrawer(null);
      await onSendChat(qa.prompt);
    }
  };

  const renderWidget = (msg: ChatMessage, isLatestOfType: boolean) => {
    switch (msg.widgetType) {
      case 'style-picker':
        return (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {(
              [
                {
                  id: 'bw-manga' as const,
                  title: 'Classic B&W Manga',
                  desc: 'Crisp G-pen ink & halftone screentones',
                },
                {
                  id: 'color-anime' as const,
                  title: 'Full-Color Anime',
                  desc: 'Warm cel-shaded storybook color palette',
                },
              ] as const
            ).map((opt) => {
              const active = project.artStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateStyle(opt.id)}
                  className={`rounded-sm border-2 p-3 text-left transition-all ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--paper-card)] shadow-[3px_3px_0_#D93829]'
                      : 'border-[var(--border-soft)] bg-[var(--paper)] hover:border-[var(--ink)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--ink)]">
                      {opt.title}
                    </span>
                    {active && (
                      <span className="rounded-sm bg-[var(--stamp)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        );

      case 'character-uploader':
        return (
          <CharacterUploadWidget
            projectId={project.id}
            onProjectUpdate={onProjectUpdate}
          />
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
          <SettingUploadWidget
            projectId={project.id}
            onProjectUpdate={onProjectUpdate}
          />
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
              (Storyboard updated below — view latest version in chat or the Studio Canvas)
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
          <div className="mt-3 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-3.5 shadow-[3px_3px_0_#141413]">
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
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-[var(--ink)] bg-[var(--paper-warm)]">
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
          <div className="mt-3 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-4 shadow-[4px_4px_0_#141413]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {project.coverImageUrl && (
                <img
                  src={project.coverImageUrl}
                  alt={project.title}
                  className="aspect-[4/3] w-full rounded-sm border-2 border-[var(--ink)] object-cover sm:w-36"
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
                  Flip through in Storybook or Manga Grid mode, or share your gift link.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/book/${project.id}`}
                    className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-4 py-1.5 text-xs font-semibold"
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

  // Track latest index per widgetType so stale heavy editors collapse cleanly
  const latestWidgetIndex = new Map<string, number>();
  project.messages.forEach((m, idx) => {
    if (m.widgetType) latestWidgetIndex.set(m.widgetType, idx);
  });

  return (
    <div className="flex h-full flex-col bg-[var(--paper)]">
      {/* Chat thread */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6"
      >
        {project.messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          const isLatestOfType = msg.widgetType
            ? latestWidgetIndex.get(msg.widgetType) === idx
            : true;

          return (
            <div
              key={msg.id}
              className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={
                  isUser
                    ? 'max-w-[85%] rounded-sm border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-2.5 text-sm text-[var(--paper)] shadow-[3px_3px_0_#D93829]'
                    : 'w-full max-w-2xl'
                }
              >
                {!isUser && (
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-sm border border-[var(--ink)] bg-[var(--stamp)] font-editorial text-xs font-bold text-white">
                      漫
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                      Manga Director
                    </span>
                  </div>
                )}

                <div
                  className={
                    isUser
                      ? 'whitespace-pre-wrap leading-relaxed'
                      : 'rounded-sm border border-[var(--border-soft)] bg-[var(--paper-card)] px-4 py-3 text-sm leading-relaxed text-[var(--ink-muted)]'
                  }
                >
                  <p className="whitespace-pre-wrap">
                    {renderFormattedText(msg.content)}
                  </p>

                  {!isUser && renderWidget(msg, isLatestOfType)}

                  {!isUser &&
                    msg.quickActions &&
                    msg.quickActions.length > 0 &&
                    idx === project.messages.length - 1 && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-soft)] pt-3">
                        {msg.quickActions.map((qa, qaIdx) => (
                          <button
                            key={qaIdx}
                            type="button"
                            disabled={sendingChat}
                            onClick={() => handleQuickAction(qa)}
                            className={`rounded-sm px-3 py-1.5 text-xs font-semibold ${
                              qa.variant === 'primary'
                                ? 'manga-btn-primary'
                                : 'manga-btn-secondary'
                            }`}
                          >
                            {qa.label}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Quick inline upload drawer triggered from toolbar or chips */}
        {inlineDrawer === 'character' && (
          <div className="max-w-2xl">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
              <span>Add Character</span>
              <button
                type="button"
                onClick={() => setInlineDrawer(null)}
                className="text-[var(--ink-soft)] hover:text-[var(--ink)]"
              >
                Close
              </button>
            </div>
            <CharacterUploadWidget
              projectId={project.id}
              onProjectUpdate={(p) => {
                setInlineDrawer(null);
                onProjectUpdate(p);
              }}
            />
          </div>
        )}

        {inlineDrawer === 'setting' && (
          <div className="max-w-2xl">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
              <span>Add Setting</span>
              <button
                type="button"
                onClick={() => setInlineDrawer(null)}
                className="text-[var(--ink-soft)] hover:text-[var(--ink)]"
              >
                Close
              </button>
            </div>
            <SettingUploadWidget
              projectId={project.id}
              onProjectUpdate={(p) => {
                setInlineDrawer(null);
                onProjectUpdate(p);
              }}
            />
          </div>
        )}

        {/* Live generation banner if running */}
        {generating.active && (
          <div className="max-w-2xl rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-4 shadow-[3px_3px_0_#141413]">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--ink)]">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--stamp)]" />
                Drawing Panel {(generating.currentIndex ?? 0) + 1} of{' '}
                {generating.total} with character consistency &amp; speech bubbles...
              </span>
              <span>
                {generating.completed}/{generating.total}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full border border-[var(--ink)] bg-[var(--paper-warm)]">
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
        )}

        {sendingChat && (
          <div className="flex items-center gap-2 text-xs text-[var(--ink-soft)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--stamp)]" />
            <span>Manga Director is thinking...</span>
          </div>
        )}
      </div>

      {/* Bottom conversational composer + quick upload shortcuts */}
      <div className="border-t-2 border-[var(--ink)] bg-[var(--paper-card)] p-3 sm:px-5">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setInlineDrawer((d) => (d === 'character' ? null : 'character'))
            }
            className="inline-flex items-center gap-1 rounded-sm border border-[var(--ink)] bg-[var(--paper)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--paper-warm)]"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[var(--stamp)]" />
            + Character
          </button>
          <button
            type="button"
            onClick={() =>
              setInlineDrawer((d) => (d === 'setting' ? null : 'setting'))
            }
            className="inline-flex items-center gap-1 rounded-sm border border-[var(--ink)] bg-[var(--paper)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--paper-warm)]"
          >
            <MapPin className="h-3.5 w-3.5 text-[var(--moss)]" />
            + Setting
          </button>
          <button
            type="button"
            disabled={sendingChat}
            onClick={() => onSendChat("Let's describe the story and pick how many panels.")}
            className="inline-flex items-center gap-1 rounded-sm border border-[var(--border-soft)] bg-white px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
          >
            Story &amp; Panels
          </button>
          {project.panels.length > 0 && !generating.active && (
            <button
              type="button"
              onClick={onStartGenerate}
              className="ml-auto inline-flex items-center gap-1 rounded-sm border border-[var(--ink)] bg-[var(--stamp)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--stamp-dark)]"
            >
              <Sparkles className="h-3 w-3" />
              Generate Panels
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            id="director-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Ask anything freeform — e.g. "Switch to color anime", "Retry Maya with glasses", or describe your story...'
            className="w-full rounded-sm border-2 border-[var(--ink)] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
          />
          <button
            id="director-chat-send"
            type="submit"
            disabled={sendingChat || !input.trim()}
            className="manga-btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-sm px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
