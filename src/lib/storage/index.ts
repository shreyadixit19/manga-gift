import path from 'node:path';
import { LocalBlobStorage } from './local-blob-storage';
import { SqliteProjectRepository } from './sqlite-repository';
import type { BlobStorage, ProjectRepository } from './types';

interface StorageSingletons {
  repo?: SqliteProjectRepository;
  blob?: LocalBlobStorage;
  dataDir?: string;
}

const globalForStorage = globalThis as unknown as {
  __mangaGiftStorage?: StorageSingletons;
};

function getDataDir(): string {
  return path.resolve(process.cwd(), process.env.DATA_DIR || './.data');
}

export function getProjectRepository(): ProjectRepository {
  const dataDir = getDataDir();
  if (!globalForStorage.__mangaGiftStorage) {
    globalForStorage.__mangaGiftStorage = {};
  }
  if (
    !globalForStorage.__mangaGiftStorage.repo ||
    globalForStorage.__mangaGiftStorage.dataDir !== dataDir
  ) {
    globalForStorage.__mangaGiftStorage.repo?.close();
    globalForStorage.__mangaGiftStorage.repo = new SqliteProjectRepository(
      path.join(dataDir, 'manga-gift.db')
    );
    globalForStorage.__mangaGiftStorage.dataDir = dataDir;
  }
  return globalForStorage.__mangaGiftStorage.repo;
}

export function getBlobStorage(): BlobStorage {
  const dataDir = getDataDir();
  if (!globalForStorage.__mangaGiftStorage) {
    globalForStorage.__mangaGiftStorage = {};
  }
  if (
    !globalForStorage.__mangaGiftStorage.blob ||
    globalForStorage.__mangaGiftStorage.dataDir !== dataDir
  ) {
    globalForStorage.__mangaGiftStorage.blob = new LocalBlobStorage(dataDir);
  }
  return globalForStorage.__mangaGiftStorage.blob;
}
