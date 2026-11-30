'use client';

import React, { useRef, useState } from 'react';
import { Loader2, MapPin, Sparkles, Upload } from 'lucide-react';
import type { StorybookProject } from '@/types/storybook';

interface SettingUploadWidgetProps {
  projectId: string;
  onProjectUpdate: (project: StorybookProject) => void;
}

export function SettingUploadWidget({
  projectId,
  onProjectUpdate,
}: SettingUploadWidgetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [stylizeNow, setStylizeNow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setError(null);
    setPreviewUrl(URL.createObjectURL(selected));
    if (!label.trim()) {
      const baseName = selected.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      if (baseName && baseName.length <= 28) {
        setLabel(baseName.charAt(0).toUpperCase() + baseName.slice(1));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please choose a setting photo.');
      return;
    }
    if (!label.trim()) {
      setError('Please enter a setting label/name.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('image', file);
      form.append('label', label.trim());
      form.append('notes', notes.trim());
      form.append('stylize', stylizeNow ? 'true' : 'false');

      const res = await fetch(`/api/projects/${projectId}/settings`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Setting upload failed');

      onProjectUpdate(data.project);
      setFile(null);
      setPreviewUrl(null);
      setLabel('');
      setNotes('');
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setting upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-3.5 shadow-[3px_3px_0_#141413]"
    >
      <div className="grid gap-3 sm:grid-cols-[136px_1fr]">
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-sm border-2 border-dashed border-[var(--ink)] bg-[var(--paper)] text-center transition-colors hover:bg-[var(--paper-warm)]"
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Setting preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 p-2">
                <MapPin className="h-5 w-5 text-[var(--ink-muted)]" />
                <span className="text-[11px] font-semibold text-[var(--ink)]">
                  Pick Setting Photo
                </span>
              </div>
            )}
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
              Setting Label / Place Name *
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Grandma's Kitchen, Rainy Kyoto Alley, Our Porch"
              className="w-full rounded-sm border border-[var(--ink)] bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              Atmosphere / time of day (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., warm golden hour sunlight, cozy lanterns"
              className="w-full rounded-sm border border-[var(--border-soft)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-muted)]">
            <input
              type="checkbox"
              checked={stylizeNow}
              onChange={(e) => setStylizeNow(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--stamp)]"
            />
            <span>Also stylize into a manga background right away</span>
          </label>

          {error && (
            <p className="text-xs font-medium text-[var(--stamp-dark)]">
              {error}
            </p>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving Setting...
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  Add Setting
                  {stylizeNow && <Sparkles className="h-3 w-3" />}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
