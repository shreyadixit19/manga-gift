'use client';

import React, { useState } from 'react';
import { Check, Loader2, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import type { CharacterAsset, StorybookProject } from '@/types/storybook';

interface CharacterPreviewWidgetProps {
  projectId: string;
  character: CharacterAsset;
  compact?: boolean;
  onProjectUpdate: (project: StorybookProject) => void;
}

export function CharacterPreviewWidget({
  projectId,
  character,
  compact = false,
  onProjectUpdate,
}: CharacterPreviewWidgetProps) {
  const [labelInput, setLabelInput] = useState(character.label);
  const [feedback, setFeedback] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRename = async () => {
    const trimmed = labelInput.trim();
    if (!trimmed || trimmed === character.label) {
      setLabelInput(character.label);
      return;
    }
    const res = await fetch(
      `/api/projects/${projectId}/characters/${character.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: trimmed }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      onProjectUpdate(data.project);
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/characters/${character.id}/mangafy`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ feedback: feedback.trim() || undefined }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Retry failed');
      onProjectUpdate(data.project);
      setFeedback('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setRetrying(false);
    }
  };

  const handleSelectVersion = async (
    url: string,
    useOriginalAsCanonical: boolean
  ) => {
    const res = await fetch(
      `/api/projects/${projectId}/characters/${character.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activeImageUrl: url, useOriginalAsCanonical }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      onProjectUpdate(data.project);
    }
  };

  const handleDelete = async () => {
    const res = await fetch(
      `/api/projects/${projectId}/characters/${character.id}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      const data = await res.json();
      onProjectUpdate(data.project);
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-[var(--border-soft)] bg-[var(--paper-card)] p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <input
            type="text"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            onBlur={handleRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            aria-label="Character name"
            className="min-w-0 max-w-[160px] rounded-md border border-transparent bg-transparent px-1 py-0.5 font-editorial text-base font-bold text-[var(--ink)] hover:border-[var(--border-soft)] focus:border-[var(--ink)] focus:bg-white focus:outline-none"
          />
          <span className="shrink-0 rounded-full border border-[var(--border-soft)] bg-[var(--paper-warm)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
            {character.useOriginalAsCanonical
              ? 'Original Art'
              : `Manga Ref v${Math.max(1, character.retryHistoryUrls.indexOf(character.activeImageUrl) + 1)}`}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {!character.useOriginalAsCanonical && (
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="rounded-sm border border-[var(--border-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              {showCompare ? 'Hide Original' : 'Compare Original'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDelete}
            title="Remove character"
            className="rounded p-1 text-[var(--ink-soft)] hover:bg-red-50 hover:text-[var(--stamp)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Image display */}
      <div
        className={`mt-2.5 grid gap-2.5 ${
          showCompare ? 'grid-cols-2' : compact ? 'grid-cols-[96px_1fr]' : 'grid-cols-[132px_1fr]'
        }`}
      >
        {showCompare ? (
          <>
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-soft)]">
                Uploaded Original
              </p>
              <img
                src={character.originalImageUrl}
                alt={`${character.label} original`}
                className="aspect-square w-full rounded-sm border border-[var(--ink)] object-cover"
              />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--stamp)]">
                Animated Manga Ref
              </p>
              <img
                src={character.activeImageUrl}
                alt={`${character.label} manga`}
                className="aspect-square w-full rounded-sm border-2 border-[var(--ink)] object-cover"
              />
            </div>
          </>
        ) : (
          <>
            <img
              src={character.activeImageUrl}
              alt={character.label}
              className="aspect-square w-full rounded-sm border-2 border-[var(--ink)] bg-[var(--paper)] object-cover"
            />
            <div className="flex flex-col justify-between gap-2">
              <p className="line-clamp-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                {character.visualBible || character.notes || 'Locked for consistent character appearance.'}
              </p>

              {/* Retry History Strip */}
              {character.retryHistoryUrls.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase text-[var(--ink-soft)]">
                    Takes:
                  </span>
                  {character.retryHistoryUrls.map((url, idx) => {
                    const active =
                      !character.useOriginalAsCanonical &&
                      character.activeImageUrl === url;
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => handleSelectVersion(url, false)}
                        className={`inline-flex items-center gap-0.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold ${
                          active
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                            : 'border-[var(--border-soft)] bg-white text-[var(--ink-muted)] hover:border-[var(--ink)]'
                        }`}
                      >
                        {active && <Check className="h-2.5 w-2.5" />}v{idx + 1}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectVersion(character.originalImageUrl, true)
                    }
                    className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold ${
                      character.useOriginalAsCanonical
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                        : 'border-[var(--border-soft)] bg-white text-[var(--ink-muted)] hover:border-[var(--ink)]'
                    }`}
                  >
                    Original
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Retry bar */}
      <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border-soft)] pt-2.5 sm:flex-row">
        <input
          type="text"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Optional retry note (e.g., closer likeness, softer eyes, glasses)"
          className="w-full rounded-sm border border-[var(--border-soft)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--ink)] focus:outline-none"
        />
        <button
          type="button"
          disabled={retrying}
          onClick={handleRetry}
          className="manga-btn-secondary inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
        >
          {retrying ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Retrying...
            </>
          ) : character.retryHistoryUrls.length > 0 ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Manga Version
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-[var(--stamp)]" />
              Manga-fy Character
            </>
          )}
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-[var(--stamp-dark)]">{error}</p>}
    </div>
  );
}
