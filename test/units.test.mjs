import test from "node:test";
import assert from "node:assert/strict";
import {
  hasStoreUnits, hasStoreOrderUnit, unitSource, orderUnitSource, storeUnit,
  storeOrderUnit, storeCountPerOrderUnit,
  convertsForStore, countUnitLabel, orderUnitLabel, needToOrder, needToOrderUnit,
  unitSummary,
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
  // Still the package it is bought in -- that much was said.
  assert.equal(orderUnitLabel(i, "A"), "case");
  // But a computed shortage is in pounds, and is labelled in pounds.
  assert.equal(needToOrder(10, 0, 4, i, "A"), 6, "falls back to counting units");
  assert.equal(needToOrderUnit(i, "A"), "lbs");
});

test("a number with no order unit named is not a conversion either", () => {
  const i = { unit: "lbs", orderUnit: "", countPerOrderUnit: 25, storeInfo: { A: {} } };
  assert.equal(convertsForStore(i, "A"), false);
  assert.equal(orderUnitLabel(i, "A"), "lbs", "no package was ever named");
  assert.equal(needToOrder(10, 0, 4, i, "A"), 6);
  assert.equal(needToOrderUnit(i, "A"), "lbs");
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
  assert.equal(storeCountPerOrderUnit(i, "Scott's"), 0, "no number stored for it");
  // Nothing is converted, so a computed shortage stays in what is counted.
  assert.equal(needToOrderUnit(i, "Scott's"), "case");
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

// ── The order unit on its own ───────────────────────────────────────────
//
// The green bell peppers as they actually are: every restaurant counts them
// each, the item says a bag of 6, and Rio Bravo buys a whole case. Nobody
// should have to redefine Rio Bravo's counting unit to say that.
const greenPeppers = () => ({
  id: 3,
  name: "Green Bell Peppers",
  unit: "ea",
  orderUnit: "bg",
  countPerOrderUnit: 6,
  storeInfo: {
    "Rio Bravo":   { par: 2, reorder: 1 },
    "Rio Bravito": { par: 12, reorder: 6, pickUpFrom: "Rio Bravo" },
    "Scott's":     { par: 6, reorder: 3 },
  },
});

test("a store can take its own order unit without touching its counting unit", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs", countPerOrderUnit: 30 });

  assert.equal(hasStoreUnits(i, "Rio Bravo"), false, "counting unit untouched");
  assert.equal(unitSource(i, "Rio Bravo"), "inherited");
  assert.equal(hasStoreOrderUnit(i, "Rio Bravo"), true);
  assert.equal(orderUnitSource(i, "Rio Bravo"), "set");

  assert.equal(countUnitLabel(i, "Rio Bravo"), "ea", "still counts each");
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "cs", "orders cases");
  // The whole ask: the same item, two sheets, two packages.
  assert.equal(orderUnitLabel(i, "Rio Bravito"), "bg");
  assert.equal(orderUnitLabel(i, "Scott's"), "bg");
});

test("each store's shortage converts by its own package", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs", countPerOrderUnit: 30 });
  // Bravo: par 60 ea, counted 5 -> 55 short, 30 to a case -> 2 cases.
  assert.equal(needToOrder(60, 30, 5, i, "Rio Bravo"), 2);
  // Bravito: par 12 ea, counted 0 -> 12 short, 6 to a bag -> 2 bags.
  assert.equal(needToOrder(12, 6, 0, i, "Rio Bravito"), 2);
});

test("a store can opt out of the item's package by naming its counting unit", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravito", { orderUnit: "ea" });
  assert.equal(hasStoreOrderUnit(i, "Rio Bravito"), true, "a real answer, not a blank");
  assert.equal(convertsForStore(i, "Rio Bravito"), false);
  assert.equal(orderUnitLabel(i, "Rio Bravito"), "ea", "loose peppers, not bags");
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravito"), 0, "no number to carry");
  // 12 short, ordered loose.
  assert.equal(needToOrder(12, 6, 0, i, "Rio Bravito"), 12);
  // And the other restaurants are untouched.
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "bg");
});

test("clearing the order unit hands the package back to the item", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs", countPerOrderUnit: 30 });
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "" });
  assert.equal(hasStoreOrderUnit(i, "Rio Bravo"), false);
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "bg");
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 6);
  assert.equal(i.storeInfo["Rio Bravo"].par, 2, "par survives");
});

test("an owned order unit survives a store counting in its own unit", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs", countPerOrderUnit: 30 });
  i = setStoreUnits(i, "Rio Bravo", { unit: "lbs" });
  assert.equal(storeUnit(i, "Rio Bravo"), "lbs");
  assert.equal(storeOrderUnit(i, "Rio Bravo"), "cs", "still buys cases");
  // 30 was thirty each. It is not thirty pounds, so it is gone, not reused.
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 0);
  assert.equal(convertsForStore(i, "Rio Bravo"), false);
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "cs", "still buys cases, on the tag too");
  assert.equal(needToOrderUnit(i, "Rio Bravo"), "lbs", "but the shortage is still in lbs");
  assert.equal(needToOrder(40, 20, 10, i, "Rio Bravo"), 30, "counts until it is re-stated");
});

test("changing the counting unit back and forth does not resurrect the number", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs", countPerOrderUnit: 30 });
  i = setStoreUnits(i, "Rio Bravo", { unit: "lbs" });
  i = setStoreUnits(i, "Rio Bravo", { unit: "" });
  assert.equal(storeUnit(i, "Rio Bravo"), "ea");
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 0, "must be re-stated by hand");
});

test("re-stating the same counting unit leaves the conversion alone", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs", countPerOrderUnit: 30 });
  i = setStoreUnits(i, "Rio Bravo", { unit: "ea" });
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 30);
  assert.equal(convertsForStore(i, "Rio Bravo"), true);
});

test("a number cannot be stored against an order unit the store does not own", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Scott's", { countPerOrderUnit: 99 });
  assert.equal(storeCountPerOrderUnit(i, "Scott's"), 6, "still the item's conversion");
  assert.ok(!("countPerOrderUnit" in i.storeInfo["Scott's"]));
});

test("the order unit is set before the number, and the number lands after", () => {
  // How the UI actually does it: pick the package, then type how many fit.
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs" });
  assert.equal(storeOrderUnit(i, "Rio Bravo"), "cs");
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "cs", "Quick Order says cs right away");
  assert.equal(convertsForStore(i, "Rio Bravo"), false, "but nothing can be converted yet");
  assert.equal(needToOrderUnit(i, "Rio Bravo"), "ea", "so a computed shortage stays in ea");
  i = setStoreUnits(i, "Rio Bravo", { countPerOrderUnit: 30 });
  assert.equal(convertsForStore(i, "Rio Bravo"), true);
  assert.equal(needToOrderUnit(i, "Rio Bravo"), "cs");
});

test("changing the package does not carry the old package's number over", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "bx", countPerOrderUnit: 25 });
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 25);
  // A case is not a box. 25 was boxes, and it does not become cases.
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs" });
  assert.equal(storeOrderUnit(i, "Rio Bravo"), "cs");
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 0, "must be re-stated for the case");
  assert.equal(convertsForStore(i, "Rio Bravo"), false);
});

test("re-picking the same package keeps its number", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs", countPerOrderUnit: 30 });
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "CS" });
  assert.equal(storeCountPerOrderUnit(i, "Rio Bravo"), 30);
});

test("taking over the item's own package takes its number too", () => {
  // Nothing has changed about the package — the store is only saying so
  // explicitly — so there is nothing to ask for.
  let i = greenPeppers();
  i = setStoreUnits(i, "Scott's", { orderUnit: "bg" });
  assert.equal(hasStoreOrderUnit(i, "Scott's"), true);
  assert.equal(storeCountPerOrderUnit(i, "Scott's"), 6, "the item's 6 per bag");
  assert.equal(convertsForStore(i, "Scott's"), true);
  assert.equal(orderUnitLabel(i, "Scott's"), "bg");
});

test("the item's number is not borrowed for a store counting differently", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Scott's", { unit: "lbs" });
  i = setStoreUnits(i, "Scott's", { orderUnit: "bg" });
  // 6 was six EACH to a bag. Scott's counts pounds, so it has to be re-stated.
  assert.equal(storeCountPerOrderUnit(i, "Scott's"), 0);
});

// The bug Diego hit: pick cs, click out, and the field read "ea" because it
// was showing what was in effect rather than what had been chosen. The
// underlying value was right all along — this pins that down.
test("a package with no size yet is still the store's chosen package", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs" });
  assert.equal(storeOrderUnit(i, "Rio Bravo"), "cs", "the choice is stored");
  assert.equal(hasStoreOrderUnit(i, "Rio Bravo"), true);
  // The package shows on the tag right away...
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "cs");
  // ...but until it has a size, nothing can be converted into it.
  assert.equal(convertsForStore(i, "Rio Bravo"), false);
  assert.equal(needToOrderUnit(i, "Rio Bravo"), "ea");
  i = setStoreUnits(i, "Rio Bravo", { countPerOrderUnit: 30 });
  assert.equal(convertsForStore(i, "Rio Bravo"), true);
  assert.equal(needToOrderUnit(i, "Rio Bravo"), "cs");
});

test("a store owning both facts reads neither from the item", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravito", { unit: "lbs", orderUnit: "bx", countPerOrderUnit: 25 });
  assert.equal(unitSummary(i, "Rio Bravito"), "Counts lbs · orders bx (25 lbs)");
  assert.equal(unitSummary(i, "Scott's"), "Counts ea · orders bg (6 ea)");
});

// ── A package with no size is still a package ───────────────────────────
//
// Rio Bravo buys green bell peppers by the case. A case is sold by weight
// and has no reliable count, so there may never be a "how many ea per cs"
// answer -- and Quick Order does not need one, because the quantity there is
// typed by hand. It needs the word.
test("Quick Order shows the package even before anyone sizes it", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs" });
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "cs");
  assert.equal(orderUnitLabel(i, "Rio Bravito"), "bg", "and the others are untouched");
});

// The one mistake in here that reaches a supplier: a number counted in each,
// printed as cases. These two must never be the same function.
test("a computed shortage is never labelled as a package it was not converted to", () => {
  let i = greenPeppers();
  i = setStoreUnits(i, "Rio Bravo", { orderUnit: "cs" });
  const short = needToOrder(60, 30, 5, i, "Rio Bravo");
  assert.equal(short, 55, "55 peppers, not 55 cases");
  assert.equal(needToOrderUnit(i, "Rio Bravo"), "ea");
  assert.notEqual(needToOrderUnit(i, "Rio Bravo"), orderUnitLabel(i, "Rio Bravo"));
  // Once the size is known the two agree again.
  i = setStoreUnits(i, "Rio Bravo", { countPerOrderUnit: 30 });
  assert.equal(needToOrder(60, 30, 5, i, "Rio Bravo"), 2);
  assert.equal(needToOrderUnit(i, "Rio Bravo"), "cs");
  assert.equal(orderUnitLabel(i, "Rio Bravo"), "cs");
});

test("an item that names a package without sizing it still shows the package", () => {
  // Bacon: counted in flats, bought by the case, no count ever recorded.
  const bacon = { unit: "flat", orderUnit: "cs", storeInfo: { "Rio Bravo": { par: 4, reorder: 2 } } };
  assert.equal(orderUnitLabel(bacon, "Rio Bravo"), "cs");
  assert.equal(needToOrderUnit(bacon, "Rio Bravo"), "flat");
});
