import assert from "node:assert/strict";
import test from "node:test";
import { upcomingPriceSlots } from "../www/agile-prices-card.js";

const iso = (time) => `2026-01-10T${time}:00Z`;
const rate = (start, end, value_inc_vat) => ({
  start: iso(start), end: iso(end), value_inc_vat,
});

test("keeps the last hour and future rates, including negative prices", () => {
  const slots = upcomingPriceSlots([
    [rate("08:30", "09:00", 0.15), rate("09:00", "09:30", 0.10)],
    [rate("11:00", "11:30", 0.30), rate("10:00", "10:30", -0.04)],
    null,
  ], Date.parse(iso("10:00")));

  assert.deepEqual(slots.map(({ start }) => start), ["09:00", "10:00", "11:00"]
    .map((time) => Date.parse(iso(time))));
  assert.deepEqual(slots.map(({ price }) => price), [10, -4, 30]);
});

test("uses the latest duplicate slot and skips invalid intervals", () => {
  const slots = upcomingPriceSlots([
    [rate("10:00", "10:30", 0.20)],
    [rate("10:00", "10:30", 0.24), rate("11:00", "10:30", 0.27),
      rate("11:30", "12:00", "0.25")],
  ], Date.parse(iso("10:00")));

  assert.equal(slots.length, 1);
  assert.equal(slots[0].price, 24);
});
