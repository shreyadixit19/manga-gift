'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import type { BubbleType, PanelItem, StorybookProject } from '@/types/storybook';

interface StoryboardEditorWidgetProps {
  project: StorybookProject;
  onProjectUpdate: (project: StorybookProject) => void;
  onStartGenerate: () => void;
}

export function StoryboardEditorWidget({
  project,
  onProjectUpdate,
  onStartGenerate,
}: StoryboardEditorWidgetProps) {
  const [drafts, setDrafts] = useState<PanelItem[]>(project.panels);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDrafts(project.panels);
    setDirty(false);
  }, [project.panels]);

  const updatePanel = (idx: number, patch: Partial<PanelItem>) => {
    setDrafts((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
    setDirty(true);
  };

  const toggleCharacter = (panelIdx: number, charId: string) => {
    const current = drafts[panelIdx].characterIds;
    const next = current.includes(charId)
      ? current.filter((id) => id !== charId)
      : [...current, charId];
    updatePanel(panelIdx, { characterIds: next });
  };

  const updateBubble = (
    panelIdx: number,
    bubbleIdx: number,
    patch: Partial<{ text: string; bubbleType: BubbleType; speakerLabel: string }>
  ) => {
    const bubbles = drafts[panelIdx].bubbles.map((b, i) =>
      i === bubbleIdx ? { ...b, ...patch } : b
    );
    updatePanel(panelIdx, { bubbles });
  };

  const addBubble = (panelIdx: number) => {
    const next = [
      ...drafts[panelIdx].bubbles,
      {
        id: `b_${Date.now().toString(36)}_${panelIdx}`,
        speakerCharacterId: project.characters[0]?.id ?? null,
        speakerLabel: project.characters[0]?.label,
        bubbleType: 'speech' as const,
        text: 'New line...',
        anchorX: 30,
        anchorY: 20,
        tailTargetX: 38,
        tailTargetY: 42,
      },
    ];
    updatePanel(panelIdx, { bubbles: next });
  };

  const removeBubble = (panelIdx: number, bubbleIdx: number) => {
    const next = drafts[panelIdx].bubbles.filter((_, i) => i !== bubbleIdx);
    updatePanel(panelIdx, { bubbles: next });
  };

  const addPanel = () => {
    const next: PanelItem = {
      id: `p_${Date.now().toString(36)}`,
      projectId: project.id,
      orderIndex: drafts.length,
      sceneDescription: 'Describe this new panel scene...',
      cameraNote: 'Medium shot',
      characterIds: project.characters.slice(0, 1).map((c) => c.id),
      settingId: project.settings[0]?.id ?? null,
      imageUrl: null,
      bubbles: [
        {
          id: `b_${Date.now().toString(36)}`,
          speakerCharacterId: project.characters[0]?.id ?? null,
          speakerLabel: project.characters[0]?.label,
          bubbleType: 'speech',
          text: 'And then...',
          anchorX: 28,
          anchorY: 20,
          tailTargetX: 36,
          tailTargetY: 44,
        },
      ],
      status: 'draft',
    };
    setDrafts((prev) => [...prev, next]);
    setDirty(true);
  };

  const removePanel = (idx: number) => {
    if (drafts.length <= 1) return;
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
  };

  const saveDrafts = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/panels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panels: drafts }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      onProjectUpdate(data.project);
      setDirty(false);
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndGenerate = async () => {
    if (dirty) {
      const ok = await saveDrafts();
      if (!ok) return;
    }
    onStartGenerate();
  };

  return (
    <div className="mt-3 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper-card)] p-3.5 shadow-[3px_3px_0_#141413]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-2.5">
        <div>
          <h4 className="font-editorial text-base font-bold text-[var(--ink)]">
            Storyboard ({drafts.length} Panels)
          </h4>
          <p className="text-[11px] text-[var(--ink-muted)]">
            Edit any panel below or tell the Manga Director in chat what to tweak.
          </p>
        </div>
        <button
          type="button"
          onClick={addPanel}
          disabled={drafts.length >= 16}
          className="inline-flex items-center gap-1 rounded-sm border border-[var(--ink)] bg-[var(--paper)] px-2 py-1 text-[11px] font-semibold hover:bg-[var(--paper-warm)] disabled:opacity-50"
        >
          <Plus className="h-3 w-3" /> Add Panel
        </button>
      </div>

      <div className="flex max-h-[420px] flex-col gap-3 overflow-y-auto pr-1">
        {drafts.map((panel, idx) => (
          <div
            key={panel.id}
            className="rounded-sm border border-[var(--ink)] bg-[var(--paper)] p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-editorial text-sm font-bold text-[var(--stamp)]">
                Panel {idx + 1}
              </span>
              <div className="flex items-center gap-2">
                {project.settings.length > 0 && (
                  <select
                    value={panel.settingId ?? ''}
                    onChange={(e) =>
                      updatePanel(idx, { settingId: e.target.value || null })
                    }
                    className="rounded-sm border border-[var(--border-soft)] bg-white px-2 py-0.5 text-[11px]"
                  >
                    <option value="">No specific setting</option>
                    {project.settings.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                )}
                {drafts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePanel(idx)}
                    title="Remove panel"
                    className="rounded p-1 text-[var(--ink-soft)] hover:text-[var(--stamp)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={2}
              value={panel.sceneDescription}
              onChange={(e) =>
                updatePanel(idx, { sceneDescription: e.target.value })
              }
              className="w-full rounded-sm border border-[var(--border-soft)] bg-white p-2 text-xs leading-relaxed focus:border-[var(--ink)] focus:outline-none"
            />

            {/* Character selection pills */}
            {project.characters.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase text-[var(--ink-soft)]">
                  Cast:
                </span>
                {project.characters.map((ch) => {
                  const selected = panel.characterIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleCharacter(idx, ch.id)}
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${
                        selected
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                          : 'border-[var(--border-soft)] bg-white text-[var(--ink-muted)]'
                      }`}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Speech Bubbles */}
            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase text-[var(--ink-soft)]">
                  Speech Bubbles:
                </span>
                <button
                  type="button"
                  onClick={() => addBubble(idx)}
                  className="text-[10px] font-semibold text-[var(--stamp)] hover:underline"
                >
                  + Add line
                </button>
              </div>
              {panel.bubbles.map((b, bIdx) => (
                <div key={b.id} className="flex items-center gap-1.5">
                  <select
                    value={b.bubbleType}
                    onChange={(e) =>
                      updateBubble(idx, bIdx, {
                        bubbleType: e.target.value as BubbleType,
                      })
                    }
                    className="rounded-sm border border-[var(--border-soft)] bg-white px-1.5 py-1 text-[11px]"
                  >
                    <option value="speech">Speech</option>
                    <option value="thought">Thought</option>
                    <option value="shout">Shout</option>
                    <option value="narration">Narration</option>
                  </select>
                  <input
                    type="text"
                    value={b.text}
                    onChange={(e) =>
                      updateBubble(idx, bIdx, { text: e.target.value })
                    }
                    className="w-full rounded-sm border border-[var(--border-soft)] bg-white px-2 py-1 text-xs focus:border-[var(--ink)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeBubble(idx, bIdx)}
                    className="p-1 text-[var(--ink-soft)] hover:text-[var(--stamp)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-soft)] pt-3">
        {dirty && (
          <button
            type="button"
            disabled={saving}
            onClick={saveDrafts}
            className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Panel Edits
          </button>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAndGenerate}
          className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-4 py-1.5 text-xs font-semibold"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Generate Consistent Manga Panels
        </button>
      </div>
    </div>
  );
}
