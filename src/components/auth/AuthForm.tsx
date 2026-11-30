'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, BookMarked, Lock, Mail, User } from 'lucide-react';

interface AuthFormProps {
  nextUrl?: string;
  initialMode?: 'signin' | 'signup';
}

function sanitizeNextUrl(raw?: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

function formatApiError(rawError: unknown, fallback: string): string {
  if (typeof rawError !== 'string' || !rawError.trim()) return fallback;
  const trimmed = rawError.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Array<{ message?: string }>;
      const messages = parsed
        .map((item) => item?.message)
        .filter((msg): msg is string => Boolean(msg));
      if (messages.length > 0) return messages.join(' ');
    } catch {
      // Fall through to raw string
    }
  }
  return trimmed;
}

export function AuthForm({
  nextUrl = '/',
  initialMode = 'signin',
}: AuthFormProps) {
  const router = useRouter();
  const safeNext = sanitizeNextUrl(nextUrl);

  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [claimGuestProjects, setClaimGuestProjects] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const payload =
        mode === 'signup'
          ? {
              email: email.trim(),
              password,
              displayName: displayName.trim(),
              claimGuestProjects,
            }
          : {
              email: email.trim(),
              password,
              claimGuestProjects,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          formatApiError(
            data.error,
            mode === 'signup'
              ? 'Could not create your account. Please check your details.'
              : 'Invalid email or password.'
          )
        );
        setSubmitting(false);
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="manga-frame w-full max-w-md overflow-hidden rounded-sm">
      {/* Mode Tabs */}
      <div
        role="tablist"
        aria-label="Account authentication mode"
        className="grid grid-cols-2 border-b-2 border-[var(--ink)] bg-[var(--paper-warm)]"
      >
        <button
          id="auth-tab-signin"
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          onClick={() => {
            setMode('signin');
            setError(null);
          }}
          className={`px-4 py-3.5 text-sm font-semibold transition-colors ${
            mode === 'signin'
              ? 'border-r-2 border-[var(--ink)] bg-[var(--paper-card)] text-[var(--ink)]'
              : 'border-r-2 border-[var(--ink)] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]'
          }`}
        >
          Sign In
        </button>
        <button
          id="auth-tab-signup"
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => {
            setMode('signup');
            setError(null);
          }}
          className={`px-4 py-3.5 text-sm font-semibold transition-colors ${
            mode === 'signup'
              ? 'bg-[var(--paper-card)] text-[var(--ink)]'
              : 'text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]'
          }`}
        >
          Create Account
        </button>
      </div>

      {/* Form Body */}
      <form onSubmit={handleSubmit} className="space-y-4 p-6 sm:p-7">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--stamp)]">
            {mode === 'signin' ? 'Welcome Back' : 'New Keepsake Shelf'}
          </p>
          <h1 className="mt-1 font-editorial text-2xl font-semibold text-[var(--ink)]">
            {mode === 'signin'
              ? 'Sign in to your bookshelf'
              : 'Create your Manga Gift account'}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {mode === 'signin'
              ? 'Access all your saved manga storybooks and pick up right where you left off.'
              : 'Keep your animated storybooks, cast portraits, and drafts safely tied to your account.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-sm border-2 border-[var(--stamp)] bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[var(--stamp-dark)]"
          >
            {error}
          </div>
        )}

        {mode === 'signup' && (
          <div>
            <label
              htmlFor="auth-display-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--ink)]"
            >
              Display Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" />
              <input
                id="auth-display-name"
                name="displayName"
                type="text"
                required
                maxLength={60}
                autoComplete="name"
                placeholder="e.g. Maya Sato"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-sm border-2 border-[var(--ink)] bg-white py-2.5 pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--ink)]"
          >
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" />
            <input
              id="auth-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-sm border-2 border-[var(--ink)] bg-white py-2.5 pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--ink)]"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" />
            <input
              id="auth-password"
              name="password"
              type="password"
              required
              minLength={mode === 'signup' ? 8 : 1}
              autoComplete={
                mode === 'signup' ? 'new-password' : 'current-password'
              }
              placeholder={
                mode === 'signup' ? 'At least 8 characters' : 'Enter your password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-sm border-2 border-[var(--ink)] bg-white py-2.5 pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus:outline-none focus:ring-2 focus:ring-[var(--stamp)]"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-[var(--border-soft)] bg-[var(--paper)] px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-muted)]">
          <input
            id="auth-claim-guest"
            type="checkbox"
            checked={claimGuestProjects}
            onChange={(e) => setClaimGuestProjects(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--stamp)]"
          />
          <span className="flex items-start gap-1.5">
            <BookMarked className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--stamp)]" />
            <span>
              Save any guest storybooks I started into my account
            </span>
          </span>
        </label>

        <button
          id="auth-submit-btn"
          type="submit"
          disabled={submitting}
          className="manga-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-sm px-5 py-3 text-sm font-semibold disabled:opacity-60"
        >
          <span>
            {submitting
              ? mode === 'signup'
                ? 'Creating Account...'
                : 'Signing In...'
              : mode === 'signup'
              ? 'Create Account'
              : 'Sign In'}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>

        <div className="border-t border-[var(--border-soft)] pt-4 text-center text-xs text-[var(--ink-muted)]">
          <Link
            href={safeNext}
            className="underline decoration-[var(--border-soft)] underline-offset-4 hover:text-[var(--ink)] hover:decoration-[var(--ink)]"
          >
            Continue browsing as guest
          </Link>
        </div>
      </form>
    </div>
  );
}
