import { expect, it } from "vitest";
import { classicProfile, stock } from "./stock";

it("přepočítá zůstatek a náklady po opravě a smazání", () => {
  const bag = { grams: 250, priceHaler: 32000, recipes: [{ doseGrams: 18.2 }] };
  expect(stock(bag)).toEqual({ remaining: 231.8, cost: 23.3 });
  bag.recipes[0].doseGrams = 17;
  expect(stock(bag)).toEqual({ remaining: 233, cost: 21.76 });
  bag.recipes.pop();
  expect(stock(bag)).toEqual({ remaining: 250, cost: 0 });
});

it("rozliší chybějící cenu a přečerpání", () => {
  expect(stock({ grams: 15, priceHaler: null, recipes: [{ doseGrams: 18 }] }))
    .toEqual({ remaining: -3, cost: null });
});

it("rozpozná klasický profil i po přejmenování a vynechá vlastní", () => {
  const renamed = { name: "Ráno", isCustom: false, sortOrder: 0 };
  expect(classicProfile(renamed)).toBe(true);
  expect(classicProfile({ ...renamed, isCustom: true })).toBe(false);
  expect(classicProfile({ ...renamed, sortOrder: 1 })).toBe(false);
});
