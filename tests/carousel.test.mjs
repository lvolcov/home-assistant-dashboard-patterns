import assert from "node:assert/strict";
import test from "node:test";
import { dragOffset, releaseDirection } from "../www/dashboard-deck-card.js";

test("slides with the finger and resists the end of the carousel", () => {
  assert.equal(dragOffset(160, 1, 4, 1340), 160);
  assert.equal(dragOffset(-210, 1, 4, 1340), -210);
  assert.equal(dragOffset(160, 0, 4, 1340), 32);
  assert.equal(dragOffset(-160, 3, 4, 1340), -32);
  assert.equal(dragOffset(1600, 1, 4, 1340), 1340);
});

test("snaps back on a short movement and advances after a committed slow drag", () => {
  assert.equal(releaseDirection(-56, 2, 120, 1340), 0);
  assert.equal(releaseDirection(-110, 5, 250, 1340), 1);
  assert.equal(releaseDirection(300, 12, 1100, 1340), -1);
  assert.equal(releaseDirection(300, 280, 240, 1340), 0);
});
