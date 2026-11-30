'use client';

import React, { useRef, useState } from 'react';
import { Plus, Trash2, Check, X } from 'lucide-react';
import type { BubbleType, CharacterAsset, SpeechBubble } from '@/types/storybook';

interface SpeechBubbleOverlayProps {
  bubbles: SpeechBubble[];
  editable?: boolean;
  characters?: CharacterAsset[];
  onChange?: (nextBubbles: SpeechBubble[]) => void;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function wrapTextLines(text: string, maxCharsPerLine = 22): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxCharsPerLine) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['...'];
}

function buildStarburstPath(cx: number, cy: number, rx: number, ry: number): string {
  const spikes = 16;
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (Math.PI * i) / spikes;
    const scale = i % 2 === 0 ? 1.14 : 0.86;
    const x = cx + Math.cos(angle) * rx * scale;
    const y = cy + Math.sin(angle) * ry * scale;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

function buildThoughtCloudPath(cx: number, cy: number, rx: number, ry: number): string {
  const bumps = 10;
  const pts: string[] = [];
  for (let i = 0; i < bumps; i++) {
    const a1 = (2 * Math.PI * i) / bumps;
    const a2 = (2 * Math.PI * (i + 1)) / bumps;
    const am = (a1 + a2) / 2;
    const x1 = cx + Math.cos(a1) * rx * 0.94;
    const y1 = cy + Math.sin(a1) * ry * 0.94;
    const xm = cx + Math.cos(am) * rx * 1.14;
    const ym = cy + Math.sin(am) * ry * 1.14;
    const x2 = cx + Math.cos(a2) * rx * 0.94;
    const y2 = cy + Math.sin(a2) * ry * 0.94;
    if (i === 0) pts.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)}`);
    pts.push(`Q ${xm.toFixed(1)} ${ym.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

export function SpeechBubbleOverlay({
  bubbles,
  editable = false,
  characters = [],
  onChange,
}: SpeechBubbleOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    mode: 'body' | 'tail';
  } | null>(null);

  const selectedBubble = bubbles.find((b) => b.id === selectedId) ?? null;

  const toPercent = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    return { x, y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!editable || !dragState || !onChange) return;
    const pos = toPercent(e.clientX, e.clientY);
    if (!pos) return;

    const next = bubbles.map((b) => {
      if (b.id !== dragState.id) return b;
      if (dragState.mode === 'body') {
        const dx = clamp(pos.x, 12, 88) - b.anchorX;
        const dy = clamp(pos.y, 10, 88) - b.anchorY;
        return {
          ...b,
          anchorX: clamp(b.anchorX + dx, 12, 88),
          anchorY: clamp(b.anchorY + dy, 10, 88),
          tailTargetX: clamp(b.tailTargetX + dx, 5, 95),
          tailTargetY: clamp(b.tailTargetY + dy, 8, 95),
        };
      }
      return {
        ...b,
        tailTargetX: clamp(pos.x, 5, 95),
        tailTargetY: clamp(pos.y, 8, 95),
      };
    });
    onChange(next);
  };

  const handlePointerUp = () => {
    if (dragState) setDragState(null);
  };

  const updateSelected = (patch: Partial<SpeechBubble>) => {
    if (!selectedId || !onChange) return;
    onChange(
      bubbles.map((b) => (b.id === selectedId ? { ...b, ...patch } : b))
    );
  };

  const removeSelected = () => {
    if (!selectedId || !onChange) return;
    onChange(bubbles.filter((b) => b.id !== selectedId));
    setSelectedId(null);
  };

  const addBubble = () => {
    if (!onChange) return;
    const newId = `b_${Date.now().toString(36)}`;
    const next: SpeechBubble = {
      id: newId,
      speakerCharacterId: characters[0]?.id ?? null,
      speakerLabel: characters[0]?.label,
      bubbleType: 'speech',
      text: 'New dialogue line!',
      anchorX: 50,
      anchorY: 22,
      tailTargetX: 50,
      tailTargetY: 44,
    };
    onChange([...bubbles, next]);
    setSelectedId(newId);
  };

  // Virtual SVG coordinate space 1000 x 750 (matches 4:3 panel ratio nicely)
  const W = 1000;
  const H = 750;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className={`h-full w-full ${editable ? 'pointer-events-auto' : 'pointer-events-none'}`}
      >
        {bubbles.map((b) => {
          const cx = (b.anchorX / 100) * W;
          const cy = (b.anchorY / 100) * H;
          const tx = (b.tailTargetX / 100) * W;
          const ty = (b.tailTargetY / 100) * H;
          const lines = wrapTextLines(b.text, b.bubbleType === 'narration' ? 30 : 20);
          const longest = Math.max(...lines.map((l) => l.length), 6);
          const rx = Math.max(95, Math.min(235, longest * 7.4 + 44));
          const ry = Math.max(46, lines.length * 19 + 28);
          const isSelected = editable && selectedId === b.id;

          // Compute clean tail triangle base perpendicular to vector (center -> tip)
          const vx = tx - cx;
          const vy = ty - cy;
          const dist = Math.hypot(vx, vy) || 1;
          const nx = -vy / dist;
          const ny = vx / dist;
          const baseHalf = 18;
          const bx1 = cx + nx * baseHalf;
          const by1 = cy + ny * baseHalf;
          const bx2 = cx - nx * baseHalf;
          const by2 = cy - ny * baseHalf;

          return (
            <g
              key={b.id}
              className={editable ? 'cursor-grab active:cursor-grabbing' : ''}
              onPointerDown={(e) => {
                if (!editable) return;
                e.stopPropagation();
                setSelectedId(b.id);
                setDragState({ id: b.id, mode: 'body' });
              }}
            >
              {/* Speech / Shout tail */}
              {(b.bubbleType === 'speech' || b.bubbleType === 'shout') && dist > 35 && (
                <polygon
                  points={`${bx1.toFixed(1)},${by1.toFixed(1)} ${bx2.toFixed(1)},${by2.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`}
                  fill="#FFFDF9"
                  stroke="#141413"
                  strokeWidth="4.5"
                  strokeLinejoin="round"
                />
              )}

              {/* Thought trailing dots */}
              {b.bubbleType === 'thought' && dist > 35 && (
                <>
                  <circle
                    cx={cx + vx * 0.62}
                    cy={cy + vy * 0.62}
                    r="11"
                    fill="#FFFDF9"
                    stroke="#141413"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx={cx + vx * 0.82}
                    cy={cy + vy * 0.82}
                    r="6.5"
                    fill="#FFFDF9"
                    stroke="#141413"
                    strokeWidth="3"
                  />
                </>
              )}

              {/* Bubble Body */}
              {b.bubbleType === 'narration' ? (
                <rect
                  x={cx - rx}
                  y={cy - ry * 0.78}
                  width={rx * 2}
                  height={ry * 1.56}
                  rx="4"
                  fill="#FAF4E4"
                  stroke={isSelected ? '#D93829' : '#141413'}
                  strokeWidth={isSelected ? '5.5' : '4'}
                />
              ) : b.bubbleType === 'shout' ? (
                <path
                  d={buildStarburstPath(cx, cy, rx, ry)}
                  fill="#FFFDF9"
                  stroke={isSelected ? '#D93829' : '#141413'}
                  strokeWidth={isSelected ? '5.5' : '4.5'}
                  strokeLinejoin="round"
                />
              ) : b.bubbleType === 'thought' ? (
                <path
                  d={buildThoughtCloudPath(cx, cy, rx, ry)}
                  fill="#FFFDF9"
                  stroke={isSelected ? '#D93829' : '#141413'}
                  strokeWidth={isSelected ? '5.5' : '4'}
                />
              ) : (
                <ellipse
                  cx={cx}
                  cy={cy}
                  rx={rx}
                  ry={ry}
                  fill="#FFFDF9"
                  stroke={isSelected ? '#D93829' : '#141413'}
                  strokeWidth={isSelected ? '5.5' : '4.5'}
                />
              )}

              {/* Mask interior tail seam on speech/shout bubbles */}
              {b.bubbleType === 'speech' && dist > 35 && (
                <ellipse cx={cx} cy={cy} rx={rx - 3} ry={ry - 3} fill="#FFFDF9" />
              )}

              {/* Crisp hand-lettered manga text */}
              <text
                x={cx}
                y={cy - ((lines.length - 1) * 28) / 2 + 8}
                textAnchor="middle"
                fill="#141413"
                fontFamily="var(--font-comic), 'Patrick Hand', sans-serif"
                fontSize={b.bubbleType === 'shout' ? '28' : b.bubbleType === 'narration' ? '24' : '26'}
                fontWeight={b.bubbleType === 'shout' ? '700' : '600'}
                fontStyle={b.bubbleType === 'narration' ? 'italic' : 'normal'}
              >
                {lines.map((line, i) => (
                  <tspan key={i} x={cx} dy={i === 0 ? 0 : 28}>
                    {b.bubbleType === 'shout' ? line.toUpperCase() : line}
                  </tspan>
                ))}
              </text>

              {/* Draggable tail tip handle when selected in edit mode */}
              {isSelected && b.bubbleType !== 'narration' && (
                <circle
                  cx={tx}
                  cy={ty}
                  r="13"
                  fill="#D93829"
                  stroke="#FFFDF9"
                  strokeWidth="3.5"
                  className="cursor-crosshair"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDragState({ id: b.id, mode: 'tail' });
                  }}
                />
              )}
            </g>
          );
        })}
      </svg>

      {/* Compact editor toolbar when editable */}
      {editable && (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-end justify-between gap-2">
          {selectedBubble ? (
            <div
              className="pointer-events-auto flex w-full max-w-md flex-col gap-2 rounded-md border-2 border-[var(--ink)] bg-[var(--paper-card)] p-2.5 shadow-[3px_3px_0_#141413]"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(['speech', 'thought', 'shout', 'narration'] as BubbleType[]).map(
                    (bt) => (
                      <button
                        key={bt}
                        type="button"
                        onClick={() => updateSelected({ bubbleType: bt })}
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold capitalize border ${
                          selectedBubble.bubbleType === bt
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                            : 'border-[var(--border-soft)] bg-[var(--paper)] text-[var(--ink-muted)] hover:border-[var(--ink)]'
                        }`}
                      >
                        {bt}
                      </button>
                    )
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={removeSelected}
                    title="Delete bubble"
                    className="rounded p-1 text-[var(--stamp)] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    title="Done editing"
                    className="rounded p-1 text-[var(--ink)] hover:bg-[var(--paper-warm)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={selectedBubble.text}
                  onChange={(e) => updateSelected({ text: e.target.value })}
                  className="w-full rounded border border-[var(--ink)] bg-white px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
                  placeholder="Edit dialogue text..."
                />
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="inline-flex items-center gap-1 rounded bg-[var(--ink)] px-2.5 py-1 text-xs font-medium text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-[var(--ink-soft)]">
                Drag bubble to move · Drag red dot to aim speech tail
              </p>
            </div>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={addBubble}
            className="pointer-events-auto inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--ink)] bg-[var(--paper-card)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)] shadow-[2px_2px_0_#141413] hover:bg-[var(--paper-warm)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Bubble
          </button>
        </div>
      )}
    </div>
  );
}
