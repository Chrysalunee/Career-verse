import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorldRenderProfile } from '../js/world3d/performance.js';

test('entry-level devices receive a balanced render profile', () => {
  const profile = getWorldRenderProfile({ devicePixelRatio: 2.5, hardwareConcurrency: 4, deviceMemory: 4 });
  assert.equal(profile.tier, 'balanced');
  assert.equal(profile.pixelRatio, 1.25);
  assert.equal(profile.shadowMapSize, 1024);
  assert.equal(profile.antialias, false);
});

test('capable devices retain the higher-quality profile with a safe pixel ratio cap', () => {
  const profile = getWorldRenderProfile({ devicePixelRatio: 2.5, hardwareConcurrency: 12, deviceMemory: 16 });
  assert.equal(profile.tier, 'high');
  assert.equal(profile.pixelRatio, 1.75);
  assert.equal(profile.shadowMapSize, 2048);
  assert.equal(profile.antialias, true);
});

test('ordinary device pixel ratios are preserved when below the profile cap', () => {
  const profile = getWorldRenderProfile({ devicePixelRatio: 1.1, hardwareConcurrency: 8, deviceMemory: 8 });
  assert.equal(profile.pixelRatio, 1.1);
});

test('missing or invalid device hints safely fall back to the high profile', () => {
  const profile = getWorldRenderProfile({ devicePixelRatio: Number.NaN, hardwareConcurrency: 0, deviceMemory: undefined });
  assert.equal(profile.tier, 'high');
  assert.equal(profile.pixelRatio, 1);
});
