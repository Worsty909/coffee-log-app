import { describe, expect, it, vi } from "vitest";
import { backup, pending } from "./schema";
import { flush } from "./queue";

const date = "2026-01-01T00:00:00.000Z";
const row = {
  id: "offline-12345678-0000-4000-8000-012345678901", beanId: "a", methodId: "m",
  profileId: null, bagId: "bag", doseGrams: 18, yieldGrams: 36, brewedAt: date,
  notes: null, rating: 5, actualTotalSeconds: 30, grindNote: null,
};
const sample = {
  version: 1, settings: null, profiles: [], phases: [],
  beans: [{ id: "a", coffeeName: "A", roaster: "B", originCountry: "CZ", region: null,
    process: "OTHER", roastLevel: null, roastDate: null, sweetness: null, acidity: null,
    body: null, aftertaste: null, notes: null, photoUrl: null, createdAt: date, updatedAt: date }],
  methods: [{ id: "m", createdAt: date, name: "Espresso", kind: "ESPRESSO",
    defaultRatio: 2, defaultDoseGrams: 18, isCustom: false, sortOrder: 0 }],
  bags: [{ id: "bag", beanId: "a", grams: 250, priceHaler: 12345,
    openedAt: date, frozen: false, archived: true }],
  recipes: [{ ...row, createdAt: date, ratio: 2, grindRotations: null, grindNumber: null,
    grindClicks: null, waterTempC: null, bloomSeconds: null, targetTotalSeconds: null,
    grinderLabel: null, brewerLabel: null }],
};

describe("JSON", () => {
  it("zachová balení, cenu a historickou vazbu", () => {
    expect(JSON.parse(JSON.stringify(backup.parse(sample)))).toEqual(sample);
  });
  it("odmítne cizí pole, duplicity, nebezpečné cesty a neplatné vazby", () => {
    for (const change of [{ loginThrottle: {} }, { bags: [] }, { version: 2 },
      { beans: [...sample.beans,...sample.beans] },
      { beans: [{ ...sample.beans[0], photoUrl: "//example.org" }] },
      { recipes: [{ ...sample.recipes[0], profileId: "missing" }] }]) {
      expect(backup.safeParse({ ...sample, ...change }).success).toBe(false);
    }
  });
});

it("povolí jen offline ID a platné hodnoty", () => {
  expect(pending.safeParse(row).success).toBe(true);
  for (const change of [{ id: "a" }, { doseGrams: 0 }, { rating: 6 }, { ratio: 4 }]) {
    expect(pending.safeParse({ ...row, ...change }).success).toBe(false);
  }
});

it("po výpadku, odhlášení a nesprávném potvrzení zopakuje stejný zápis", async () => {
  const key = "coffee:queue:" + row.id;
  const body = JSON.stringify(row);
  const storage = {
    [key]: body, getItem: () => body, removeItem: vi.fn(),
  } as unknown as Storage;
  const send = vi.fn().mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ id: "other" }))
    .mockResolvedValueOnce(Response.json({ id: row.id }));
  await expect(flush(storage, send)).rejects.toThrow("offline");
  expect(await flush(storage, send)).toBe(0);
  expect(await flush(storage, send)).toBe(0);
  expect(storage.removeItem).not.toHaveBeenCalled();
  expect(await flush(storage, send)).toBe(1);
  expect(storage.removeItem).toHaveBeenCalledWith(key);
  expect(send.mock.calls.every(([, options]) => options.body === body)).toBe(true);
});
