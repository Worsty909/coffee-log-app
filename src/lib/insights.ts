const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" });
export const dayKey = (date: Date) => calendar.format(date);

type Cup = { doseGrams: number; rating: number | null; bag: { priceHaler: number | null; grams: number } | null };
export function totals(cups: Cup[]) {
  let grams = 0, haler = 0, priced = 0, rated = 0, points = 0;
  for (const cup of cups) {
    grams += cup.doseGrams;
    if (cup.rating != null) { points += cup.rating; rated++; }
    if (cup.bag?.priceHaler != null) {
      haler += cup.bag.priceHaler * cup.doseGrams / cup.bag.grams;
      priced++;
    }
  }
  return { grams: Math.round(grams * 10) / 10, cost: priced ? Math.round(haler) / 100 : null,
    rated, priced, average: rated ? points / rated : null, count: cups.length };
}

export function groups<T extends Cup>(cups: T[], key: (cup: T) => string) {
  const map = new Map<string, T[]>();
  for (const cup of cups) {
    const name = key(cup);
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(cup);
  }
  return Array.from(map, ([name, rows]) => ({ name, ...totals(rows) }));
}
