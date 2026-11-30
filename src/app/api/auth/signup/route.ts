import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  generateSessionToken,
  hashPassword,
  sessionExpiryIso,
  setSessionCookie,
} from '@/lib/auth';
import { getProjectRepository } from '@/lib/storage';

const signupSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  displayName: z.string().min(1, 'Please enter your name.').max(60),
  claimGuestProjects: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.parse(body);

    const repo = getProjectRepository();
    if (repo.getUserByEmail(parsed.email)) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Try signing in instead.' },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(parsed.password);
    const user = repo.createUser({
      email: parsed.email,
      displayName: parsed.displayName,
      passwordHash,
    });

    if (parsed.claimGuestProjects) {
      repo.claimGuestProjects(user.id);
    }

    const token = generateSessionToken();
    repo.createSession(user.id, token, sessionExpiryIso());
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sign up failed' },
      { status: 400 }
    );
  }
}
