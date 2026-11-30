'use client';

import React, { useState } from 'react';
import { Loader2, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import type { SettingAsset, StorybookProject } from '@/types/storybook';

interface SettingPreviewWidgetProps {
  projectId: string;
  setting: SettingAsset;
  onProjectUpdate: (project: StorybookProject) => void;
}

export function SettingPreviewWidget({
  projectId,
  setting,
  onProjectUpdate,
}: SettingPreviewWidgetProps) {
  const [stylizing, setStylizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStylize = async () => {
    setStylizing(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/settings/${setting.id}/stylize`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Stylization failed');
      onProjectUpdate(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stylization failed');
    } finally {
      setStylizing(false);
    }
  };

  const handleToggleOriginal = async (useOriginal: boolean) => {
    const res = await fetch(
      `/api/projects/${projectId}/settings/${setting.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ useOriginalAsCanonical: useOriginal }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      onProjectUpdate(data.project);
    }
  };

  const handleDelete = async () => {
    const res = await fetch(
      `/api/projects/${projectId}/settings/${setting.id}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      const data = await res.json();
      onProjectUpdate(data.project);
    }
  };

  return (
    <div className="mt-3 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-3 shadow-[3px_3px_0_#141413]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-editorial text-base font-bold text-[var(--ink)]">
            {setting.label}
          </span>
          <span className="rounded-sm border border-[var(--ink)] bg-[var(--paper-warm)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
            {setting.useOriginalAsCanonical ? 'Photo Reference' : 'Manga Background'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleDelete}
          title="Remove setting"
          className="rounded p-1 text-[var(--ink-soft)] hover:bg-red-50 hover:text-[var(--stamp)]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 grid gap-3 sm:grid-cols-[150px_1fr]">
        <img
          src={setting.activeImageUrl}
          alt={setting.label}
          className="aspect-[4/3] w-full rounded-sm border-2 border-[var(--ink)] object-cover"
        />
        <div className="flex flex-col justify-between gap-2">
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            {setting.visualSummary || setting.notes || 'Ready to use in any panel of your story.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={stylizing}
              onClick={handleStylize}
              className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-semibold disabled:opacity-60"
            >
              {stylizing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Stylizing...
                </>
              ) : setting.retryHistoryUrls.length > 0 ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Manga Background
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[var(--stamp)]" />
                  Stylize as Manga Background
                </>
              )}
            </button>

            {setting.retryHistoryUrls.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  handleToggleOriginal(!setting.useOriginalAsCanonical)
                }
                className="rounded-sm border border-[var(--border-soft)] px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--ink)]"
              >
                {setting.useOriginalAsCanonical ? 'Use Manga Version' : 'Use Original'}
              </button>
            )}
          </div>
          {error && <p className="text-xs text-[var(--stamp-dark)]">{error}</p>}
        </div>
      </div>
    </div>
  );
}
