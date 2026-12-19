import { describe, expect, it } from 'vitest';
import {
  formatExchangeCountdown,
  formatQaTime,
  sortQaMessagesChronologically,
} from './game-prompts';

describe('sortQaMessagesChronologically', () => {
  it('orders unordered sender and reply messages oldest-to-newest by createdAt', () => {
    const unordered = [
      { id: '00-reply-later', body: 'Received reply', createdAt: '2026-12-19T13:10:00.000Z' },
      { id: 'ff-sender-first', body: 'Sender opening question', createdAt: '2026-12-19T13:05:00.000Z' },
      { id: '55-sender-followup', body: 'Sender follow-up', createdAt: '2026-12-19T13:12:00.000Z' },
    ];

    const sorted = sortQaMessagesChronologically(unordered);
    expect(sorted.map((m) => m.id)).toEqual([
      'ff-sender-first',
      '00-reply-later',
      '55-sender-followup',
    ]);
  });

  it('deduplicates repeated message ids and keeps the latest updated payload', () => {
    const items = [
      { id: 'm-2', body: 'Reply', isRead: false, createdAt: '2026-12-19T13:02:00.000Z' },
      { id: 'm-1', body: 'Hello', isRead: true, createdAt: '2026-12-19T13:01:00.000Z' },
      { id: 'm-2', body: 'Reply', isRead: true, createdAt: '2026-12-19T13:02:00.000Z' },
    ];

    const sorted = sortQaMessagesChronologically(items);
    expect(sorted).toEqual([
      { id: 'm-1', body: 'Hello', isRead: true, createdAt: '2026-12-19T13:01:00.000Z' },
      { id: 'm-2', body: 'Reply', isRead: true, createdAt: '2026-12-19T13:02:00.000Z' },
    ]);
  });

  it('preserves insertion order for equal timestamps and keeps timestamped items before untimestamped ones', () => {
    const items = [
      { id: 'pending', createdAt: undefined },
      { id: 'b', createdAt: '2026-12-19T13:00:00.000Z' },
      { id: 'a', createdAt: '2026-12-19T13:00:00.000Z' },
    ];

    const sorted = sortQaMessagesChronologically(items);
    expect(sorted.map((m) => m.id)).toEqual(['b', 'a', 'pending']);
  });
});

describe('formatQaTime', () => {
  it('returns null for missing or invalid dates and formatted time for valid ISO dates', () => {
    expect(formatQaTime(null)).toBeNull();
    expect(formatQaTime(undefined)).toBeNull();
    expect(formatQaTime('not-a-date')).toBeNull();
    expect(formatQaTime('2026-12-19T13:15:00.000Z')).toMatch(/\d{1,2}:\d{2}/);
  });
});

describe('formatExchangeCountdown', () => {
  const refNow = new Date(2026, 11, 19); // Dec 19, 2026 local

  it('formats same-day, next-day, multi-day, and past/invalid dates accurately', () => {
    expect(formatExchangeCountdown('2026-12-19', refNow)).toBe('EXCHANGE DAY');
    expect(formatExchangeCountdown('2026-12-20', refNow)).toBe('1 DAY LEFT');
    expect(formatExchangeCountdown('2026-12-24', refNow)).toBe('5 DAYS LEFT');
    expect(formatExchangeCountdown('24-12-2026', refNow)).toBe('5 DAYS LEFT');
    expect(formatExchangeCountdown('2026-12-10', refNow)).toBe('SEASON LIVE');
    expect(formatExchangeCountdown(null, refNow)).toBe('SEASON LIVE');
  });
});
