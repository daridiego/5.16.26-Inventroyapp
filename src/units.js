// "We both keep bell peppers, but we don't buy them the same way."
//
// Rio Bravo buys bell peppers by the case. Rio Bravito goes through a
// handful and collects them from Rio Bravo a bag at a time. Both count the
// same thing -- peppers, each -- but the order each one writes down is a
// different size: "1 cs" at Bravo, "1 bg" at Bravito. One `orderUnit` on the
// item cannot say both, and whichever one it says, the other restaurant's
// order guide asks for a quantity nobody buys.
//
// Sometimes the counting unit differs too: Bravo counts cases in the walk-in
// while Bravito counts loose pounds. So both facts are per-store, and they
// live in `storeInfo[store]` beside par, reorder, shelf location and
// pickUpFrom, which are per-store for the same reason.
//
// ── What this does NOT change ───────────────────────────────────────────
//
// Nothing about cost. The peppers cost whatever Restaurant Depot charged
// Rio Bravo for the case. Bravito ordering them by the bag does not create a
// second price, and this module never touches one. (Splitting a case cost
// between restaurants is a separate question and deliberately not answered
// here.)
//
// Nothing about ordering across restaurants either. Bravito's count produces
// Bravito's own number in Bravito's own unit, and `pickUpFrom` turns that
// into "Pick up — Rio Bravo: 5 bg" on its sheet. It is not added to what Rio
// Bravo orders; Bravo orders to Bravo's par. Those two stay separate on
// purpose.
//
// ── Two facts, set separately, guarded together ─────────────────────────
//
// Three fields describe how a store handles an item:
//
//   unit               what one counts        "ea"
//   orderUnit          what one buys          "bg"   ("" = same as unit)
//   countPerOrderUnit  how many fit in it     6
//
// They are two facts, not three, and each can be set on its own:
//
//   the counting unit   `unit`
//   the conversion      `orderUnit` + `countPerOrderUnit`, always together
//
// The conversion is a pair because its halves are meaningless apart: an
// order unit with no number behind it cannot be converted to, and "6 per
// order unit" with nothing named has nothing to label. Setting one sets both.
//
// But the counting unit is a separate question, and the common case is a
// store that counts exactly what everyone else counts and simply buys it in
// a different package. Rio Bravo and Rio Bravito both count peppers each;
// only the package differs. Making a store override its counting unit just
// to name its order unit would mean typing "ea" twice to say nothing.
//
// ── The one thing that cannot be mixed ──────────────────────────────────
//
// `countPerOrderUnit` is denominated in the counting unit. "6 per bag" is
// only true while the counting unit is each; read it beside a counting unit
// of pounds and the order guide quietly asks for a sixth of what is needed.
//
// So a store inherits the item's conversion only while it counts in the
// item's unit. A store that counts in its own different unit and names no
// conversion of its own has none -- it orders in what it counts in. That is
// the safe answer, and it is visible on the sheet rather than silently wrong.
//
//   `unit` absent, `orderUnit` absent  -> item's unit, item's conversion
//   `unit` set, `orderUnit` absent     -> own unit; item's conversion only
//                                         if the units agree, else none
//   `orderUnit` present (any value)    -> own conversion, whatever the
//                                         counting unit is
//
// A present `orderUnit` equal to the counting unit is a real answer, not a
// blank one: "I order this in what I count in", which is how a store opts
// out of an item-level conversion it does not want.
//
// ── Why there is no migration ───────────────────────────────────────────
//
// `pickUpFrom` had to be migrated, because the old single value was
// ambiguous: nobody could say which restaurant it had been describing.
// A unit is not ambiguous. `item.unit` and `item.orderUnit` are what every
// restaurant uses today, and they stay the right answer for every restaurant
// until somebody decides otherwise. An absent key means "same as the item",
// which is both true and what the order guides already print.
//
// That matters: this change prints exactly the same sheets on the day it
// ships. Nothing moves until a per-store unit is set by hand.

const clean = (v) => String(v ?? "").trim();
const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();

// Does this store count in its own unit, or does it follow the item?
export function hasStoreUnits(item, store) {
  return has(item?.storeInfo?.[store], "unit");
}

// Does this store buy in its own package, or does it follow the item?
// Key presence is the answer, not the value: a store that orders in what it
// counts in says so with an `orderUnit` equal to its `unit`, and that is an
// answer, not a blank.
export function hasStoreOrderUnit(item, store) {
  return has(item?.storeInfo?.[store], "orderUnit");
}

// Where this store's units come from, which the UI draws differently:
//   set       -- somebody chose them for this store
//   inherited -- the item's units, which is the normal, correct case
export function unitSource(item, store) {
  return hasStoreUnits(item, store) ? "set" : "inherited";
}

export function orderUnitSource(item, store) {
  return hasStoreOrderUnit(item, store) ? "set" : "inherited";
}

// What this store counts in.
export function storeUnit(item, store) {
  if (hasStoreUnits(item, store)) return clean(item.storeInfo[store].unit);
  return clean(item?.unit);
}

// Where this store's conversion is read from, or null when it has none.
//
// The store's own when it named one. Otherwise the item's -- but only while
// this store still counts in the item's unit, because the item's number is
// denominated in the item's unit and converting with it anywhere else is the
// one genuinely wrong answer this module can give.
function conversionSource(item, store) {
  if (hasStoreOrderUnit(item, store)) return item.storeInfo[store];
  if (same(storeUnit(item, store), item?.unit)) return item;
  return null;
}

// What this store buys in. "" means it buys in whatever it counts in.
export function storeOrderUnit(item, store) {
  return clean(conversionSource(item, store)?.orderUnit);
}

// How many counting units make one order unit. 0 means no conversion.
export function storeCountPerOrderUnit(item, store) {
  const n = parseFloat(conversionSource(item, store)?.countPerOrderUnit);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// True when this store's order quantity has to be converted from its count.
// Both halves are required: an order unit with no number behind it cannot be
// converted to, and a number with no unit named has nothing to label.
//
// The two unit names are deliberately NOT compared here. Some items are
// stored with an order unit that repeats the counting unit and a real number
// beside it -- "cs, cs, 2" -- which reads as a double case somebody did not
// bother to name. Reading that as "no conversion" would quietly double eight
// live order quantities, so the number is taken at its word. A store that
// means "I order in what I count in" says so by naming its counting unit as
// its order unit, and setStoreUnits stores no number for it, so it lands here
// with nothing to convert by and comes out false on the number alone.
export function convertsForStore(item, store) {
  return !!(storeOrderUnit(item, store) && storeCountPerOrderUnit(item, store));
}

// The label on a counted number.
export function countUnitLabel(item, store) {
  return storeUnit(item, store);
}

// The package this store buys in, whether or not anybody has said how much
// fits in one. "Rio Bravo buys these by the case" is a true and useful fact
// on its own: a case of bell peppers is sold by weight and has no reliable
// count, and making the size compulsory would mean inventing a number just
// to get the right word on a screen.
//
// This is what Quick Order prints, because a quantity there is typed by
// hand -- tap 1 for one case -- and nothing is converted.
export function orderUnitLabel(item, store) {
  return storeOrderUnit(item, store) || storeUnit(item, store);
}

// The unit a COMPUTED quantity is actually in, which is a different question.
//
// needToOrder subtracts a count from a par, both in counting units, and can
// only turn that into packages when it knows how many fit in one. Without
// the size it returns counting units, so it must be labelled in counting
// units: printing "55 cs" over a number that means 55 peppers is the one
// mistake here that reaches a supplier. Anywhere a number from needToOrder
// is shown, this is its label -- never orderUnitLabel.
export function needToOrderUnit(item, store) {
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
  if (convertsForStore(item, store)) {
    return Math.ceil(shortage / storeCountPerOrderUnit(item, store));
  }
  return shortage;
}

// One line of plain English for the card: "Counts ea · orders bg (6 ea)".
// Returns "" when there is nothing worth saying, so the caller can skip it.
export function unitSummary(item, store) {
  const c = countUnitLabel(item, store);
  if (!c) return "";
  if (!convertsForStore(item, store)) return `Counts ${c}`;
  return `Counts ${c} · orders ${storeOrderUnit(item, store)} (${storeCountPerOrderUnit(item, store)} ${c})`;
}

// Apply a change to one store's units. Only the keys present in `patch` are
// touched, because the UI edits one field at a time and the others must
// survive untouched.
//
//   unit: ""              hand the counting unit back to the item
//   unit: "lbs"           this store counts in pounds
//   orderUnit: ""         hand the conversion back to the item
//   orderUnit: "bg"       this store buys bags, whatever the item buys
//   countPerOrderUnit: 6  six of what this store counts fit in one
//
// Keys are removed rather than blanked, because an absent key is what
// "follows the item" means everywhere else in here. The conversion pair is
// written and erased together, so a store can never hold half of one.
export function setStoreUnits(item, store, patch = {}) {
  const info = { ...(item?.storeInfo?.[store] || {}) };
  const unitBefore = storeUnit(item, store);
  const orderUnitBefore = clean(info.orderUnit);

  if (has(patch, "unit")) {
    const u = clean(patch.unit);
    if (u) info.unit = u;
    else delete info.unit;

    // Changing what this store counts in re-denominates its conversion.
    // "6 per bag" was six of the old unit; beside the new one it is a number
    // measuring something nobody said. The package is still the package, so
    // the order unit stays and only the number goes -- the field comes back
    // empty and asks again, and until it is answered the store orders in what
    // it counts in. Visibly unanswered beats quietly wrong.
    const unitAfter = clean(has(info, "unit") ? info.unit : item?.unit);
    if (!same(unitBefore, unitAfter)) delete info.countPerOrderUnit;
  }

  // The counting unit this store ends up with, which the conversion below is
  // measured against. Read from the patched copy, not the original item.
  const countUnit = clean(has(info, "unit") ? info.unit : item?.unit);

  if (has(patch, "orderUnit")) {
    const ou = clean(patch.orderUnit);
    if (!ou) {
      // Back to the item's answer.
      delete info.orderUnit;
      delete info.countPerOrderUnit;
    } else {
      info.orderUnit = ou;
      if (same(ou, countUnit)) {
        // "I order in what I count in." A real answer, and it blocks the
        // item's conversion -- but there is nothing to convert, so the
        // number goes.
        delete info.countPerOrderUnit;
      } else if (!has(patch, "countPerOrderUnit") && !same(ou, orderUnitBefore)) {
        // A different package holds a different number of things, so the old
        // one does not carry over to it: a box of 25 is not a case of 30.
        // The field comes back empty and asks again.
        //
        // One exception, because it is not a different package: picking
        // exactly what the item already buys, while counting in the item's
        // unit. Then the item's own number is the right answer and there is
        // nothing to ask.
        const itemPer = parseFloat(item?.countPerOrderUnit);
        if (same(ou, item?.orderUnit) && same(countUnit, item?.unit)
            && Number.isFinite(itemPer) && itemPer > 0) {
          info.countPerOrderUnit = itemPer;
        } else {
          delete info.countPerOrderUnit;
        }
      }
    }
  }

  if (has(patch, "countPerOrderUnit")) {
    const per = parseFloat(patch.countPerOrderUnit);
    const ou = clean(info.orderUnit);
    // A number is only storable beside an order unit this store owns that
    // differs from what it counts in. Anywhere else it would be a number
    // measuring nothing.
    if (ou && !same(ou, countUnit) && Number.isFinite(per) && per > 0) {
      info.countPerOrderUnit = per;
    } else {
      delete info.countPerOrderUnit;
    }
  }

  // A store that counts in its own unit, names its own order unit, and needs
  // no number for it still holds a usable pair. Nothing left to tidy.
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
