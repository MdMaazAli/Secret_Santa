'use client';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '@/amplify/data/resource';

let cachedClient: ReturnType<typeof generateClient<Schema>> | null = null;

export function getAmplifyClient() {
  if (!cachedClient) {
    cachedClient = generateClient<Schema>();
  }
  return cachedClient;
}

/**
 * Extracts a human-readable message from Amplify/GraphQL/RxJS errors so plain
 * error objects never surface as "[object Object]".
 */
export function getAmplifyErrorMessage(err: unknown, fallback = 'Request failed'): string {
  if (typeof err === 'string') return err.trim() || fallback;
  if (err instanceof Error) return err.message || fallback;
  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    if ('error' in record && record.error) {
      return getAmplifyErrorMessage(record.error, fallback);
    }
    if (Array.isArray(record.errors) && record.errors.length > 0) {
      const msgs = record.errors
        .map((e) => (e && typeof e === 'object' && 'message' in e ? String(e.message) : ''))
        .filter(Boolean);
      if (msgs.length > 0) return msgs.join('; ');
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }
    if (typeof record.errorType === 'string' && record.errorType.trim()) {
      return record.errorType;
    }
  }
  return fallback;
}
