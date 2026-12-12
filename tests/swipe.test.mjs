import test from 'node:test';
import assert from 'node:assert/strict';
import { swipeDirection } from '../www/dashboard-deck-card.js';
test('accepts deliberate horizontal swipes in both directions', () => {
  assert.equal(swipeDirection(100, 12, 350), -1);
  assert.equal(swipeDirection(-90, 12, 250), 1);
});
test('ignores taps, diagonal drags, vertical scrolls and slow gestures', () => {
  for (const args of [[5, 3, 120], [90, 90, 200], [75, 140, 200], [110, 10, 1000]]) {
    assert.equal(swipeDirection(...args), 0);
  }
});
