import test from "node:test";
import assert from "node:assert/strict";
import {
  hasStoreUnits, unitSource, storeUnit, storeOrderUnit, storeCountPerOrderUnit,
  convertsForStore, countUnitLabel, orderUnitLabel, needToOrder, unitSummary,
  setStoreUnits, unitOptions,
} from "../src/units.js";

// The bell peppers, which are the reason this exists.
// Rio Bravo buys cases and counts cases. Rio Bravito counts pounds and
// collects them from Bravo.
const peppers = () => ({
  id: 1,
  name: "Red Bell Peppers",
  unit: "case",
  orderUnit: "",
  countPerOrderUnit: 0,
  storeInfo: {
    "Rio Bravo":   { par: 2, reorder: 1 },
    "Rio Bravito": { par: 10, reorder: 4, unit: "lbs" },
  },
});

// An item nobody has given per-store units: every store follows the item.
const napkins = () => ({
  id: 2,
  name: "Napkins",
  unit: "each",
  orderUnit: "case",
  countPerOrderUnit: 3000,
  storeInfo: { "Rio Bravito": { par: 6000, reorder: 3000 }, "Scott's": { par: 3000, reorder: 1000 } },
});

test("a store with no units of its own follows the item", () => {
  const i = napkins();
  assert.equal(hasStoreUnits(i, "Rio Bravito"), false);
  assert.equal(unitSource(i, "Rio Bravito"), "inherited");
  assert.equal(storeUnit(i, "Rio Bravito"), "each");
  assert.equal(storeOrderUnit(i, "Rio Bravito"), "case");
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravito"), 3000);
});

test("every store inherits the same units when none are set", () => {
  const i = napkins();
  for (const s of ["Rio Bravito", "Scott's"]) {
    assert.equal(orderUnitLabel(i, s), "case");
    assert.equal(countUnitLabel(i, s), "each");
  }
});

test("a store that sets its own counting unit uses it", () => {
  const i = peppers();
  assert.equal(hasStoreUnits(i, "Rio Bravito"), true);
  assert.equal(unitSource(i, "Rio Bravito"), "set");
  assert.equal(storeUnit(i, "Rio Bravito"), "lbs");
  assert.equal(storeUnit(i, "Rio Bravo"), "case");
});

test("the two restaurants label the same item differently", () => {
  const i = peppers();
  assert.equal(countUnitLabel(i, "Rio Bravo"), "case");
  assert.equal(countUnitLabel(i, "Rio Bravito"), "lbs");
});

// The whole point of the triple travelling together. Bravito counts pounds
// and has no conversion of its own; it must NOT pick up the item's order
// unit, which was written for an item counted in cases.
test("a store with its own unit does not inherit the item's conversion", () => {
  const i = peppers();
  i.orderUnit = "pallet";
  i.countPerOrderUnit = 40;
  assert.equal(storeOrderUnit(i, "Rio Bravito"), "", "Bravito must not borrow a pallet conversion");
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravito"), 0);
  assert.equal(convertsForStore(i, "Rio Bravito"), false);
  // Rio Bravo has no units of its own, so it still follows the item.
  assert.equal(storeOrderUnit(i, "Rio Bravo"), "pallet");
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 40);
});

test("a store can set its own conversion", () => {
  let i = peppers();
  i = setStoreUnits(i, "Rio Bravito", { unit: "lbs", orderUnit: "case", countPerOrderUnit: 25 });
  assert.equal(convertsForStore(i, "Rio Bravito"), true);
  assert.equal(orderUnitLabel(i, "Rio Bravito"), "case");
  assert.equal(countUnitLabel(i, "Rio Bravito"), "lbs");
});

test("need to order is counted in the store's own unit", () => {
  const i = peppers();
  // Bravo: par 2 cases, counted 0 -> 2 cases.
  assert.equal(needToOrder(2, 1, 0, i, "Rio Bravo"), 2);
  // Bravito: par 10 lbs, counted 4 -> 6 lbs, no conversion.
  assert.equal(needToOrder(10, 4, 4, i, "Rio Bravito"), 6);
});

test("need to order converts and rounds up, per store", () => {
  const i = napkins();
  // 6000 par, 100 counted = 5900 short, 3000 to a case -> 2 cases.
  assert.equal(needToOrder(6000, 3000, 100, i, "Rio Bravito"), 2);
  // One napkin short still needs a whole case.
  assert.equal(needToOrder(6000, 3000, 5999, i, "Rio Bravito"), 1);
});

test("a count at or above par orders nothing", () => {
  const i = peppers();
  assert.equal(needToOrder(2, 1, 2, i, "Rio Bravo"), 0);
  assert.equal(needToOrder(2, 1, 5, i, "Rio Bravo"), 0);
});

test("a blank count is not a zero count", () => {
  const i = peppers();
  for (const blank of ["", undefined, null]) {
    assert.equal(needToOrder(10, 4, blank, i, "Rio Bravito"), 0);
  }
});

test("an order unit with no number behind it is not a conversion", () => {
  const i = { unit: "lbs", orderUnit: "case", countPerOrderUnit: 0, storeInfo: { A: {} } };
  assert.equal(convertsForStore(i, "A"), false);
  assert.equal(orderUnitLabel(i, "A"), "lbs");
  assert.equal(needToOrder(10, 0, 4, i, "A"), 6, "falls back to counting units");
});

test("a number with no order unit named is not a conversion either", () => {
  const i = { unit: "lbs", orderUnit: "", countPerOrderUnit: 25, storeInfo: { A: {} } };
  assert.equal(convertsForStore(i, "A"), false);
  assert.equal(orderUnitLabel(i, "A"), "lbs");
  assert.equal(needToOrder(10, 0, 4, i, "A"), 6);
});

test("setting units writes all three keys together", () => {
  let i = napkins();
  i = setStoreUnits(i, "Scott's", { unit: "lbs", orderUnit: "case", countPerOrderUnit: 25 });
  const info = i.storeInfo["Scott's"];
  assert.equal(info.unit, "lbs");
  assert.equal(info.orderUnit, "case");
  assert.equal(info.countPerOrderUnit, 25);
  assert.equal(info.par, 3000, "other store fields are kept");
});

test("clearing the unit hands the store back to the item", () => {
  let i = peppers();
  i = setStoreUnits(i, "Rio Bravito", { unit: "" });
  assert.equal(hasStoreUnits(i, "Rio Bravito"), false);
  assert.equal(storeUnit(i, "Rio Bravito"), "case", "back to the item's unit");
  assert.equal(i.storeInfo["Rio Bravito"].par, 10, "par survives");
  assert.ok(!("orderUnit" in i.storeInfo["Rio Bravito"]));
});

test("an order unit equal to the counting unit is not stored as a conversion", () => {
  let i = napkins();
  i = setStoreUnits(i, "Scott's", { unit: "case", orderUnit: "Case", countPerOrderUnit: 1 });
  assert.equal(convertsForStore(i, "Scott's"), false);
  assert.equal(orderUnitLabel(i, "Scott's"), "case");
});

test("setting units does not touch the other store", () => {
  let i = peppers();
  i = setStoreUnits(i, "Rio Bravo", { unit: "flats" });
  assert.equal(storeUnit(i, "Rio Bravo"), "flats");
  assert.equal(storeUnit(i, "Rio Bravito"), "lbs");
});

test("the summary reads as a sentence", () => {
  const i = napkins();
  assert.equal(unitSummary(i, "Rio Bravito"), "Counts each · orders case (3000 each)");
  assert.equal(unitSummary(peppers(), "Rio Bravito"), "Counts lbs");
});

test("unit options keep anything already in use", () => {
  const items = [peppers(), napkins(), { unit: "drums", storeInfo: { A: { unit: "totes" } } }];
  const opts = unitOptions(items, ["each", "case", "lbs"]);
  assert.deepEqual(opts.slice(0, 3), ["each", "case", "lbs"]);
  assert.ok(opts.includes("drums"));
  assert.ok(opts.includes("totes"));
  assert.equal(new Set(opts).size, opts.length, "no duplicates");
});

test("a missing store reads as the item, not as a crash", () => {
  const i = napkins();
  assert.equal(storeUnit(i, "Nowhere"), "each");
  assert.equal(needToOrder(6000, 0, 100, i, "Nowhere"), 2);
});
