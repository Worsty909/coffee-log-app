import { expect, it } from "vitest";
import { roastPlan } from "./roast-plan";

it("bez údaje o pražení zachová profil", () => {
  expect(roastPlan(null)).toBeNull();
});

it("počítá výdej podle dávky a pražení", () => {
  expect(roastPlan("LIGHT")!.ratio * 18).toBe(45);
  expect(roastPlan("MEDIUM")!.ratio * 17).toBe(34);
  expect(roastPlan("DARK")!.ratio * 18).toBe(32);
  expect(roastPlan("MEDIUM_LIGHT")!.temperature).toBe(95);
  expect(roastPlan("MEDIUM_DARK")!.temperature).toBe(92);
});
