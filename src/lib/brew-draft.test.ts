import { it, expect } from "vitest";
import { readDraft } from "./brew-draft";

it("obnoví jen platnou přípravu na stejné stránce po dobu dvou hodin", () => {
  const raw = JSON.stringify({ path: "/brew/new", saved: 1, beanId: "b", methodId: "e",
    profileId: null, bagId: "", notes: "test", rating: "4", derived: "yield",
    values: { dose: "18", ratio: "2", yield: "36" }, grind: { rotations: 1, number: 2, clicks: 3 },
    actualTime: "", waterTemp: "93", manualTargetTime: "30", manualBloomTime: "5" });
  expect(readDraft(raw, "/brew/new", 100)?.notes).toBe("test");
  expect(readDraft(raw, "/brew/new", 7200001)).toBeNull();
  expect(readDraft(raw, "/brew/new?beanId=c", 100)).toBeNull();
  expect(readDraft("{", "/brew/new", 100)).toBeNull();
});
