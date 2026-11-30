import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { clearSessionCookie, SESSION_COOKIE_NAME } from '@/lib/auth';
import { getProjectRepository } from '@/lib/storage';

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const repo = getProjectRepository();
    repo.deleteSession(token);
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
