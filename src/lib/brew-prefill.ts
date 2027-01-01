import type { Recipe } from "@/generated/prisma/client";
import { durationToInput } from "./format";
import { recipeGrind } from "./recommendation";

// Výsledek patří jen k původnímu šálku. Při opakování přeneseme pouze postup.
export function brewPrefill(recipe: Recipe, mode: "repeat" | "edit") {
  return {
    methodId: recipe.methodId,
    profileId: recipe.profileId,
    doseGrams: recipe.doseGrams,
    yieldGrams: recipe.yieldGrams,
    grind: recipeGrind(recipe),
    waterTempC: recipe.waterTempC,
    targetTotalSeconds: recipe.targetTotalSeconds,
    bloomSeconds: recipe.bloomSeconds,
    rating: mode === "edit" ? recipe.rating : null,
    notes: mode === "edit" ? recipe.notes : null,
    actualTotalSeconds: mode === "edit" ? recipe.actualTotalSeconds : null,
  };
}

export type BrewFormPrefill = ReturnType<typeof brewPrefill> | null;

export function initialPlan(prefill: BrewFormPrefill, profiles: { id: string }[]) {
  // U uloženého pokusu znamená null výslovnou volbu „Bez receptu“.
  const profileId = prefill
    ? profiles.find((profile) => profile.id === prefill.profileId)?.id ?? null
    : profiles[0]?.id ?? null;
  const manual = prefill && !profileId;
  return {
    profileId,
    target: manual ? durationToInput(prefill.targetTotalSeconds) : "2:30",
    bloom: manual ? durationToInput(prefill.bloomSeconds) : "30",
  };
}
