import { describe, expect, it } from "vitest";
import { brewPrefill, initialPlan } from "./brew-prefill";
import { bestRated, comparisonItem, comparisonRows } from "./recipe-comparison";

const recipe = {
  id: "pokus",
  beanId: "zrno",
  methodId: "v60",
  method: { name: "V60" },
  profileId: null,
  bagId: null,
  profile: null,
  doseGrams: 15,
  yieldGrams: 240,
  ratio: 16,
  waterTempC: 92.5,
  grinderLabel: "J-Ultra",
  brewerLabel: null,
  grindRotations: 1,
  grindNumber: 2,
  grindClicks: 0,
  grindNote: null,
  bloomSeconds: 0,
  targetTotalSeconds: 185,
  actualTotalSeconds: 196,
  notes: "Čokoláda",
  rating: 4,
  brewedAt: new Date("2026-07-01T22:15:00Z"),
  createdAt: new Date("2026-07-01T22:15:00Z"),
};
const profiles = [{ id: "první" }, { id: "druhý" }];

describe("Předvyplnění přípravy", () => {
  it("zopakuje ruční plán včetně nulového bloomu bez výsledku starého pokusu", () => {
    const prefill = brewPrefill(recipe, "repeat");
    expect(initialPlan(prefill, profiles)).toEqual({ profileId: null, target: "3:05", bloom: "0" });
    expect(prefill).toMatchObject({
      grind: { rotations: 1, number: 2, clicks: 0 },
      rating: null, actualTotalSeconds: null, notes: null,
    });
  });

  it("při úpravě zachová i výsledek a prázdná pole", () => {
    const prefill = brewPrefill({ ...recipe, targetTotalSeconds: null, bloomSeconds: null }, "edit");
    expect(initialPlan(prefill, profiles)).toEqual({ profileId: null, target: "", bloom: "" });
    expect(prefill).toMatchObject({ rating: 4, actualTotalSeconds: 196, notes: "Čokoláda" });
  });

  it("vybere první profil jen pro nový pokus bez předlohy", () => {
    expect(initialPlan(null, profiles).profileId).toBe("první");
    expect(initialPlan(null, [])).toEqual({ profileId: null, target: "2:30", bloom: "30" });
    const prefill = brewPrefill({ ...recipe, profileId: "druhý" }, "repeat");
    expect(initialPlan(prefill, profiles).profileId).toBe("druhý");
    expect(initialPlan(prefill, [profiles[0]])).toEqual({ profileId: null, target: "3:05", bloom: "0" });
  });
});

describe("Porovnání příprav", () => {
  it("vynechá nehodnocené a při shodě vybere novější pokus", () => {
    const best = { rating: 5 };
    expect(bestRated([{ rating: null }, recipe, best, { rating: 5 }])).toBe(best);
    expect(bestRated([{ rating: null }])).toBeNull();
    expect(bestRated([])).toBeNull();
  });

  it("rozliší pokusy i ve stejné minutě a odkáže na konkrétní recept", () => {
    const item = comparisonItem(recipe, 3);
    expect(item.label).toContain("#3");
    expect(item.label).toContain("0:15");
    expect(item.href).toBe("/brew/new?beanId=zrno&recipeId=pokus");
    expect(item.values.Mletí).toBe("1.2.0");
    expect(item.values.Teplota).toBe("92,5 °C");
  });

  it("odliší nulu od chybějící hodnoty a vynechá řádek prázdný na obou stranách", () => {
    const left = comparisonItem({ ...recipe, notes: null }, 2);
    const right = comparisonItem({ ...recipe, bloomSeconds: null, notes: null }, 1);
    const rows = comparisonRows(left, right);
    expect(rows.some((row) => row.label === "Poznámky")).toBe(false);
    expect(rows.filter((row) => row.different)).toEqual([
      { label: "Bloom / 1. fáze", left: "0:00", right: null, different: true },
    ]);
  });
});
