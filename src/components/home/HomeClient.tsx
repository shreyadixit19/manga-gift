'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  LogIn,
  LogOut,
  MessageSquare,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AIMode,
  ArtStyle,
  ProjectSummary,
  UserAccount,
} from '@/types/storybook';

interface HomeClientProps {
  initialProjects: ProjectSummary[];
  aiMode: AIMode;
  currentUser: UserAccount | null;
}

export function HomeClient({
  initialProjects,
  aiMode,
  currentUser,
}: HomeClientProps) {
  const router = useRouter();
  const [user, setUser] = useState<UserAccount | null>(currentUser);
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [creatingStyle, setCreatingStyle] = useState<ArtStyle | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStartNew = async (artStyle: ArtStyle) => {
    setCreatingStyle(artStyle);
    setError(null);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artStyle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start studio');
      router.push(`/studio/${data.project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setCreatingStyle(null);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setUser(null);
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        setProjects(Array.isArray(data.projects) ? data.projects : []);
      } else {
        setProjects([]);
      }
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const userInitial =
    user?.displayName?.trim()?.charAt(0).toUpperCase() ||
    user?.email?.charAt(0).toUpperCase() ||
    'U';

  return (
    <div className="min-h-screen">
      {/* Top editorial bar */}
      <header className="border-b-2 border-[var(--ink)] bg-[var(--paper-card)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center border-2 border-[var(--ink)] bg-[var(--stamp)] font-editorial text-lg font-bold text-white shadow-[2px_2px_0_#141413]">
              漫
            </span>
            <div>
              <span className="font-editorial text-xl font-bold tracking-tight">
                Manga Gift
              </span>
              <span className="ml-2 hidden text-xs uppercase tracking-[0.16em] text-[var(--ink-soft)] md:inline">
                Keepsake Storybook Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <span
              className={`hidden rounded-sm border border-[var(--ink)] px-2.5 py-1 text-xs font-medium sm:inline-block ${
                aiMode === 'gemini'
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'bg-[var(--paper-warm)] text-[var(--ink-muted)]'
              }`}
              title={
                aiMode === 'gemini'
                  ? 'Connected to live Google Gemini API'
                  : 'Running in interactive Demo Mode (add GEMINI_API_KEY in .env.local for live Gemini generation)'
              }
            >
              {aiMode === 'gemini' ? 'Gemini Live' : 'Interactive Demo Mode'}
            </span>

            {user ? (
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center gap-2 rounded-sm border border-[var(--ink)] bg-[var(--paper)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                  title={user.email}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--stamp)] text-[11px] font-bold text-white">
                    {userInitial}
                  </span>
                  <span className="max-w-[120px] truncate">
                    {user.displayName}
                  </span>
                </div>
                <button
                  id="header-signout-btn"
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
                </button>
              </div>
            ) : (
              <Link
                id="header-signin-link"
                href="/auth"
                className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold"
              >
                <LogIn className="h-3.5 w-3.5 text-[var(--stamp)]" />
                <span>Sign In / Create Account</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero section */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--stamp)]">
              Guided Manga Director · Consistent Characters · Keepsake Reader
            </p>
            <h1 className="font-editorial text-4xl font-semibold leading-[1.08] tracking-tight text-[var(--ink)] sm:text-5xl">
              Turn your favorite people & memories into a manga gift.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              Chat with your Manga Director to upload photos of your cast and
              settings, automatically animate non-illustrated characters (with
              instant retries), configure your panels, and read or gift a real
              storybook with crisp speech bubbles.
            </p>

            {error && (
              <p className="mt-4 rounded border border-[var(--stamp)] bg-red-50 px-3 py-2 text-sm text-[var(--stamp-dark)]">
                {error}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                id="start-color-anime-btn"
                type="button"
                disabled={creatingStyle !== null}
                onClick={() => handleStartNew('color-anime')}
                className="manga-btn-primary inline-flex items-center gap-2 rounded-sm px-5 py-3 text-sm font-semibold sm:text-base"
              >
                <Sparkles className="h-4 w-4" />
                {creatingStyle === 'color-anime'
                  ? 'Opening Studio...'
                  : 'Create Full-Color Anime Book'}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                id="start-bw-manga-btn"
                type="button"
                disabled={creatingStyle !== null}
                onClick={() => handleStartNew('bw-manga')}
                className="manga-btn-secondary inline-flex items-center gap-2 rounded-sm px-5 py-3 text-sm font-semibold sm:text-base"
              >
                <MessageSquare className="h-4 w-4 text-[var(--stamp)]" />
                {creatingStyle === 'bw-manga'
                  ? 'Opening Studio...'
                  : 'Classic B&W Manga'}
              </button>
            </div>

            <dl className="mt-9 grid grid-cols-3 gap-4 border-t border-[var(--border-soft)] pt-6 text-sm">
              <div>
                <dt className="font-semibold text-[var(--ink)]">Auto Manga-fy</dt>
                <dd className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Photos become animated manga refs with 1-click Retry.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--ink)]">Guided + Freeform</dt>
                <dd className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Follow step-by-step cards or chat any custom edit.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--ink)]">Gift-Ready Book</dt>
                <dd className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Storybook spreads, Manga Grid mode, share link & PDF.
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6">
            <figure className="manga-frame overflow-hidden rounded-sm p-2.5">
              <div className="overflow-hidden border border-[var(--ink)]">
                <img
                  src="/images/hero-keepsake.jpg"
                  alt="An open illustrated manga keepsake storybook on a sunlit wooden desk with polaroid character sketches turning into manga panels"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <figcaption className="mt-2.5 flex items-center justify-between px-1 text-xs text-[var(--ink-muted)]">
                <span className="font-editorial italic">
                  From everyday photos to a keepsake volume
                </span>
                <span className="font-semibold uppercase tracking-wider text-[var(--ink)]">
                  Ch. 01
                </span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* How it works — clean editorial strip */}
        <section className="mt-16 border-t-2 border-[var(--ink)] pt-10">
          <h2 className="font-editorial text-2xl font-semibold">
            How the Manga Director guides you
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: '01',
                title: 'Upload & Label Cast',
                desc: 'Add character photos with names. Non-animated images are automatically converted into consistent manga portraits—hit Retry anytime.',
              },
              {
                num: '02',
                title: 'Add Your Settings',
                desc: 'Upload photos of real places that matter, label them, and optionally stylize them into matching manga backgrounds.',
              },
              {
                num: '03',
                title: 'Describe Story & Panels',
                desc: 'Write your story freeform, choose how many panels you want (or let AI decide), and fine-tune every panel or speech bubble.',
              },
              {
                num: '04',
                title: 'Read & Gift It',
                desc: 'Flip through spreads in Storybook or Manga Grid mode, share a gift link, or print a clean PDF keepsake.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="manga-frame-sm flex flex-col justify-between rounded-sm p-4"
              >
                <div>
                  <span className="font-editorial text-2xl font-bold text-[var(--stamp)]">
                    {step.num}
                  </span>
                  <h3 className="mt-2 font-sans text-base font-bold text-[var(--ink)]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Persistent Saved Storybooks Shelf */}
        <section className="mt-16 border-t-2 border-[var(--ink)] pt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-editorial text-2xl font-semibold">
                Your Saved Storybooks
              </h2>
              {user && (
                <p className="mt-1 text-xs font-medium text-[var(--ink-muted)]">
                  Saved to {user.displayName}&apos;s account
                </p>
              )}
            </div>
            <span className="text-xs font-medium text-[var(--ink-soft)]">
              {projects.length} {projects.length === 1 ? 'volume' : 'volumes'}
            </span>
          </div>

          {!user && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[var(--ink)] bg-[var(--paper-warm)] px-4 py-3 text-sm">
              <div className="flex items-center gap-2.5 text-[var(--ink)]">
                <BookMarked className="h-4 w-4 shrink-0 text-[var(--stamp)]" />
                <span>
                  Sign in or create a free account so your storybooks stay saved
                  across devices and sessions.
                </span>
              </div>
              <Link
                href="/auth"
                className="manga-btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold"
              >
                <LogIn className="h-3.5 w-3.5 text-[var(--stamp)]" />
                <span>Sign In to Save</span>
              </Link>
            </div>
          )}

          {projects.length === 0 ? (
            <div className="mt-6 rounded-sm border-2 border-dashed border-[var(--border-soft)] bg-[var(--paper-card)] px-6 py-12 text-center">
              <Wand2 className="mx-auto h-7 w-7 text-[var(--ink-soft)]" />
              <p className="mt-3 font-editorial text-lg text-[var(--ink)]">
                Your bookshelf is waiting for its first chapter.
              </p>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                Start a Full-Color Anime Book or Classic B&amp;W Manga above to
                launch the Manga Director.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="manga-frame-sm group flex flex-col overflow-hidden rounded-sm"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--ink)] bg-[var(--paper-warm)]">
                    {proj.coverImageUrl ? (
                      <img
                        src={proj.coverImageUrl}
                        alt={proj.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
                        <span className="font-editorial text-xl font-semibold text-[var(--ink)]">
                          {proj.title}
                        </span>
                        <span className="mt-1 text-xs uppercase tracking-wider text-[var(--ink-soft)]">
                          In Progress · {proj.phase}
                        </span>
                      </div>
                    )}
                    <span className="absolute left-2.5 top-2.5 rounded-sm border border-[var(--ink)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold">
                      {proj.artStyle === 'bw-manga' ? 'B&W Manga' : 'Color Anime'}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="font-editorial text-lg font-semibold leading-snug text-[var(--ink)]">
                        {proj.title}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        {proj.characterCount} cast · {proj.settingCount} settings ·{' '}
                        {proj.readyPanelCount}/{proj.panelCount} panels ready
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 pt-2">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/studio/${proj.id}`}
                          className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Studio
                        </Link>
                        {proj.readyPanelCount > 0 && (
                          <Link
                            href={`/book/${proj.id}`}
                            className="manga-btn-primary inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Read
                          </Link>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(proj.id, e)}
                        title="Delete storybook"
                        className="rounded p-1.5 text-[var(--ink-soft)] hover:bg-red-50 hover:text-[var(--stamp)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
