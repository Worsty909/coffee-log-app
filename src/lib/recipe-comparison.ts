import { formatRatio } from "./brew-math";
import { formatSeconds } from "./format";
import { formatGrind } from "./grind";
import { recipeGrind, type RecipeForAdvice } from "./recommendation";

export type HistoryRecipe = RecipeForAdvice & {
  bag?: { grams: number; priceHaler: number | null } | null;
  id: string;
  beanId: string;
  ratio: number;
  doseGrams: number;
  yieldGrams: number;
  grindNote: string | null;
  grinderLabel: string | null;
  waterTempC: number | null;
  bloomSeconds: number | null;
  notes: string | null;
  brewedAt: Date;
  method: { name: string };
  profile: { name: string } | null;
};

// Vstup je od nejnovějšího. Při shodě tedy zůstává novější pokus.
export function bestRated<T extends { rating: number | null }>(recipes: T[]) {
  let best: T | null = null;
  for (const recipe of recipes) {
    if (recipe.rating !== null && recipe.rating > (best?.rating ?? 0)) best = recipe;
  }
  return best;
}

function time(seconds: number | null) {
  return seconds === null ? null : formatSeconds(seconds);
}

// Formátování zůstává na serveru, aby data i desetinné čárky vypadaly na
// všech zařízeních stejně. Do výběru posíláme jen údaje pro srovnání.
export function comparisonItem(recipe: HistoryRecipe, number: number) {
  const grind = recipeGrind(recipe);
  const date = recipe.brewedAt.toLocaleString("cs-CZ", {
    timeZone: "Europe/Prague", dateStyle: "short", timeStyle: "short",
  });
  const name = recipe.profile?.name ?? recipe.method.name;
  const rating = recipe.rating === null ? null : `${recipe.rating}/5`;
  return {
    id: recipe.id,
    label: `#${number} · ${date} · ${name}${rating ? ` · ${rating}` : ""}`,
    href: `/brew/new?beanId=${recipe.beanId}&recipeId=${recipe.id}`,
    values: {
      Hodnocení: rating,
      Metoda: recipe.method.name,
      Recept: recipe.profile?.name ?? "Ručně",
      Dávka: `${recipe.doseGrams.toLocaleString("cs-CZ")} g`,
      "Výdej / voda": `${recipe.yieldGrams.toLocaleString("cs-CZ")} g`,
      Poměr: formatRatio(recipe.ratio),
      Mlýnek: recipe.grinderLabel,
      Mletí: grind ? formatGrind(grind) : recipe.grindNote,
      Teplota: recipe.waterTempC === null ? null : `${recipe.waterTempC.toLocaleString("cs-CZ")} °C`,
      "Bloom / 1. fáze": time(recipe.bloomSeconds),
      Cíl: time(recipe.targetTotalSeconds),
      "Skutečný čas": time(recipe.actualTotalSeconds),
      Poznámky: recipe.notes,
    },
  };
}

export type ComparisonItem = ReturnType<typeof comparisonItem>;

export function comparisonRows(a: ComparisonItem, b: ComparisonItem) {
  const labels = Object.keys(a.values) as (keyof ComparisonItem["values"])[];
  return labels
    .filter((label) => a.values[label] !== null || b.values[label] !== null)
    .map((label) => ({
      label,
      left: a.values[label],
      right: b.values[label],
      different: a.values[label] !== b.values[label],
    }));
}
