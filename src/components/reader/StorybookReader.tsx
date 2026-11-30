'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  LayoutGrid,
  Maximize2,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import type {
  PanelItem,
  ReaderLayout,
  ReadingDirection,
  StorybookProject,
} from '@/types/storybook';
import { SpeechBubbleOverlay } from '@/components/bubbles/SpeechBubbleOverlay';

interface StorybookReaderProps {
  project: StorybookProject;
}

type BookSlide =
  | { kind: 'cover' }
  | { kind: 'storybook-spread'; panels: PanelItem[]; startNumber: number }
  | { kind: 'manga-grid-page'; panels: PanelItem[]; pageNumber: number; startNumber: number }
  | { kind: 'back-cover' };

export function StorybookReader({ project }: StorybookReaderProps) {
  const readyPanels = useMemo(
    () => project.panels.filter((p) => p.imageUrl),
    [project.panels]
  );

  const [layout, setLayout] = useState<ReaderLayout>('storybook');
  const [direction, setDirection] = useState<ReadingDirection>(
    project.readingDirection || 'ltr'
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const [zoomPanel, setZoomPanel] = useState<{
    panel: PanelItem;
    number: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slides = useMemo<BookSlide[]>(() => {
    const out: BookSlide[] = [{ kind: 'cover' }];
    if (layout === 'storybook') {
      // Group 2 panels per spread on desktop; mobile renders stacked or paged cleanly
      for (let i = 0; i < readyPanels.length; i += 2) {
        out.push({
          kind: 'storybook-spread',
          panels: readyPanels.slice(i, i + 2),
          startNumber: i + 1,
        });
      }
    } else {
      // Manga Grid Mode: 4 panels per printed manga page (or 2-3 on the final page)
      let pageNum = 1;
      for (let i = 0; i < readyPanels.length; i += 4) {
        out.push({
          kind: 'manga-grid-page',
          panels: readyPanels.slice(i, i + 4),
          pageNumber: pageNum++,
          startNumber: i + 1,
        });
      }
    }
    out.push({ kind: 'back-cover' });
    return out;
  }, [layout, readyPanels]);

  const safeIndex = Math.min(slideIndex, slides.length - 1);
  const currentSlide = slides[safeIndex];

  const goNext = useCallback(() => {
    setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setSlideIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (zoomPanel) {
        if (e.key === 'Escape') setZoomPanel(null);
        return;
      }
      if (e.key === 'ArrowRight') {
        if (direction === 'rtl') goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        if (direction === 'rtl') goNext();
        else goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [direction, goNext, goPrev, zoomPanel]);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 45) return;
    if (dx < 0) {
      if (direction === 'rtl') goPrev();
      else goNext();
    } else {
      if (direction === 'rtl') goNext();
      else goPrev();
    }
  };

  const renderPanelFrame = (
    panel: PanelItem,
    panelNum: number,
    aspectClass = 'aspect-[4/3]'
  ) => (
    <div
      key={panel.id}
      className="group relative overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper)]"
    >
      <div className={`relative w-full ${aspectClass}`}>
        {panel.imageUrl && (
          <img
            src={panel.imageUrl}
            alt={`Panel ${panelNum}`}
            className="h-full w-full object-cover"
          />
        )}
        <SpeechBubbleOverlay bubbles={panel.bubbles} />
      </div>
      <button
        type="button"
        onClick={() => setZoomPanel({ panel, number: panelNum })}
        title="Zoom panel"
        className="no-print absolute right-2 top-2 rounded-sm border border-[var(--ink)] bg-[var(--paper-card)]/90 p-1.5 opacity-0 transition-opacity hover:bg-white group-hover:opacity-100"
      >
        <Maximize2 className="h-3.5 w-3.5 text-[var(--ink)]" />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--paper)]">
      {/* Top Reader Controls (hidden in Print/PDF) */}
      <header className="no-print sticky top-0 z-30 border-b-2 border-[var(--ink)] bg-[var(--paper-card)] px-3 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <Link
              href={`/studio/${project.id}`}
              className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Studio
            </Link>
            <h1 className="hidden font-editorial text-lg font-bold text-[var(--ink)] sm:block">
              {project.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Storybook vs Manga Grid Mode Toggle */}
            <div className="inline-flex overflow-hidden rounded-sm border border-[var(--ink)]">
              <button
                id="reader-mode-storybook"
                type="button"
                onClick={() => {
                  setLayout('storybook');
                  setSlideIndex(0);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold ${
                  layout === 'storybook'
                    ? 'bg-[var(--ink)] text-white'
                    : 'bg-white text-[var(--ink-muted)] hover:bg-[var(--paper-warm)]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Storybook
              </button>
              <button
                id="reader-mode-grid"
                type="button"
                onClick={() => {
                  setLayout('manga-grid');
                  setSlideIndex(0);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold ${
                  layout === 'manga-grid'
                    ? 'bg-[var(--ink)] text-white'
                    : 'bg-white text-[var(--ink-muted)] hover:bg-[var(--paper-warm)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Manga Grid
              </button>
            </div>

            {/* L->R vs R->L Direction Toggle */}
            <button
              type="button"
              onClick={() =>
                setDirection((d) => (d === 'ltr' ? 'rtl' : 'ltr'))
              }
              title="Toggle reading direction"
              className="rounded-sm border border-[var(--ink)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-warm)]"
            >
              {direction === 'ltr' ? 'L → R' : 'R ← L (Manga)'}
            </button>

            <button
              type="button"
              onClick={handleCopyShare}
              className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-semibold"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  Link Copied!
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share Gift
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-semibold"
            >
              <Printer className="h-3.5 w-3.5" />
              Export PDF
            </button>
          </div>
        </div>
      </header>

      {/* Interactive Book Stage */}
      <main
        className="no-print mx-auto flex max-w-6xl flex-col items-center px-4 py-8 sm:px-6"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {readyPanels.length === 0 ? (
          <div className="manga-frame max-w-md rounded-sm p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-[var(--stamp)]" />
            <h2 className="mt-3 font-editorial text-2xl font-bold">
              No illustrated panels yet
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Head back to the studio and click Generate Storybook to illustrate
              your pages first.
            </p>
            <Link
              href={`/studio/${project.id}`}
              className="manga-btn-primary mt-5 inline-flex items-center gap-2 rounded-sm px-4 py-2 text-sm font-semibold"
            >
              Return to Studio
            </Link>
          </div>
        ) : (
          <>
            <div
              key={`${layout}-${safeIndex}`}
              className="animate-page-turn w-full"
            >
              {/* COVER PAGE */}
              {currentSlide.kind === 'cover' && (
                <div className="mx-auto max-w-xl">
                  <div className="manga-frame relative overflow-hidden rounded-sm p-6 sm:p-9">
                    <div className="mb-5 flex items-center justify-between border-b border-[var(--ink)] pb-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[var(--stamp)]">
                        <Gift className="h-3.5 w-3.5" />A Keepsake Manga Gift
                      </span>
                      <span className="rounded-sm border border-[var(--ink)] px-2 py-0.5 text-[10px] font-bold uppercase">
                        {project.artStyle === 'bw-manga'
                          ? 'Classic B&W'
                          : 'Full-Color Anime'}
                      </span>
                    </div>

                    {project.coverImageUrl && (
                      <div className="overflow-hidden border-2 border-[var(--ink)]">
                        <img
                          src={project.coverImageUrl}
                          alt={project.title}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      </div>
                    )}

                    <div className="mt-6 text-center">
                      <h2 className="font-editorial text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
                        {project.title}
                      </h2>
                      {project.dedication && (
                        <p className="mx-auto mt-3 max-w-md font-editorial text-base italic text-[var(--ink-muted)]">
                          &ldquo;{project.dedication}&rdquo;
                        </p>
                      )}
                      {project.characters.length > 0 && (
                        <p className="mt-4 text-xs uppercase tracking-widest text-[var(--ink-soft)]">
                          Starring{' '}
                          {project.characters.map((c) => c.label).join(' · ')}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={goNext}
                        className="manga-btn-primary mt-7 inline-flex items-center gap-2 rounded-sm px-6 py-2.5 text-sm font-semibold"
                      >
                        <BookOpen className="h-4 w-4" />
                        Open Storybook
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STORYBOOK SPREAD MODE (1 large panel per page, 2-page desktop spread) */}
              {currentSlide.kind === 'storybook-spread' && (
                <div className="manga-frame mx-auto max-w-5xl overflow-hidden rounded-sm">
                  <div
                    className={`grid divide-y-2 divide-[var(--ink)] md:divide-x-2 md:divide-y-0 ${
                      currentSlide.panels.length === 2
                        ? 'md:grid-cols-2'
                        : 'md:grid-cols-1'
                    }`}
                  >
                    {(direction === 'rtl' && currentSlide.panels.length === 2
                      ? [...currentSlide.panels].reverse()
                      : currentSlide.panels
                    ).map((panel, slotIdx) => {
                      const actualNumber =
                        direction === 'rtl' && currentSlide.panels.length === 2
                          ? currentSlide.startNumber + (1 - slotIdx)
                          : currentSlide.startNumber + slotIdx;
                      const isLeft = slotIdx === 0 && currentSlide.panels.length === 2;
                      const isRight = slotIdx === 1 && currentSlide.panels.length === 2;

                      return (
                        <div
                          key={panel.id}
                          className={`flex flex-col justify-between bg-[var(--paper-card)] p-4 sm:p-6 ${
                            isLeft
                              ? 'md:book-spine-left'
                              : isRight
                              ? 'md:book-spine-right'
                              : ''
                          }`}
                        >
                          {renderPanelFrame(panel, actualNumber, 'aspect-[4/3]')}
                          <div className="mt-4 flex items-center justify-between text-xs text-[var(--ink-soft)]">
                            <span className="font-editorial italic">
                              {project.title}
                            </span>
                            <span className="font-semibold text-[var(--ink)]">
                              Page {actualNumber}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MANGA GRID MODE (2-4 panels arranged per printed manga page) */}
              {currentSlide.kind === 'manga-grid-page' && (
                <div className="manga-frame mx-auto max-w-4xl rounded-sm bg-[var(--paper-card)] p-4 sm:p-7">
                  <div
                    className={`grid gap-3.5 ${
                      currentSlide.panels.length === 1
                        ? 'grid-cols-1'
                        : currentSlide.panels.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                    dir={direction}
                  >
                    {currentSlide.panels.map((panel, idx) => (
                      <div
                        key={panel.id}
                        className={
                          currentSlide.panels.length === 3 && idx === 0
                            ? 'sm:col-span-2'
                            : ''
                        }
                      >
                        {renderPanelFrame(
                          panel,
                          currentSlide.startNumber + idx,
                          currentSlide.panels.length === 3 && idx === 0
                            ? 'aspect-[16/9]'
                            : 'aspect-[4/3]'
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-soft)] pt-3 text-xs text-[var(--ink-soft)]">
                    <span className="font-editorial italic">{project.title}</span>
                    <span className="font-semibold text-[var(--ink)]">
                      Manga Page {currentSlide.pageNumber}
                    </span>
                  </div>
                </div>
              )}

              {/* BACK COVER */}
              {currentSlide.kind === 'back-cover' && (
                <div className="mx-auto max-w-xl">
                  <div className="manga-frame rounded-sm p-8 text-center sm:p-12">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center border-2 border-[var(--ink)] bg-[var(--stamp)] font-editorial text-2xl font-bold text-white shadow-[3px_3px_0_#141413]">
                      完
                    </span>
                    <h2 className="mt-5 font-editorial text-3xl font-bold text-[var(--ink)]">
                      The End
                    </h2>
                    <p className="mt-2 font-editorial text-base italic text-[var(--ink-muted)]">
                      {project.dedication ||
                        `Made with love in Manga Gift — "${project.title}"`}
                    </p>

                    <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSlideIndex(0)}
                        className="manga-btn-secondary rounded-sm px-4 py-2 text-xs font-semibold"
                      >
                        Read Again
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyShare}
                        className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-4 py-2 text-xs font-semibold"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        {copied ? 'Link Copied!' : 'Copy Gift Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-4 py-2 text-xs font-semibold"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print / Save PDF
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Page Navigation */}
            <nav
              aria-label="Storybook page navigation"
              className="mt-7 flex items-center gap-4"
            >
              <button
                type="button"
                disabled={direction === 'rtl' ? safeIndex >= slides.length - 1 : safeIndex <= 0}
                onClick={direction === 'rtl' ? goNext : goPrev}
                className="manga-btn-secondary inline-flex items-center gap-1 rounded-sm px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                {direction === 'rtl' ? 'Next' : 'Previous'}
              </button>

              <div className="flex items-center gap-1.5">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-2.5 rounded-full border border-[var(--ink)] transition-all ${
                      idx === safeIndex
                        ? 'w-7 bg-[var(--stamp)]'
                        : 'w-2.5 bg-[var(--paper-card)] hover:bg-[var(--paper-warm)]'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                disabled={direction === 'rtl' ? safeIndex <= 0 : safeIndex >= slides.length - 1}
                onClick={direction === 'rtl' ? goPrev : goNext}
                className="manga-btn-secondary inline-flex items-center gap-1 rounded-sm px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              >
                {direction === 'rtl' ? 'Previous' : 'Next'}
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          </>
        )}
      </main>

      {/* Lightbox Zoom Modal */}
      {zoomPanel && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomPanel(null)}
        >
          <div
            className="relative w-full max-w-4xl border-2 border-[var(--ink)] bg-[var(--paper-card)] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-editorial text-sm font-bold">
                Panel {zoomPanel.number}
              </span>
              <button
                type="button"
                onClick={() => setZoomPanel(null)}
                className="rounded-sm border border-[var(--ink)] p-1 hover:bg-[var(--paper-warm)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative aspect-[4/3] w-full overflow-hidden border border-[var(--ink)]">
              {zoomPanel.panel.imageUrl && (
                <img
                  src={zoomPanel.panel.imageUrl}
                  alt={`Panel ${zoomPanel.number}`}
                  className="h-full w-full object-cover"
                />
              )}
              <SpeechBubbleOverlay bubbles={zoomPanel.panel.bubbles} />
            </div>
          </div>
        </div>
      )}

      {/* Print-Only Full Keepsake Book Layout for Crisp PDF Export */}
      <div className="print-only">
        <div className="print-page-break flex min-h-[88vh] flex-col items-center justify-center p-10 text-center">
          <h1 className="font-editorial text-5xl font-bold">{project.title}</h1>
          {project.dedication && (
            <p className="mt-4 max-w-xl font-editorial text-xl italic text-neutral-600">
              &ldquo;{project.dedication}&rdquo;
            </p>
          )}
          {project.coverImageUrl && (
            <img
              src={project.coverImageUrl}
              alt={project.title}
              className="mt-8 max-h-[55vh] border-2 border-black object-contain"
            />
          )}
        </div>

        {readyPanels.map((panel, idx) => (
          <div
            key={`print-${panel.id}`}
            className="print-page-break flex min-h-[88vh] flex-col items-center justify-center p-6"
          >
            <div className="relative aspect-[4/3] w-full max-w-4xl border-2 border-black">
              {panel.imageUrl && (
                <img
                  src={panel.imageUrl}
                  alt={`Panel ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              )}
              <SpeechBubbleOverlay bubbles={panel.bubbles} />
            </div>
            <p className="mt-4 text-xs text-neutral-600">
              {project.title} — Page {idx + 1}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
