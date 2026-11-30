import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalBlobStorage } from '@/lib/storage/local-blob-storage';

describe('LocalBlobStorage', () => {
  let tmpDir: string;
  let storage: LocalBlobStorage;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'manga-gift-blob-'));
    storage = new LocalBlobStorage(tmpDir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('saves and reads back binary buffers via relative path and public URL', async () => {
    const payload = Buffer.from('fake-png-bytes');
    const saved = await storage.saveBuffer({
      projectId: 'proj-1',
      category: 'characters',
      filename: 'maya-v1.png',
      buffer: payload,
      mimeType: 'image/png',
    });

    expect(saved.publicUrl).toBe('/api/assets/proj-1/characters/maya-v1.png');

    const byRel = await storage.readBuffer(saved.relativePath);
    expect(byRel?.buffer.equals(payload)).toBe(true);
    expect(byRel?.mimeType).toBe('image/png');

    const byUrl = await storage.readBufferFromPublicUrl(saved.publicUrl);
    expect(byUrl?.buffer.equals(payload)).toBe(true);

    await storage.deleteProjectAssets('proj-1');
    expect(await storage.readBuffer(saved.relativePath)).toBeNull();
  });

  it('rejects path traversal attempts cleanly', async () => {
    expect(await storage.readBuffer('../../etc/passwd')).toBeNull();
    expect(await storage.readBuffer('proj-1/../../secret.txt')).toBeNull();
    expect(await storage.readBufferFromPublicUrl('/etc/passwd')).toBeNull();
  });
});
