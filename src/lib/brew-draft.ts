import { z } from "zod";

const digit = z.int().min(0).max(9);
const draft = z.object({
  path: z.string(), saved: z.number(), beanId: z.string(), methodId: z.string(),
  profileId: z.string().nullable(), bagId: z.string(), notes: z.string(), rating: z.string(),
  values: z.object({ dose: z.string(), yield: z.string(), ratio: z.string() }),
  derived: z.enum(["dose", "ratio", "yield"]),
  grind: z.object({ rotations: digit, number: digit, clicks: digit }),
  actualTime: z.string(), waterTemp: z.string(), manualTargetTime: z.string(), manualBloomTime: z.string(),
});
export type BrewDraft = z.infer<typeof draft>;
export const draftKey = "coffee:draft:v1";
export function readDraft(raw: string | null, path: string, now: number) {
  if (!raw) return null;
  try {
    const data = draft.parse(JSON.parse(raw));
    return data.path === path && now >= data.saved && now - data.saved < 2 * 3600000 ? data : null;
  } catch { return null; }
}
