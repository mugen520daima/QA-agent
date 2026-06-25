import { createHash } from 'node:crypto';
import type { InteractiveElement } from '../types.js';
import { normalizeForHash, truncate } from './text.js';

export function stableHash(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

export function normalizeUrlForHash(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const volatileKeys = ['_', 't', 'ts', 'timestamp', 'time', 'cacheBust', 'cache_bust', 'rnd', 'random'];
    for (const key of volatileKeys) {
      url.searchParams.delete(key);
    }

    const sortedParams = Array.from(url.searchParams.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${normalizeForHash(value)}`)
      .join('&');

    return `${url.origin}${url.pathname}${sortedParams ? `?${sortedParams}` : ''}${url.hash ? '#hash' : ''}`;
  } catch {
    return normalizeForHash(rawUrl);
  }
}

export function buildStateHash(input: {
  url: string;
  title: string;
  visibleText: string[];
  interactiveElements: InteractiveElement[];
  dialogText?: string;
}): string {
  const elementSignatures = input.interactiveElements
    .map((element) =>
      [
        element.type,
        normalizeForHash(element.text),
        normalizeForHash(element.ariaLabel),
        normalizeForHash(element.placeholder),
        element.actionType,
      ].join('|'),
    )
    .sort()
    .join(';');

  const raw = [
    normalizeUrlForHash(input.url),
    normalizeForHash(input.title),
    truncate(normalizeForHash(input.visibleText.join(' ')), 4000),
    truncate(elementSignatures, 4000),
    normalizeForHash(input.dialogText ?? ''),
  ].join('\n---\n');

  return stableHash(raw);
}
