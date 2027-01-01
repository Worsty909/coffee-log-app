type Bag = { adjustment?: number; grams: number; priceHaler: number | null; recipes: { doseGrams: number }[] };

export function adjustmentFor(bag: Bag, remaining: number) {
  if (!Number.isFinite(remaining) || remaining < 0 || remaining > bag.grams) {
    throw new RangeError("Zůstatek musí být mezi nulou a hmotností balení.");
  }
  return bag.grams - remaining - bag.recipes.reduce((sum, r) => sum + r.doseGrams, 0);
}

export function stock(bag: Bag) {
  const used = Math.max(0, bag.recipes.reduce((sum, r) => sum + r.doseGrams, 0) + (bag.adjustment ?? 0));
  return {
    remaining: Math.round((bag.grams - used) * 100) / 100,
    cost: bag.priceHaler == null ? null : Math.round(bag.priceHaler * used / bag.grams) / 100,
  };
}

export function classicProfile(profile: { isCustom: boolean; sortOrder: number } | null) {
  // Vestavěný profil má v seedu pevné pořadí nezávislé na názvu.
  return profile?.isCustom === false && profile.sortOrder === 0;
}
