import { z } from "zod";

export const limit = 8 * 1024 * 1024;
const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const date = z.iso.datetime().transform(s => new Date(s));
const text = z.string().max(100000).refine(s => !s.includes("\0"));
const name = text.refine(s => !!s.trim());
const positive = z.number().positive();
const digit = z.int().min(0).max(9);
const rating = z.int().min(1).max(5).nullable();
const seconds = z.int32().nonnegative().nullable();
const base = { id, createdAt: date };
const defaults = { defaultRatio: positive.nullable(), defaultDoseGrams: positive.nullable(),
  isCustom: z.boolean(), sortOrder: z.int32(), name };
const brew = {
  beanId: id, methodId: id, bagId: id.nullable(), profileId: id.nullable(),
  brewedAt: date, doseGrams: positive, yieldGrams: positive,
  actualTotalSeconds: seconds, rating, notes: text.nullable(), grindNote: text.nullable(),
};

export const pending = z.strictObject({
  ...brew, id: z.string().regex(/^offline-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/),
}).refine(r => Number.isFinite(r.yieldGrams / r.doseGrams) && r.yieldGrams / r.doseGrams > 0);

const data = z.strictObject({
  version: z.literal(1),
  beans: z.array(z.strictObject({
    ...base, buyAgain: z.boolean().optional(), roaster: name, coffeeName: name, originCountry: name, region: text.nullable(),
    process: z.enum(["WASHED","NATURAL","HONEY","ANAEROBIC","EXPERIMENTAL","OTHER"]),
    roastLevel: z.enum(["LIGHT","MEDIUM_LIGHT","MEDIUM","MEDIUM_DARK","DARK"]).nullable(),
    roastDate: date.nullable(), sweetness: rating, acidity: rating, body: rating, aftertaste: rating,
    notes: text.nullable(), updatedAt: date,
    photoUrl: z.string().regex(/^\/uploads\/beans\/[a-f0-9-]{36}\.(jpg|png|webp)$/).nullable(),
  })),
  bags: z.array(z.strictObject({
    id, beanId: id, grams: z.int().min(1).max(100000), priceHaler: z.int().min(0).max(100000000).nullable(),
    adjustment: z.number().optional(), openedAt: date, frozen: z.boolean(), archived: z.boolean(),
  })),
  methods: z.array(z.strictObject({
    ...base, ...defaults, kind: z.enum(["ESPRESSO","FILTER"]), defaultRatio: positive,
  })),
  profiles: z.array(z.strictObject({
    ...base, ...defaults, description: text.nullable(), methodId: id,
    grindOffsetClicks: z.int32().nullable(), waterTempC: z.number().nullable(),
  })),
  phases: z.array(z.strictObject({
    id, profileId: id, order: z.int32().nonnegative(), label: name, targetBarMin: z.number().nullable(),
    targetBarMax: z.number().nullable(), durationSeconds: z.int32().positive(), note: text.nullable(),
  })),
  recipes: z.array(z.strictObject({
    ...base, ...brew, ratio: positive, grindRotations: digit.nullable(), grindNumber: digit.nullable(),
    grindClicks: digit.nullable(), waterTempC: z.number().nullable(), bloomSeconds: seconds,
    targetTotalSeconds: seconds, grinderLabel: text.nullable(), brewerLabel: text.nullable(),
  })),
  settings: z.strictObject({
    id: z.literal("singleton"), grinderName: text, brewerName: text, basketName: text,
    screenName: text, defaultDoseGrams: positive, baseGrindRotations: digit,
    baseGrindNumber: digit, baseGrindClicks: digit, updatedAt: date,
  }).nullable(),
});

export const backup = data.refine(d => {
  for (const rows of [d.beans,d.bags,d.methods,d.profiles,d.phases,d.recipes]) {
    if (new Set(rows.map(r => r.id)).size !== rows.length) return false;
  }
  const beans = new Set(d.beans.map(b => b.id));
  const methods = new Set(d.methods.map(m => m.id));
  const profiles = new Map(d.profiles.map(p => [p.id,p.methodId]));
  const bags = new Map(d.bags.map(b => [b.id,b.beanId]));
  return d.bags.every(b => beans.has(b.beanId))
    && d.profiles.every(p => methods.has(p.methodId))
    && d.phases.every(p => profiles.has(p.profileId))
    && d.recipes.every(r => beans.has(r.beanId) && methods.has(r.methodId)
      && (!r.bagId || bags.get(r.bagId) === r.beanId)
      && (!r.profileId || profiles.get(r.profileId) === r.methodId));
});
