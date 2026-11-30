import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { AuthForm } from '@/components/auth/AuthForm';

export const dynamic = 'force-dynamic';

function sanitizeNext(raw?: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

export default async function AuthPage(props: {
  searchParams: Promise<{ next?: string; mode?: string }>;
}) {
  const params = await props.searchParams;
  const safeNext = sanitizeNext(params.next);
  const initialMode = params.mode === 'signup' ? 'signup' : 'signin';

  const currentUser = await getCurrentUser();
  if (currentUser) {
    redirect(safeNext);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-2 border-[var(--ink)] bg-[var(--paper-card)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center border-2 border-[var(--ink)] bg-[var(--stamp)] font-editorial text-lg font-bold text-white shadow-[2px_2px_0_#141413]">
              漫
            </span>
            <div>
              <span className="font-editorial text-xl font-bold tracking-tight text-[var(--ink)]">
                Manga Gift
              </span>
              <span className="ml-2 hidden text-xs uppercase tracking-[0.16em] text-[var(--ink-soft)] sm:inline">
                Keepsake Storybook Studio
              </span>
            </div>
          </Link>

          <Link
            href={safeNext}
            className="manga-btn-secondary inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6">
        <AuthForm nextUrl={safeNext} initialMode={initialMode} />
      </main>
    </div>
  );
}
