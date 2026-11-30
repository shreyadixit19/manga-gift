'use client';

import React, { useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import {
  PRESET_CHARACTER_CATALOG,
  PRESET_SETTING_CATALOG,
  presetCharacterPreviewUrl,
  presetSettingPreviewUrl,
} from '@/lib/presets-catalog';
import type { ArtStyle, StorybookProject } from '@/types/storybook';

interface PresetPickerModalProps {
  kind: 'character' | 'setting';
  projectId: string;
  artStyle: ArtStyle;
  onClose: () => void;
  onSwitchToUpload: () => void;
  onProjectUpdate: (project: StorybookProject) => void;
}

export function PresetPickerModal({
  kind,
  projectId,
  artStyle,
  onClose,
  onSwitchToUpload,
  onProjectUpdate,
}: PresetPickerModalProps) {
  const [customLabel, setCustomLabel] = useState('');
  const [addingId, setAddingId] = useState<string | null>(null);

  const handleSelect = async (presetId: string) => {
    setAddingId(presetId);
    try {
      const endpoint =
        kind === 'character'
          ? `/api/projects/${projectId}/characters/preset`
          : `/api/projects/${projectId}/settings/preset`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          presetId,
          label: customLabel.trim() || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onProjectUpdate(data.project);
        onClose();
      }
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--ink)] bg-[var(--paper-card)] p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-editorial text-lg font-bold text-[var(--ink)]">
            {kind === 'character'
              ? 'Select a Pre-existing Character'
              : 'Select a Pre-existing Setting'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[var(--ink-soft)] hover:bg-[var(--paper-warm)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
            Optional custom name (leave blank to use default name)
          </label>
          <input
            type="text"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder={
              kind === 'character'
                ? 'e.g., Rename Hana to Priya...'
                : 'e.g., Rename Kyoto Cafe to Our Corner Cafe...'
            }
            className="w-full rounded-xl border border-[var(--border-soft)] bg-white px-3 py-1.5 text-sm focus:border-[var(--ink)] focus:outline-none"
          />
        </div>

        <div className="mt-4 grid max-h-80 grid-cols-2 gap-3 overflow-y-auto pr-1">
          {kind === 'character'
            ? PRESET_CHARACTER_CATALOG.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={addingId !== null}
                  onClick={() => handleSelect(p.id)}
                  className="flex flex-col items-start gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--paper)] p-2.5 text-left transition-colors hover:border-[var(--ink)] disabled:opacity-60"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-[var(--border-soft)] bg-white">
                    <img
                      src={presetCharacterPreviewUrl(p, artStyle)}
                      alt={p.defaultLabel}
                      className="h-full w-full object-cover"
                    />
                    {addingId === p.id && (
                      <div className="absolute inset-0 flex items-center justify-center bg-white/75">
                        <Loader2 className="h-5 w-5 animate-spin text-[var(--stamp)]" />
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[var(--ink)]">
                      {p.defaultLabel}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {p.tagline}
                    </div>
                  </div>
                </button>
              ))
            : PRESET_SETTING_CATALOG.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={addingId !== null}
                  onClick={() => handleSelect(p.id)}
                  className="flex flex-col items-start gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--paper)] p-2.5 text-left transition-colors hover:border-[var(--ink)] disabled:opacity-60"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[var(--border-soft)] bg-white">
                    <img
                      src={presetSettingPreviewUrl(p, artStyle)}
                      alt={p.defaultLabel}
                      className="h-full w-full object-cover"
                    />
                    {addingId === p.id && (
                      <div className="absolute inset-0 flex items-center justify-center bg-white/75">
                        <Loader2 className="h-5 w-5 animate-spin text-[var(--stamp)]" />
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[var(--ink)]">
                      {p.defaultLabel}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {p.tagline}
                    </div>
                  </div>
                </button>
              ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-soft)] pt-3">
          <button
            type="button"
            onClick={onSwitchToUpload}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--stamp)] hover:underline"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload your own photo instead
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[var(--border-soft)] px-3.5 py-1 text-xs font-medium hover:border-[var(--ink)]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
