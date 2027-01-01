import { getAdvice, type RecipeForAdvice } from "./recommendation";
import { bestRated } from "./recipe-comparison";

export const flavors = ["Vyvážené", "Příliš kyselé", "Příliš hořké"] as const;
export function markTaste(notes: string, flavor: string) {
  const body = notes.replace(/^\[Chuť: (Vyvážené|Příliš kyselé|Příliš hořké)\]\n?/, "");
  return notes.startsWith(`[Chuť: ${flavor}]`) ? body : `[Chuť: ${flavor}]\n${body}`;
}

type Cup = RecipeForAdvice & { beanId: string; methodId: string; profileId: string | null;
  grinderLabel: string | null; brewerLabel: string | null; notes: string | null; yieldGrams: number };

// Historie od nejnovější přípravy. Nemícháme různé metody ani vybavení.
export function dial<T extends Cup>(cups: T[]) {
  const last = cups[0];
  if (!last) return { best: null, text: null };
  const similar = cups.filter(c => c.beanId === last.beanId && c.methodId === last.methodId &&
    c.profileId === last.profileId && c.grinderLabel === last.grinderLabel && c.brewerLabel === last.brewerLabel);
  const best = bestRated(similar);
  const notes = last.notes ?? "";
  const sour = notes.startsWith("[Chuť: Příliš kyselé]");
  const bitter = notes.startsWith("[Chuť: Příliš hořké]");
  if (notes.startsWith("[Chuť: Vyvážené]") || (!sour && !bitter && (last.rating ?? 0) >= 4))
    return { best, text: "Tenhle šálek se povedl. Příště zopakuj stejné nastavení." };
  if (sour || bitter) {
    const target = Math.round(last.yieldGrams * (sour ? 1.08 : 0.92) * 10) / 10;
    return { best, text: `${sour ? "Příliš kyselé" : "Příliš hořké"} · zkus ${sour ? "prodloužit" : "zkrátit"} výdej na ${target.toLocaleString("cs-CZ")} g. Dávku a mletí ponech.` };
  }
  return { best, text: getAdvice(similar)[0]?.text ?? null };
}
