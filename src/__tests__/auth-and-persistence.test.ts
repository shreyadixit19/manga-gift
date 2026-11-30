import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  canUserAccessProject,
  generateSessionToken,
  hashPassword,
  sessionExpiryIso,
  verifyPassword,
} from '@/lib/auth';
import { SqliteProjectRepository } from '@/lib/storage/sqlite-repository';

describe('Auth & Persistent Creations', () => {
  let tmpDir: string;
  let repo: SqliteProjectRepository;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-gift-auth-'));
    repo = new SqliteProjectRepository(path.join(tmpDir, 'test.db'));
  });

  afterEach(() => {
    repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('hashPassword & verifyPassword', () => {
    it('hashes passwords with unique salts and verifies correctly', () => {
      const hashA = hashPassword('SuperSecret123!');
      const hashB = hashPassword('SuperSecret123!');

      expect(hashA).not.toBe(hashB);
      expect(hashA).toContain(':');
      expect(verifyPassword('SuperSecret123!', hashA)).toBe(true);
      expect(verifyPassword('SuperSecret123!', hashB)).toBe(true);
      expect(verifyPassword('WrongPassword!', hashA)).toBe(false);
      expect(verifyPassword('SuperSecret123!', 'malformed-hash')).toBe(false);
    });
  });

  describe('user creation & lookup', () => {
    it('creates users with normalized emails and supports lookup by email and id', () => {
      const passwordHash = hashPassword('KeepsakePass99');
      const created = repo.createUser({
        email: '  Maya.Sato@Example.COM  ',
        displayName: 'Maya Sato',
        passwordHash,
      });

      expect(created.id).toBeTruthy();
      expect(created.email).toBe('maya.sato@example.com');
      expect(created.displayName).toBe('Maya Sato');

      const byEmail = repo.getUserByEmail('MAYA.SATO@example.com');
      expect(byEmail).not.toBeNull();
      expect(byEmail?.id).toBe(created.id);
      expect(verifyPassword('KeepsakePass99', byEmail!.passwordHash)).toBe(true);

      const byId = repo.getUserById(created.id);
      expect(byId).toEqual(created);
    });

    it('rejects duplicate emails', () => {
      repo.createUser({
        email: 'hana@example.com',
        displayName: 'Hana',
        passwordHash: hashPassword('Password123'),
      });

      expect(() =>
        repo.createUser({
          email: 'HANA@example.com',
          displayName: 'Hana Duplicate',
          passwordHash: hashPassword('Password456'),
        })
      ).toThrow();
    });
  });

  describe('session lifecycle', () => {
    it('creates, looks up, expires, and deletes sessions', () => {
      const user = repo.createUser({
        email: 'ren@example.com',
        displayName: 'Ren',
        passwordHash: hashPassword('RenSecret123'),
      });

      const token = generateSessionToken();
      expect(token).toHaveLength(64);
      repo.createSession(user.id, token, sessionExpiryIso());

      const lookedUp = repo.getSessionUser(token);
      expect(lookedUp).toEqual(user);

      repo.deleteSession(token);
      expect(repo.getSessionUser(token)).toBeNull();

      // Expired session should return null
      const expiredToken = generateSessionToken();
      const pastIso = new Date(Date.now() - 60_000).toISOString();
      repo.createSession(user.id, expiredToken, pastIso);
      expect(repo.getSessionUser(expiredToken)).toBeNull();
    });
  });

  describe('owner-scoped projects, access control, and guest claiming', () => {
    it('scopes listProjects by ownerId and defaults new projects to color-anime', () => {
      const alice = repo.createUser({
        email: 'alice@example.com',
        displayName: 'Alice',
        passwordHash: hashPassword('AlicePass123'),
      });
      const bob = repo.createUser({
        email: 'bob@example.com',
        displayName: 'Bob',
        passwordHash: hashPassword('BobPass12345'),
      });

      const guestProj = repo.createProject({ title: 'Guest Draft' });
      const aliceProj = repo.createProject({
        title: 'Alice Adventure',
        ownerId: alice.id,
      });
      const bobProj = repo.createProject({
        title: 'Bob Mystery',
        ownerId: bob.id,
        artStyle: 'bw-manga',
      });

      expect(guestProj.artStyle).toBe('color-anime');
      expect(guestProj.ownerId).toBeNull();
      expect(aliceProj.artStyle).toBe('color-anime');
      expect(bobProj.artStyle).toBe('bw-manga');

      const aliceList = repo.listProjects(alice.id);
      expect(aliceList.map((p) => p.id)).toEqual([aliceProj.id]);

      const bobList = repo.listProjects(bob.id);
      expect(bobList.map((p) => p.id)).toEqual([bobProj.id]);

      const guestList = repo.listProjects(null);
      expect(guestList.map((p) => p.id)).toEqual([guestProj.id]);

      const allList = repo.listProjects();
      expect(allList).toHaveLength(3);

      // Access checks
      expect(canUserAccessProject(guestProj, null)).toBe(true);
      expect(canUserAccessProject(guestProj, alice)).toBe(true);
      expect(canUserAccessProject(aliceProj, alice)).toBe(true);
      expect(canUserAccessProject(aliceProj, bob)).toBe(false);
      expect(canUserAccessProject(aliceProj, null)).toBe(false);
    });

    it('claims guest projects into a user account without reassigning other users projects', () => {
      const alice = repo.createUser({
        email: 'alice2@example.com',
        displayName: 'Alice',
        passwordHash: hashPassword('AlicePass123'),
      });
      const bob = repo.createUser({
        email: 'bob2@example.com',
        displayName: 'Bob',
        passwordHash: hashPassword('BobPass12345'),
      });

      const guest1 = repo.createProject({ title: 'Guest Chapter 1' });
      const guest2 = repo.createProject({ title: 'Guest Chapter 2' });
      const bobOwned = repo.createProject({
        title: 'Bob Keepsake',
        ownerId: bob.id,
      });

      // Claim a specific guest project (plus attempting to pass Bob's id should not claim Bob's)
      const claimedSpecific = repo.claimGuestProjects(alice.id, [
        guest1.id,
        bobOwned.id,
      ]);
      expect(claimedSpecific).toBe(1);
      expect(repo.getProject(guest1.id)?.ownerId).toBe(alice.id);
      expect(repo.getProject(guest2.id)?.ownerId).toBeNull();
      expect(repo.getProject(bobOwned.id)?.ownerId).toBe(bob.id);

      // Claim all remaining guest projects
      const claimedRest = repo.claimGuestProjects(alice.id);
      expect(claimedRest).toBe(1);
      expect(repo.getProject(guest2.id)?.ownerId).toBe(alice.id);
      expect(repo.getProject(bobOwned.id)?.ownerId).toBe(bob.id);

      expect(repo.listProjects(null)).toHaveLength(0);
      expect(repo.listProjects(alice.id).map((p) => p.id).sort()).toEqual(
        [guest1.id, guest2.id].sort()
      );
      expect(repo.listProjects(bob.id).map((p) => p.id)).toEqual([bobOwned.id]);
    });
  });
});
