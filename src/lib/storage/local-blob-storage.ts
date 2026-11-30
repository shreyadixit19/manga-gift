import fs from 'node:fs/promises';
import path from 'node:path';
import type { BlobStorage, StoredBlob } from './types';

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const EXT_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

export function extensionForMime(mimeType: string): string {
  return EXT_BY_MIME[mimeType.toLowerCase()] ?? '.png';
}

export function mimeForPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

function sanitizeSegment(segment: string): string {
  const cleaned = segment.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.includes('..')) {
    throw new Error(`Invalid path segment: ${segment}`);
  }
  return cleaned;
}

export class LocalBlobStorage implements BlobStorage {
  private readonly assetsRoot: string;

  constructor(dataDir: string) {
    this.assetsRoot = path.resolve(dataDir, 'assets');
  }

  private resolveSafePath(relativePath: string): string {
    const normalized = relativePath.replace(/^\/+/, '');
    if (!normalized || normalized.includes('\0')) {
      throw new Error('Invalid asset path');
    }
    const parts = normalized.split('/').filter(Boolean);
    if (parts.length < 2) {
      throw new Error('Invalid asset path depth');
    }
    for (const part of parts) {
      if (part === '.' || part === '..' || part.includes('..')) {
        throw new Error('Path traversal rejected');
      }
    }
    const resolved = path.resolve(this.assetsRoot, ...parts);
    const rootWithSep = this.assetsRoot.endsWith(path.sep)
      ? this.assetsRoot
      : `${this.assetsRoot}${path.sep}`;
    if (!resolved.startsWith(rootWithSep)) {
      throw new Error('Path escapes asset root');
    }
    return resolved;
  }

  async saveBuffer(params: {
    projectId: string;
    category: 'characters' | 'settings' | 'panels' | 'covers';
    filename: string;
    buffer: Buffer;
    mimeType: string;
  }): Promise<StoredBlob> {
    const safeProjectId = sanitizeSegment(params.projectId);
    const safeCategory = sanitizeSegment(params.category);
    const safeFilename = sanitizeSegment(params.filename);

    const relativePath = `${safeProjectId}/${safeCategory}/${safeFilename}`;
    const targetPath = this.resolveSafePath(relativePath);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, params.buffer);

    return {
      relativePath,
      publicUrl: `/api/assets/${relativePath}`,
      mimeType: params.mimeType,
    };
  }

  async readBuffer(
    relativePath: string
  ): Promise<{ buffer: Buffer; mimeType: string } | null> {
    try {
      const targetPath = this.resolveSafePath(relativePath);
      const buffer = await fs.readFile(targetPath);
      return { buffer, mimeType: mimeForPath(targetPath) };
    } catch {
      return null;
    }
  }

  async readBufferFromPublicUrl(
    publicUrl: string
  ): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const prefix = '/api/assets/';
    if (!publicUrl.startsWith(prefix)) {
      return null;
    }
    return this.readBuffer(publicUrl.slice(prefix.length));
  }

  async deleteProjectAssets(projectId: string): Promise<void> {
    const safeProjectId = sanitizeSegment(projectId);
    const projectDir = path.resolve(this.assetsRoot, safeProjectId);
    const rootWithSep = this.assetsRoot.endsWith(path.sep)
      ? this.assetsRoot
      : `${this.assetsRoot}${path.sep}`;
    if (!projectDir.startsWith(rootWithSep)) {
      throw new Error('Path escapes asset root');
    }
    await fs.rm(projectDir, { recursive: true, force: true });
  }
}
