import type { AIMode } from '@/types/storybook';
import { GeminiAIProvider } from './gemini-provider';
import { MockAIProvider } from './mock-provider';
import type { MangaAIProvider } from './types';

export function getAIMode(): AIMode {
  const forceMock = process.env.MOCK_AI === 'true';
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (forceMock || !apiKey) {
    return 'mock';
  }
  return 'gemini';
}

export function getAIProvider(): MangaAIProvider {
  if (getAIMode() === 'mock') {
    return new MockAIProvider();
  }
  return new GeminiAIProvider({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    textModel: process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash',
    imageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-3-pro-image',
    imageSize: process.env.GEMINI_IMAGE_SIZE?.trim() || '2K',
  });
}
