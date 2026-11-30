import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  generateSessionToken,
  sessionExpiryIso,
  setSessionCookie,
  verifyPassword,
} from '@/lib/auth';
import { getProjectRepository } from '@/lib/storage';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
  claimGuestProjects: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);

    const repo = getProjectRepository();
    const record = repo.getUserByEmail(parsed.email);
    if (!record || !verifyPassword(parsed.password, record.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (parsed.claimGuestProjects) {
      repo.claimGuestProjects(record.id);
    }

    const token = generateSessionToken();
    repo.createSession(record.id, token, sessionExpiryIso());
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: record.id,
        email: record.email,
        displayName: record.displayName,
        createdAt: record.createdAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sign in failed' },
      { status: 400 }
    );
  }
}
