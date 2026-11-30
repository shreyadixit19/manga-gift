'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Layers,
  X,
} from 'lucide-react';
import type { AIMode, ArtStyle, StorybookProject } from '@/types/storybook';
import { DirectorChatPane } from '@/components/chat/DirectorChatPane';
import { LiveStudioCanvas } from './LiveStudioCanvas';

interface StudioWorkspaceProps {
  initialProject: StorybookProject;
  aiMode: AIMode;
}

export function StudioWorkspace({
  initialProject,
  aiMode,
}: StudioWorkspaceProps) {
  const [project, setProject] = useState<StorybookProject>(initialProject);
  const [titleInput, setTitleInput] = useState(initialProject.title);
  const [sendingChat, setSendingChat] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [generating, setGenerating] = useState<{
    active: boolean;
    completed: number;
    total: number;
    currentIndex: number | null;
  }>({
    active: false,
    completed: initialProject.panels.filter((p) => p.status === 'ready').length,
    total: initialProject.panels.length,
    currentIndex: null,
  });

  const handleSaveTitle = async () => {
    const trimmed = titleInput.trim();
    if (!trimmed || trimmed === project.title) return;
    const res = await fetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: trimmed }),
    });
    if (res.ok) {
      const data = await res.json();
      setProject(data.project);
    }
  };

  const handleUpdateStyle = async (artStyle: ArtStyle) => {
    const res = await fetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ artStyle }),
    });
    if (res.ok) {
      const data = await res.json();
      setProject(data.project);
    }
  };

  const handleStartGenerate = async () => {
    if (generating.active || project.panels.length === 0) return;

    setGenerating({
      active: true,
      completed: 0,
      total: project.panels.length,
      currentIndex: 0,
    });

    try {
      const res = await fetch(`/api/projects/${project.id}/generate`, {
        method: 'POST',
      });
      if (!res.ok || !res.body) {
        setGenerating((g) => ({ ...g, active: false }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const eventMatch = chunk.match(/^event:\s*(.+)$/m);
          const dataMatch = chunk.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;
          const eventName = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]);

          if (eventName === 'panel_start') {
            setGenerating((g) => ({
              ...g,
              currentIndex: payload.index,
              total: payload.total,
            }));
          } else if (eventName === 'panel_complete') {
            setGenerating((g) => ({
              ...g,
              completed: g.completed + 1,
            }));
            setProject((prev) => ({
              ...prev,
              panels: prev.panels.map((p) =>
                p.id === payload.panel.id ? payload.panel : p
              ),
              coverImageUrl: prev.coverImageUrl || payload.panel.imageUrl,
            }));
          } else if (eventName === 'done' && payload.project) {
            setProject(payload.project);
            setTitleInput(payload.project.title);
          }
        }
      }
    } finally {
      setGenerating((g) => ({ ...g, active: false, currentIndex: null }));
    }
  };

  const handleSendChat = async (text: string) => {
    setSendingChat(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.project) {
        setProject(data.project);
        setTitleInput(data.project.title);
      }
      if (data.clientAction === 'trigger-generation') {
        void handleStartGenerate();
      }
    } finally {
      setSendingChat(false);
    }
  };

  const readyPanelCount = project.panels.filter((p) => p.status === 'ready').length;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--paper)]">
      {/* Studio Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[var(--ink)] bg-[var(--paper-card)] px-3 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[var(--ink)] bg-[var(--paper)] hover:bg-[var(--paper-warm)]"
            title="Back to Bookshelf"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            onBlur={handleSaveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            aria-label="Storybook title"
            className="min-w-0 truncate rounded-sm border border-transparent bg-transparent px-1.5 py-0.5 font-editorial text-base font-bold text-[var(--ink)] hover:border-[var(--border-soft)] focus:border-[var(--ink)] focus:bg-white focus:outline-none sm:text-lg"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Style quick-pill on desktop */}
          <div className="hidden items-center overflow-hidden rounded-sm border border-[var(--ink)] sm:flex">
            <button
              type="button"
              onClick={() => handleUpdateStyle('bw-manga')}
              className={`px-2.5 py-1 text-[11px] font-semibold ${
                project.artStyle === 'bw-manga'
                  ? 'bg-[var(--ink)] text-white'
                  : 'bg-white text-[var(--ink-muted)] hover:bg-[var(--paper-warm)]'
              }`}
            >
              B&amp;W Manga
            </button>
            <button
              type="button"
              onClick={() => handleUpdateStyle('color-anime')}
              className={`px-2.5 py-1 text-[11px] font-semibold ${
                project.artStyle === 'color-anime'
                  ? 'bg-[var(--ink)] text-white'
                  : 'bg-white text-[var(--ink-muted)] hover:bg-[var(--paper-warm)]'
              }`}
            >
              Color Anime
            </button>
          </div>

          <span className="hidden rounded-sm border border-[var(--border-soft)] bg-[var(--paper)] px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] md:inline">
            {aiMode === 'gemini' ? 'Gemini Live' : 'Demo Mode'}
          </span>

          {/* Mobile canvas drawer button */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-semibold lg:hidden"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>
              Studio ({project.characters.length}·{project.panels.length})
            </span>
          </button>

          {readyPanelCount > 0 && (
            <Link
              href={`/book/${project.id}`}
              className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Storybook</span>
            </Link>
          )}
        </div>
      </header>

      {/* Main Split-Screen Workspace (Desktop) / Chat-First (Mobile) */}
      <div className="relative flex min-h-0 flex-1">
        <section className="flex h-full min-w-0 flex-1 flex-col lg:w-[58%] lg:flex-none lg:border-r-2 lg:border-[var(--ink)]">
          <DirectorChatPane
            project={project}
            generating={generating}
            onProjectUpdate={(p) => {
              setProject(p);
              setTitleInput(p.title);
            }}
            onSendChat={handleSendChat}
            onUpdateStyle={handleUpdateStyle}
            onStartGenerate={handleStartGenerate}
            sendingChat={sendingChat}
          />
        </section>

        <aside className="hidden h-full flex-1 lg:block">
          <LiveStudioCanvas
            project={project}
            onProjectUpdate={(p) => {
              setProject(p);
              setTitleInput(p.title);
            }}
            onStartGenerate={handleStartGenerate}
          />
        </aside>

        {/* Mobile slide-over Live Studio Canvas drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/45 lg:hidden">
            <div className="flex h-full w-full max-w-md flex-col border-l-2 border-[var(--ink)] bg-[var(--paper-warm)]">
              <div className="flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--paper-card)] px-4 py-3">
                <span className="font-editorial text-base font-bold">
                  Live Studio Canvas
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-sm border border-[var(--ink)] p-1 hover:bg-[var(--paper-warm)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <LiveStudioCanvas
                  project={project}
                  onProjectUpdate={(p) => {
                    setProject(p);
                    setTitleInput(p.title);
                  }}
                  onStartGenerate={() => {
                    setMobileDrawerOpen(false);
                    void handleStartGenerate();
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
