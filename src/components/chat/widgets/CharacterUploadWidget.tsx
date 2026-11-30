'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, Info, Loader2, Sparkles, Upload } from 'lucide-react';
import type { StorybookProject } from '@/types/storybook';

interface CharacterUploadWidgetProps {
  projectId: string;
  onProjectUpdate: (project: StorybookProject) => void;
}

export function CharacterUploadWidget({
  projectId,
  onProjectUpdate,
}: CharacterUploadWidgetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setError(null);
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
    if (!label.trim()) {
      const baseName = selected.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      if (baseName && baseName.length <= 24) {
        setLabel(baseName.charAt(0).toUpperCase() + baseName.slice(1));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please choose an image for this character.');
      return;
    }
    if (!label.trim()) {
      setError('Please enter a character name/label.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('image', file);
      form.append('label', label.trim());
      form.append('notes', notes.trim());

      const res = await fetch(`/api/projects/${projectId}/characters`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      onProjectUpdate(data.project);
      setFile(null);
      setPreviewUrl(null);
      setLabel('');
      setNotes('');
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-3.5 shadow-[3px_3px_0_#141413]"
    >
      <div className="mb-3 flex items-start gap-2 rounded-sm border border-[var(--border-soft)] bg-[var(--paper-warm)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-muted)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--stamp)]" />
        <span>
          <strong className="text-[var(--ink)]">Auto-Manga Conversion:</strong>{' '}
          If this character isn&apos;t already animated, we&apos;ll automatically
          create an animated manga version of them—and you can click{' '}
          <strong className="text-[var(--ink)]">Retry</strong> if you want a
          different look.
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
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
            className="flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-sm border-2 border-dashed border-[var(--ink)] bg-[var(--paper)] text-center transition-colors hover:bg-[var(--paper-warm)]"
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Character preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 p-2">
                <ImagePlus className="h-6 w-6 text-[var(--ink-muted)]" />
                <span className="text-[11px] font-semibold text-[var(--ink)]">
                  Pick Photo
                </span>
              </div>
            )}
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
              Character Label / Name *
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Maya, Grandma Rosa, Biscuit the Dog"
              className="w-full rounded-sm border border-[var(--ink)] bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              Optional visual traits (outfit, glasses, vibe)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., round glasses, yellow cardigan, cheerful smile"
              className="w-full rounded-sm border border-[var(--border-soft)] bg-white px-2.5 py-1.5 text-xs focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-[var(--stamp-dark)]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Creating Manga Version...
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  Upload Character
                  <Sparkles className="h-3 w-3" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
