'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  PanelItem,
  SpeechBubble,
  StorybookProject,
} from '@/types/storybook';
import { SpeechBubbleOverlay } from '@/components/bubbles/SpeechBubbleOverlay';
import { CharacterPreviewWidget } from '@/components/chat/widgets/CharacterPreviewWidget';
import { SettingPreviewWidget } from '@/components/chat/widgets/SettingPreviewWidget';

interface LiveStudioCanvasProps {
  project: StorybookProject;
  onProjectUpdate: (project: StorybookProject) => void;
  onStartGenerate: (onlyPending?: boolean) => void;
}

export function LiveStudioCanvas({
  project,
  onProjectUpdate,
  onStartGenerate,
}: LiveStudioCanvasProps) {
  const [tab, setTab] = useState<'cast' | 'panels'>(
    project.panels.length > 0 ? 'panels' : 'cast'
  );
  const [regenId, setRegenId] = useState<string | null>(null);
  const [addingPanel, setAddingPanel] = useState(false);
  const [dedication, setDedication] = useState(project.dedication || '');
  const [savingDedication, setSavingDedication] = useState(false);

  const readyPanels = project.panels.filter((p) => p.status === 'ready');

  const handleAddExtraPanel = async () => {
    if (project.panels.length >= 16 || addingPanel) return;
    setAddingPanel(true);
    try {
      const nextNum = project.panels.length + 1;
      const nextPanels = [
        ...project.panels,
        {
          sceneDescription: `Panel ${nextNum}: Continue the story with ${project.characters.map((c) => c.label).join(' and ') || 'our characters'}.`,
          cameraNote: 'Medium two-shot',
          characterIds: project.characters.slice(0, 2).map((c) => c.id),
          settingId: project.settings[0]?.id ?? null,
          imageUrl: null,
          bubbles: [
            {
              speakerCharacterId: project.characters[0]?.id ?? null,
              speakerLabel: project.characters[0]?.label,
              bubbleType: 'speech' as const,
              text: `Line for panel ${nextNum}`,
              anchorX: 28,
              anchorY: 20,
              tailTargetX: 36,
              tailTargetY: 44,
            },
          ],
          status: 'draft' as const,
        },
      ];
      const res = await fetch(`/api/projects/${project.id}/panels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panels: nextPanels }),
      });
      if (res.ok) {
        const data = await res.json();
        onProjectUpdate(data.project);
      }
    } finally {
      setAddingPanel(false);
    }
  };

  const handleBubblesChange = async (
    panel: PanelItem,
    nextBubbles: SpeechBubble[]
  ) => {
    // Optimistically update UI right away
    const optimistic: StorybookProject = {
      ...project,
      panels: project.panels.map((p) =>
        p.id === panel.id ? { ...p, bubbles: nextBubbles } : p
      ),
    };
    onProjectUpdate(optimistic);

    await fetch(`/api/projects/${project.id}/panels/${panel.id}/bubbles`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bubbles: nextBubbles }),
    });
  };

  const handleRegeneratePanel = async (panelId: string) => {
    setRegenId(panelId);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/panels/${panelId}/regenerate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      if (res.ok) {
        const data = await res.json();
        onProjectUpdate(data.project);
      }
    } finally {
      setRegenId(null);
    }
  };

  const handleSaveDedication = async () => {
    setSavingDedication(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dedication }),
      });
      if (res.ok) {
        const data = await res.json();
        onProjectUpdate(data.project);
      }
    } finally {
      setSavingDedication(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[var(--paper-warm)]">
      {/* Canvas tab bar */}
      <div className="flex items-center justify-between border-b-2 border-[var(--ink)] bg-[var(--paper-card)] px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('cast')}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-semibold ${
              tab === 'cast'
                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                : 'border-[var(--border-soft)] bg-white text-[var(--ink-muted)] hover:border-[var(--ink)]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Cast &amp; World ({project.characters.length + project.settings.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('panels')}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-semibold ${
              tab === 'panels'
                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                : 'border-[var(--border-soft)] bg-white text-[var(--ink-muted)] hover:border-[var(--ink)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Panels ({readyPanels.length}/{project.panels.length})
          </button>
        </div>

        {readyPanels.length > 0 && (
          <Link
            href={`/book/${project.id}`}
            className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-semibold"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Read Book
          </Link>
        )}
      </div>

      {/* Canvas content */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'cast' ? (
          <div className="space-y-5">
            {/* Gift dedication note */}
            <div className="rounded-sm border border-[var(--ink)] bg-[var(--paper-card)] p-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Gift Cover Dedication
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={dedication}
                  onChange={(e) => setDedication(e.target.value)}
                  placeholder="For Mom — thank you for every kitchen adventure!"
                  className="w-full rounded-sm border border-[var(--border-soft)] bg-white px-2.5 py-1 text-xs focus:border-[var(--ink)] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingDedication}
                  onClick={handleSaveDedication}
                  className="rounded-sm border border-[var(--ink)] bg-[var(--paper)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--paper-warm)]"
                >
                  {savingDedication ? '...' : 'Save'}
                </button>
              </div>
            </div>

            <div>
              <h3 className="font-editorial text-lg font-semibold text-[var(--ink)]">
                Characters ({project.characters.length})
              </h3>
              {project.characters.length === 0 ? (
                <p className="mt-2 rounded-sm border border-dashed border-[var(--border-soft)] bg-[var(--paper-card)] p-4 text-xs text-[var(--ink-muted)]">
                  No characters uploaded yet. Upload your first character in the
                  chat on the left!
                </p>
              ) : (
                <div className="space-y-2">
                  {project.characters.map((char) => (
                    <CharacterPreviewWidget
                      key={char.id}
                      projectId={project.id}
                      character={char}
                      compact
                      onProjectUpdate={onProjectUpdate}
                    />
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-editorial text-lg font-semibold text-[var(--ink)]">
                Settings ({project.settings.length})
              </h3>
              {project.settings.length === 0 ? (
                <p className="mt-2 rounded-sm border border-dashed border-[var(--border-soft)] bg-[var(--paper-card)] p-4 text-xs text-[var(--ink-muted)]">
                  No setting images added yet. Upload places that matter, or let
                  the AI imagine them from your story.
                </p>
              ) : (
                <div className="space-y-2">
                  {project.settings.map((setting) => (
                    <SettingPreviewWidget
                      key={setting.id}
                      projectId={project.id}
                      setting={setting}
                      onProjectUpdate={onProjectUpdate}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {project.panels.length === 0 ? (
              <div className="rounded-sm border border-dashed border-[var(--border-soft)] bg-[var(--paper-card)] p-6 text-center">
                <p className="font-editorial text-base font-semibold text-[var(--ink)]">
                  No panels drafted yet
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Describe your story in chat or use the Story &amp; Panels card
                  to pick a panel count and draft your storyboard.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[var(--ink)] bg-[var(--paper-card)] px-3 py-2">
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    Generated Panels: {readyPanels.length} / {project.panels.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={addingPanel || project.panels.length >= 16}
                      onClick={handleAddExtraPanel}
                      className="manga-btn-secondary inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                    >
                      {addingPanel ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      Add Panel
                    </button>
                    {readyPanels.length < project.panels.length && (
                      <button
                        type="button"
                        onClick={() => onStartGenerate(readyPanels.length > 0)}
                        className="manga-btn-primary inline-flex items-center gap-1 rounded-sm px-3 py-1 text-xs font-semibold"
                      >
                        <Sparkles className="h-3 w-3" />
                        {readyPanels.length > 0 ? 'Generate New Panels' : 'Generate All'}
                      </button>
                    )}
                  </div>
                </div>

                {project.panels.map((panel, idx) => (
                  <div
                    key={panel.id}
                    className="manga-frame-sm overflow-hidden rounded-sm"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--ink)] bg-[var(--paper)] px-3 py-1.5">
                      <span className="font-editorial text-sm font-bold text-[var(--ink)]">
                        Panel {idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-soft)]">
                          {panel.status}
                        </span>
                        {panel.imageUrl && (
                          <button
                            type="button"
                            disabled={regenId === panel.id}
                            onClick={() => handleRegeneratePanel(panel.id)}
                            className="inline-flex items-center gap-1 rounded-sm border border-[var(--ink)] bg-white px-2 py-0.5 text-[11px] font-semibold hover:bg-[var(--paper-warm)]"
                          >
                            {regenId === panel.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3 w-3" />
                            )}
                            Retry
                          </button>
                        )}
                      </div>
                    </div>

                    {panel.imageUrl ? (
                      <div className="relative aspect-[4/3] w-full bg-[var(--paper)]">
                        <img
                          src={panel.imageUrl}
                          alt={`Panel ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <SpeechBubbleOverlay
                          bubbles={panel.bubbles}
                          editable
                          characters={project.characters}
                          onChange={(next) => handleBubblesChange(panel, next)}
                        />
                      </div>
                    ) : (
                      <div className="p-3">
                        <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                          {panel.sceneDescription}
                        </p>
                        {panel.bubbles.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {panel.bubbles.map((b) => (
                              <p
                                key={b.id}
                                className="rounded-sm border border-[var(--border-soft)] bg-[var(--paper)] px-2 py-1 font-comic text-xs text-[var(--ink)]"
                              >
                                {b.speakerLabel ? `${b.speakerLabel}: ` : ''}
                                &ldquo;{b.text}&rdquo;
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
