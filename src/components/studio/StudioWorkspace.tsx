'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Layers,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';
import type {
  AIMode,
  ArtStyle,
  StorybookProject,
  UserAccount,
} from '@/types/storybook';
import { DirectorChatPane } from '@/components/chat/DirectorChatPane';
import { LiveStudioCanvas } from './LiveStudioCanvas';

interface StudioWorkspaceProps {
  initialProject: StorybookProject;
  aiMode: AIMode;
  currentUser: UserAccount | null;
}

export function StudioWorkspace({
  initialProject,
  aiMode,
  currentUser,
}: StudioWorkspaceProps) {
  const router = useRouter();
  const [user, setUser] = useState<UserAccount | null>(currentUser);
  const [signingOut, setSigningOut] = useState(false);
  const [project, setProject] = useState<StorybookProject>(initialProject);
  const [titleInput, setTitleInput] = useState(initialProject.title);
  const [sendingChat, setSendingChat] = useState(false);
  const [canvasDrawerOpen, setCanvasDrawerOpen] = useState(false);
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

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setUser(null);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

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

  const handleStartGenerate = async (onlyPending = false) => {
    if (generating.active || project.panels.length === 0) return;

    const pendingCount = onlyPending
      ? project.panels.filter((p) => p.status !== 'ready' || !p.imageUrl).length
      : project.panels.length;
    if (pendingCount === 0) return;

    setGenerating({
      active: true,
      completed: 0,
      total: pendingCount,
      currentIndex: 0,
    });

    try {
      const url = onlyPending
        ? `/api/projects/${project.id}/generate?onlyPending=true`
        : `/api/projects/${project.id}/generate`;
      const res = await fetch(url, {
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

  const readyPanelCount = project.panels.filter(
    (p) => p.status === 'ready'
  ).length;

  const userInitial =
    user?.displayName?.trim()?.charAt(0).toUpperCase() ||
    user?.email?.charAt(0).toUpperCase() ||
    'U';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--paper)]">
      {/* Minimal Chatbot Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-soft)] bg-[var(--paper)]/95 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--paper-card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
            title="Back to My Creations"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">My Creations</span>
          </Link>

          <div className="min-w-0">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              aria-label="Storybook title"
              className="block w-full min-w-0 truncate rounded-md border border-transparent bg-transparent px-1 py-0.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--border-soft)] focus:border-[var(--ink)] focus:bg-white focus:outline-none sm:text-base"
            />
            <p className="px-1 text-[11px] text-[var(--ink-soft)]">
              {project.artStyle === 'bw-manga'
                ? 'Classic B&W Manga'
                : 'Full-Color Anime'}{' '}
              · {aiMode === 'gemini' ? 'Gemini Live' : 'Demo Mode'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setCanvasDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--paper-card)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
          >
            <Layers className="h-3.5 w-3.5 text-[var(--stamp)]" />
            <span>
              Cast {project.characters.length} · Settings{' '}
              {project.settings.length}
              {project.panels.length > 0 ? ` · ${project.panels.length} Panels` : ''}
            </span>
          </button>

          {readyPanelCount > 0 && (
            <Link
              href={`/book/${project.id}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--stamp)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--stamp-dark)]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Read Book</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--paper-card)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                title={`Signed in as ${user.displayName} (${user.email})`}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--stamp)] text-[10px] font-bold text-white">
                  {userInitial}
                </span>
                <span className="hidden max-w-[96px] truncate md:inline">
                  {user.displayName}
                </span>
              </span>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                title="Sign Out"
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-soft)] bg-[var(--paper-card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)] disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href={`/auth?next=/studio/${project.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink)] bg-[var(--paper-card)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--paper-warm)]"
            >
              <LogIn className="h-3.5 w-3.5 text-[var(--stamp)]" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </header>

      {/* Main Chat-First Studio */}
      <div className="relative flex min-h-0 flex-1">
        <section className="flex h-full min-w-0 flex-1 flex-col">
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

        {/* Slide-over Studio Canvas Drawer (Cast, Settings, Panels & Draggable Speech Bubbles) */}
        {canvasDrawerOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/40"
            onClick={() => setCanvasDrawerOpen(false)}
          >
            <div
              className="flex h-full w-full max-w-lg flex-col border-l border-[var(--ink)] bg-[var(--paper-warm)] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[var(--border-soft)] bg-[var(--paper-card)] px-4 py-3">
                <span className="font-editorial text-base font-bold text-[var(--ink)]">
                  Cast, Settings &amp; Panels
                </span>
                <button
                  type="button"
                  onClick={() => setCanvasDrawerOpen(false)}
                  className="rounded-full p-1.5 text-[var(--ink-soft)] hover:bg-[var(--paper-warm)] hover:text-[var(--ink)]"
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
                  onStartGenerate={(onlyPending) => {
                    setCanvasDrawerOpen(false);
                    void handleStartGenerate(onlyPending);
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
