/**
 * Tests for the elevation fetch fallback path (Task: prevent misleading
 * flat-terrain plans when elevation data silently fails).
 *
 * Verifies:
 *   1. Successful open-meteo responses map elevations onto the points.
 *   2. Network failure returns zero-elevation points with unavailable: true
 *      and logs a warning (never throws).
 *   3. Malformed responses (missing/empty elevation array) also mark
 *      unavailable: true and log.
 *
 * Run with:
 *   npm run test:elevation
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { fetchElevationData } from '../lib/elevation.ts';

const points = [
  { latitude: 37.5665, longitude: 126.978 },
  { latitude: 37.57, longitude: 126.98 },
  { latitude: 37.575, longitude: 126.982 },
];

let warnings: string[] = [];
const originalWarn = console.warn;

beforeEach(() => {
  warnings = [];
  console.warn = (...args: any[]) => {
    warnings.push(args.map(String).join(' '));
  };
});

afterEach(() => {
  console.warn = originalWarn;
});

describe('fetchElevationData', () => {
  it('maps elevations onto points when open-meteo responds', async () => {
    const fetchImpl = async (url: string) => {
      assert.ok(url.includes('api.open-meteo.com/v1/elevation'));
      return { json: async () => ({ elevation: [38, 52, 61] }) };
    };
    const result = await fetchElevationData(points, fetchImpl);
    assert.equal(result.unavailable, false);
    assert.deepEqual(result.points.map((p) => p.elevation), [38, 52, 61]);
    assert.equal(result.points[0].latitude, points[0].latitude);
    assert.equal(warnings.length, 0);
  });

  it('falls back to zero elevation and unavailable: true when fetch throws', async () => {
    const fetchImpl = async () => {
      throw new Error('network down');
    };
    const result = await fetchElevationData(points, fetchImpl);
    assert.equal(result.unavailable, true);
    assert.equal(result.points.length, points.length);
    assert.ok(result.points.every((p) => p.elevation === 0));
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes('elevation fetch failed'));
  });

  it('marks unavailable when response has no elevation array', async () => {
    const fetchImpl = async () => ({ json: async () => ({ error: true, reason: 'rate limited' }) });
    const result = await fetchElevationData(points, fetchImpl);
    assert.equal(result.unavailable, true);
    assert.ok(result.points.every((p) => p.elevation === 0));
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes('no elevation array'));
  });

  it('marks unavailable when elevation array is empty', async () => {
    const fetchImpl = async () => ({ json: async () => ({ elevation: [] }) });
    const result = await fetchElevationData(points, fetchImpl);
    assert.equal(result.unavailable, true);
    assert.ok(result.points.every((p) => p.elevation === 0));
  });
});
