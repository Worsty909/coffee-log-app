import { expect, it } from "vitest";
import { dayKey, totals, groups } from "./insights";

it("počítá přelom měsíce v místním čase i v létě", () => {
  expect(dayKey(new Date("2026-06-30T22:15Z"))).toBe("2026-07-01");
  expect(dayKey(new Date("2026-12-31T23:15Z"))).toBe("2027-01-01");
});
it("nepovažuje chybějící ceny a hodnocení za nuly", () => {
  const cups = [{ doseGrams: 18, rating: 4, bag: { grams: 250, priceHaler: 30000 } },
    { doseGrams: 17.5, rating: null, bag: null }];
  expect(totals(cups)).toMatchObject({ grams: 35.5, cost: 21.6, priced: 1, average: 4 });
  expect(groups(cups, () => "A")[0].count).toBe(2);
  expect(totals([]).cost).toBeNull();
});
