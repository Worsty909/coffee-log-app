import { it, expect } from "vitest";
import { dial, markTaste } from "./dial";

const cup = { beanId: "a", methodId: "e", profileId: "p", brewerLabel: "Flair", grinderLabel: "J",
  rating: 3, notes: "", yieldGrams: 36, actualTotalSeconds: 12, targetTotalSeconds: 32,
  grindRotations: 1, grindNumber: 2, grindClicks: 0 };
it("odliší vybavení, profil i zrnka", () => {
  const other = { ...cup, rating: 5 };
  expect(dial([cup, { ...other, grinderLabel: "K" }, { ...other, beanId: "b" },
    { ...other, profileId: "t" }]).best).toBe(cup);
});
it("zachová poznámku a dá chuti přednost před časem", () => {
  const notes = markTaste("oříšky", "Příliš kyselé");
  expect(dial([{ ...cup, notes }]).text).toContain("38,9");
  expect(markTaste(notes, "Příliš kyselé")).toBe("oříšky");
  expect(dial([{ ...cup, notes: markTaste(notes, "Příliš hořké") }]).text).toContain("33,1");
  expect(dial([{ ...cup, rating: 5 }]).text).toContain("zopakuj");
});
