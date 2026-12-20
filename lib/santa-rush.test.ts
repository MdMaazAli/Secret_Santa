import { describe, expect, it } from 'vitest';
import { computeDeliveryPoints, createRng, generateTrackSegments } from './santa-rush';

describe('santa-rush deterministic engine', () => {
  it('reproduces identical RNG sequences for identical seeds', () => {
    const a = createRng(20261225);
    const b = createRng(20261225);
    const seqA = Array.from({ length: 8 }, () => a());
    const seqB = Array.from({ length: 8 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it('generates identical track layouts from the same room seed', () => {
    const track1 = generateTrackSegments(774123, 30);
    const track2 = generateTrackSegments(774123, 30);
    const trackOther = generateTrackSegments(884999, 30);

    expect(track1).toEqual(track2);
    expect(track1).not.toEqual(trackOther);
    expect(track1.some((t) => t.kind === 'cottage' && (t.chimneyWidth ?? 0) > 0)).toBe(true);
  });

  it('caps chimney delivery streak multipliers cleanly', () => {
    expect(computeDeliveryPoints(0)).toBe(100);
    expect(computeDeliveryPoints(1)).toBe(125);
    expect(computeDeliveryPoints(3)).toBe(175);
    expect(computeDeliveryPoints(4)).toBe(200);
    expect(computeDeliveryPoints(9)).toBe(200);
  });
});
