'use client';

import React, { useState } from 'react';
import { Loader2, Minus, PenLine, Plus, Sparkles } from 'lucide-react';
import type { StorybookProject } from '@/types/storybook';

interface StoryComposerWidgetProps {
  project: StorybookProject;
  onProjectUpdate: (project: StorybookProject) => void;
}

const PANEL_PRESETS = [4, 6, 8, 12];

export function StoryComposerWidget({
  project,
  onProjectUpdate,
}: StoryComposerWidgetProps) {
  const [storyPrompt, setStoryPrompt] = useState(project.storyPrompt || '');
  const [panelCountMode, setPanelCountMode] = useState<'fixed' | 'auto'>(
    project.panelCountMode
  );
  const [targetPanelCount, setTargetPanelCount] = useState(
    project.targetPanelCount || 6
  );
  const [loading, setLoading] = useState<'ai' | 'manual' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const insertToken = (token: string) => {
    setStoryPrompt((prev) => (prev ? `${prev} ${token}` : token));
  };

  const handleDraftWithAI = async () => {
    if (!storyPrompt.trim()) {
      setError('Describe your story first — even a few sentences is enough!');
      return;
    }
    setLoading('ai');
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/storyboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyPrompt: storyPrompt.trim(),
          panelCountMode,
          targetPanelCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not draft storyboard');
      onProjectUpdate(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Storyboard draft failed');
    } finally {
      setLoading(null);
    }
  };

  const handleWriteManually = async () => {
    const count = panelCountMode === 'fixed' ? targetPanelCount : 4;
    setLoading('manual');
    setError(null);
    try {
      // Save story prompt first
      await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyPrompt: storyPrompt.trim(),
          panelCountMode,
          targetPanelCount: count,
        }),
      });

      const defaultChars = project.characters.slice(0, 2).map((c) => c.id);
      const defaultSetting = project.settings[0]?.id ?? null;

      const panels = Array.from({ length: count }, (_, idx) => ({
        sceneDescription: `Panel ${idx + 1}: Describe what happens here...`,
        cameraNote: idx === 0 ? 'Wide establishing shot' : 'Medium shot',
        characterIds: defaultChars,
        settingId: defaultSetting,
        bubbles: [
          {
            speakerCharacterId: defaultChars[0] ?? null,
            speakerLabel: project.characters[0]?.label,
            bubbleType: 'speech' as const,
            text: `Dialogue for panel ${idx + 1}`,
          },
        ],
      }));

      const res = await fetch(`/api/projects/${project.id}/panels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panels }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create panels');
      onProjectUpdate(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize manual panels');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="mt-3 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-4 shadow-[3px_3px_0_#141413]">
      {/* Tag chips */}
      {(project.characters.length > 0 || project.settings.length > 0) && (
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[var(--ink-soft)]">
            Tap to mention:
          </span>
          {project.characters.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => insertToken(`@${c.label}`)}
              className="rounded-sm border border-[var(--ink)] bg-[var(--paper-warm)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white"
            >
              @{c.label}
            </button>
          ))}
          {project.settings.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => insertToken(`#${s.label}`)}
              className="rounded-sm border border-[var(--moss)] bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[var(--moss)] hover:bg-[var(--moss)] hover:text-white"
            >
              #{s.label}
            </button>
          ))}
        </div>
      )}

      <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
        Describe your story (or outline exact panels!)
      </label>
      <textarea
        rows={4}
        value={storyPrompt}
        onChange={(e) => setStoryPrompt(e.target.value)}
        placeholder="Tell your Manga Director the exact story you want—e.g. 'On Maya's birthday at Grandma's Kitchen, Leo tries to bake a surprise matcha cake, accidentally covers the whole kitchen in flour, and they turn it into the funniest memory ever...'"
        className="w-full rounded-sm border border-[var(--ink)] bg-white p-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
      />

      {/* Encouraged Panel Count Selector */}
      <div className="mt-3.5 rounded-sm border border-[var(--border-soft)] bg-[var(--paper-warm)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[var(--ink)]">
              How many panels?{' '}
              <span className="font-normal text-[var(--stamp)]">
                (Recommended: pick a length)
              </span>
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {panelCountMode === 'fixed'
                ? `${targetPanelCount} panels ≈ ${Math.ceil(targetPanelCount / 2)} cozy desktop storybook spreads`
                : 'AI will pick the ideal pacing (usually 4–10 panels)'}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setPanelCountMode((m) => (m === 'fixed' ? 'auto' : 'fixed'))
            }
            className={`rounded-sm border px-2.5 py-1 text-[11px] font-semibold ${
              panelCountMode === 'auto'
                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                : 'border-[var(--ink)] bg-white text-[var(--ink)] hover:bg-[var(--paper)]'
            }`}
          >
            {panelCountMode === 'auto' ? '✓ Let AI decide' : 'Or let AI decide'}
          </button>
        </div>

        {panelCountMode === 'fixed' && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {PANEL_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setTargetPanelCount(n)}
                className={`rounded-sm border px-3 py-1 text-xs font-bold ${
                  targetPanelCount === n
                    ? 'border-[var(--ink)] bg-[var(--stamp)] text-white shadow-[2px_2px_0_#141413]'
                    : 'border-[var(--ink)] bg-white text-[var(--ink)] hover:bg-[var(--paper)]'
                }`}
              >
                {n} panels
              </button>
            ))}

            <div className="ml-auto inline-flex items-center rounded-sm border border-[var(--ink)] bg-white">
              <button
                type="button"
                onClick={() => setTargetPanelCount((c) => Math.max(2, c - 1))}
                className="p-1.5 hover:bg-[var(--paper-warm)]"
                aria-label="Decrease panels"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="min-w-[2.2rem] text-center text-xs font-bold">
                {targetPanelCount}
              </span>
              <button
                type="button"
                onClick={() => setTargetPanelCount((c) => Math.min(16, c + 1))}
                className="p-1.5 hover:bg-[var(--paper-warm)]"
                aria-label="Increase panels"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium text-[var(--stamp-dark)]">
          {error}
        </p>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={loading !== null}
          onClick={handleWriteManually}
          className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
        >
          {loading === 'manual' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <PenLine className="h-3.5 w-3.5" />
          )}
          Write Each Panel Myself
        </button>

        <button
          type="button"
          disabled={loading !== null}
          onClick={handleDraftWithAI}
          className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-4 py-1.5 text-xs font-semibold disabled:opacity-60"
        >
          {loading === 'ai' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Drafting Storyboard...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Draft Storyboard with AI
            </>
          )}
        </button>
      </div>
    </div>
  );
}
