import type { RoastLevel } from "@/generated/prisma/enums";

// Výchozí pokusy pro klasické espresso. Dávku určuje košík.
const plans = {
  LIGHT: [2.5, 96, "vysoký"],
  MEDIUM_LIGHT: [2.25, 95, "vysoký"],
  MEDIUM: [2, 93, "střední"],
  MEDIUM_DARK: [1.9, 92, "nízký"],
  DARK: [32 / 18, 90, "nízký"],
} as const satisfies Record<RoastLevel, readonly [number, number, string]>;

export function roastPlan(level?: RoastLevel | null) {
  if (!level) return null;
  const [ratio, temperature, preheat] = plans[level];
  return { ratio, temperature, preheat };
}
