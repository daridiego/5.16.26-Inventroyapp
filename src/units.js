// "We both keep bell peppers, but we don't count them the same way."
//
// Rio Bravo buys bell peppers by the case and counts cases. Rio Bravito goes
// through a handful, collects them from Rio Bravo, and counts pounds. One
// `unit` on the item cannot say both: set it to "case" and Bravito's sheet
// asks for a number of cases it will never buy; set it to "lbs" and Bravo
// counts a walk-in full of cases one pound at a time.
//
// So the counting unit is a per-store fact, exactly like par, reorder, shelf
// location and pickUpFrom already are. It lives in `storeInfo[store]`, beside
// them.
//
// ── What this does NOT change ───────────────────────────────────────────
//
// Nothing about cost. The peppers cost whatever Restaurant Depot charged
// Rio Bravo for the case. Bravito counting them in pounds does not create a
// second price, and this module never touches one. (Splitting a case cost
// between restaurants is a separate question and deliberately not answered
// here.)
//
// Nothing about ordering across restaurants either. Bravito's count produces
// Bravito's own number in Bravito's own unit, and `pickUpFrom` turns that
// into "Pick up — Rio Bravo: 5 lbs" on its sheet. It is not added to what
// Rio Bravo orders; Bravo orders to Bravo's par. Those two stay separate on
// purpose.
//
// ── The triple travels together ─────────────────────────────────────────
//
// Three fields describe how a store handles an item:
//
//   unit               what one counts        "lbs"
//   orderUnit          what one buys          "case"   ("" = same as unit)
//   countPerOrderUnit  how many fit in it     25
//
// They are meaningless apart. "25 per order unit" is only true while the
// counting unit is pounds; read it next to a counting unit of "each" and the
// order guide quietly asks for a 25th of what is needed.
//
// So the rule is: **a store that sets its own counting unit owns all three.**
// If `storeInfo[store]` carries a `unit` key, the order unit and the
// conversion are read from `storeInfo[store]` too -- absent meaning "no
// conversion, order in the same unit I count in". A store with no `unit` key
// inherits all three from the item, together. The halves are never mixed.
//
// ── Why there is no migration ───────────────────────────────────────────
//
// `pickUpFrom` had to be migrated, because the old single value was
// ambiguous: nobody could say which restaurant it had been describing.
// A unit is not ambiguous. `item.unit` is what every restaurant counts in
// today, and it stays the right answer for every restaurant until somebody
// decides otherwise. An absent key means "same as the item", which is both
// true and what the order guides already print.
//
// That matters: this change prints exactly the same sheets on the day it
// ships. Nothing moves until a per-store unit is set by hand.

const clean = (v) => String(v ?? "").trim();
const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

// Does this store keep its own units, or does it follow the item?
export function hasStoreUnits(item, store) {
  return has(item?.storeInfo?.[store], "unit");
}

// Where this store's units come from, which the UI draws differently:
//   set       -- somebody chose them for this store
//   inherited -- the item's units, which is the normal, correct case
export function unitSource(item, store) {
  return hasStoreUnits(item, store) ? "set" : "inherited";
}

// What this store counts in.
export function storeUnit(item, store) {
  if (hasStoreUnits(item, store)) return clean(item.storeInfo[store].unit);
  return clean(item?.unit);
}

// What this store buys in. "" means it buys in whatever it counts in.
// Read from the same place as the counting unit, never across the two.
export function storeOrderUnit(item, store) {
  const src = hasStoreUnits(item, store) ? item.storeInfo[store] : item;
  return clean(src?.orderUnit);
}

// How many counting units make one order unit. 0 means no conversion.
export function storeCountPerOrderUnit(item, store) {
  const src = hasStoreUnits(item, store) ? item.storeInfo[store] : item;
  const n = parseFloat(src?.countPerOrderUnit);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// True when this store buys in something other than what it counts in, and
// the conversion is usable. Both halves are required: an order unit with no
// number behind it cannot be converted to, and a number with no unit named
// has nothing to label.
export function convertsForStore(item, store) {
  return !!(storeOrderUnit(item, store) && storeCountPerOrderUnit(item, store));
}

// The label on a counted number.
export function countUnitLabel(item, store) {
  return storeUnit(item, store);
}

// The label on an ordered number.
export function orderUnitLabel(item, store) {
  return convertsForStore(item, store) ? storeOrderUnit(item, store) : storeUnit(item, store);
}

// How many to order for one store, in that store's order unit.
//
// The shortage is measured in counting units, because par and the count are
// both counting units. It is then converted, rounding up: you cannot buy
// four fifths of a case.
export function needToOrder(par, reorder, count, item, store) {
  const n = parseFloat(count);
  if (Number.isNaN(n) || count === "" || count === undefined || count === null) return 0;
  const shortage = Math.max(0, (parseFloat(par) || 0) - n);
  if (!shortage) return 0;
  const per = storeCountPerOrderUnit(item, store);
  if (per && storeOrderUnit(item, store)) return Math.ceil(shortage / per);
  return shortage;
}

// One line of plain English for the card: "Counts lbs · orders case (25 lbs)".
// Returns "" when there is nothing worth saying, so the caller can skip it.
export function unitSummary(item, store) {
  const c = countUnitLabel(item, store);
  if (!c) return "";
  if (!convertsForStore(item, store)) return `Counts ${c}`;
  return `Counts ${c} · orders ${storeOrderUnit(item, store)} (${storeCountPerOrderUnit(item, store)} ${c})`;
}

// Setting a store's units writes all three keys at once, so a store can never
// end up holding half a triple. Pass unit "" to hand the store back to the
// item's units: the keys are removed rather than blanked, because an absent
// key is what "follows the item" means everywhere else in here.
export function setStoreUnits(item, store, { unit, orderUnit, countPerOrderUnit } = {}) {
  const info = { ...(item?.storeInfo?.[store] || {}) };
  if (!clean(unit)) {
    delete info.unit;
    delete info.orderUnit;
    delete info.countPerOrderUnit;
  } else {
    info.unit = clean(unit);
    const ou = clean(orderUnit);
    const per = parseFloat(countPerOrderUnit);
    // An order unit the same as the counting unit is not a conversion.
    if (ou && ou.toLowerCase() !== clean(unit).toLowerCase() && Number.isFinite(per) && per > 0) {
      info.orderUnit = ou;
      info.countPerOrderUnit = per;
    } else {
      delete info.orderUnit;
      delete info.countPerOrderUnit;
    }
  }
  return { ...item, storeInfo: { ...(item?.storeInfo || {}), [store]: info } };
}

// Options for the unit picker: the configured list, plus anything already
// saved on an item or in any store's info, so a value can never be dropped
// just by not being on the list.
export function unitOptions(items, defaults = []) {
  const extra = [];
  (items || []).forEach((i) => {
    extra.push(clean(i?.unit));
    extra.push(clean(i?.orderUnit));
    Object.values(i?.storeInfo || {}).forEach((info) => {
      extra.push(clean(info?.unit));
      extra.push(clean(info?.orderUnit));
    });
  });
  const known = new Set(defaults.map(clean).filter(Boolean));
  const unknown = Array.from(new Set(extra.filter((v) => v && !known.has(v)))).sort();
  return [...defaults, ...unknown];
}
