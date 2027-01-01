"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { roastPlan } from "@/lib/roast-plan";
import { flavors, markTaste } from "@/lib/dial";
import { draftKey, readDraft, type BrewDraft } from "@/lib/brew-draft";
import { classicProfile, stock } from "@/lib/stock";
import type { RoastLevel } from "@/generated/prisma/enums";
import type { RecipeFormState } from "@/lib/actions/recipes";
import { RatingInput } from "@/components/beans/RatingInput";
import { NumberField } from "@/components/ui/NumberField";
import { applyBrewEdit, changeDerivedField, type BrewField, type BrewValues } from "@/lib/brew-math";
import { durationToInput, parseDuration } from "@/lib/format";
import { initialPlan, type BrewFormPrefill } from "@/lib/brew-prefill";
import { formatGrind, shiftGrind, type GrindSetting } from "@/lib/grind";
import Link from "next/link";
import { RatioCalculator } from "./RatioCalculator";
import { GrindInput } from "./GrindInput";
import { PhaseTimer, describePhase, type TimerPhase } from "./PhaseTimer";

export type BrewMethodOption = {
  id: string;
  name: string;
  kind: "ESPRESSO" | "FILTER";
  defaultRatio: number;
  defaultDoseGrams: number | null;
};

export type PressureProfileOption = {
  isCustom: boolean;
  sortOrder: number;
  id: string;
  name: string;
  description: string | null;
  methodId: string;
  defaultRatio: number | null;
  defaultDoseGrams: number | null;
  grindOffsetClicks: number | null;
  waterTempC: number | null;
  phases: TimerPhase[];
};

type BrewFormProps = {
  methods: BrewMethodOption[];
  profiles: PressureProfileOption[];
  beans: { id: string; roaster: string; coffeeName: string; roastLevel?: RoastLevel | null;
    bags?: { id: string; grams: number; openedAt: Date; priceHaler: number | null; recipes: { doseGrams: number }[] }[] }[];
  initialBeanId?: string;
  settings: {
    grinderName: string;
    brewerName: string;
    defaultDoseGrams: number;
    baseGrind: GrindSetting;
  };
  /**
   * Buď poslední použitý recept na tomhle zrnku (výchozí bod pro nový
   * pokus), nebo — při editaci — přímo upravovaný recept.
   */
  prefill: BrewFormPrefill;
  /** Server akce, které se pošle formulář — nový recept, nebo úprava existujícího. */
  action: (prevState: RecipeFormState, formData: FormData) => Promise<RecipeFormState>;
  submitLabel?: string;
};

/**
 * Bez vybraného receptu (žádný recept pro metodu neexistuje, nebo sis
 * zvolil "Bez receptu") appka fáze poskládá sama jen z bloomu a
 * cílového času, které zadáš ručně — bez tlaku, bez dalšího členění.
 */
function buildManualPhases(bloomText: string, totalText: string): TimerPhase[] {
  const total = parseDuration(totalText) ?? 0;
  const bloom = parseDuration(bloomText) ?? 0;

  if (bloom > 0 && bloom < total) {
    return [
      { label: "Bloom", targetBarMin: null, targetBarMax: null, durationSeconds: bloom, note: "Zalij dvojnásobek dávky a nech odplynit." },
      { label: "Extrakce", targetBarMin: null, targetBarMax: null, durationSeconds: total - bloom, note: null },
    ];
  }

  return [
    { label: "Extrakce", targetBarMin: null, targetBarMax: null, durationSeconds: total, note: null },
  ];
}

type Step = "setup" | "timer" | "review" | "quick";

export function BrewForm({
  methods,
  profiles,
  beans,
  initialBeanId,
  settings,
  prefill,
  action,
  submitLabel,
}: BrewFormProps) {
  const [state, formAction] = useActionState(action, { error: null });
  const [notes, setNotes] = useState(prefill?.notes ?? "");

  // Editace má vlastní popisek tlačítka a rovnou otevře celý zápis.
  const [step, setStep] = useState<Step>(submitLabel ? "quick" : "setup");
  const [running, setRunning] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // React po dokončení akce resetuje i neřízená pole. Úspěch přesměruje,
  // při chybě musí zůstat vybrané balení, hodnocení i poznámky.
  useEffect(() => {
    const form = formRef.current;
    const keepValues = (event: Event) => event.preventDefault();
    form?.addEventListener("reset", keepValues);
    return () => form?.removeEventListener("reset", keepValues);
  }, []);

  function goTo(next: Step) {
    if (next === "timer" && !formRef.current?.reportValidity()) return;
    setStep(next);
    requestAnimationFrame(() => {
      const heading = formRef.current?.querySelector<HTMLElement>("[data-step]");
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "start" });
    });
  }

  const initialMethod =
    methods.find((m) => m.id === prefill?.methodId) ??
    methods.find((m) => m.kind === "ESPRESSO") ??
    methods[0];

  const [methodId, setMethodId] = useState(initialMethod?.id ?? "");
  const method = methods.find((m) => m.id === methodId) ?? initialMethod;
  const isEspresso = method?.kind === "ESPRESSO";

  const methodProfiles = profiles.filter((p) => p.methodId === methodId);
  const plan = initialPlan(prefill, methodProfiles);
  const [profileId, setProfileId] = useState<string | null>(plan.profileId);
  const profile = methodProfiles.find((p) => p.id === profileId) ?? null;

  const [beanId, setBeanId] = useState(initialBeanId ?? "");
  const bags = beans.find(bean => bean.id === beanId)?.bags?.filter(b => stock(b).remaining > 0);
  const suggestion = isEspresso && classicProfile(profile)
    ? roastPlan(beans.find(bean => bean.id === beanId)?.roastLevel)
    : null;
  const initialDose = prefill?.doseGrams ??
    (isEspresso ? settings.defaultDoseGrams : method?.defaultDoseGrams ?? settings.defaultDoseGrams);
  const initialRatio = prefill
    ? prefill.yieldGrams / prefill.doseGrams
    : (suggestion?.ratio ?? profile?.defaultRatio ?? method?.defaultRatio ?? 2);

  const [values, setValues] = useState<BrewValues>({
    dose: String(initialDose),
    yield: String(prefill?.yieldGrams ?? Number((initialDose * initialRatio).toFixed(1))),
    ratio: String(Number(initialRatio.toFixed(3))),
  });
  const [derived, setDerived] = useState<BrewField>("yield");

  const [grind, setGrind] = useState<GrindSetting>(prefill?.grind ?? settings.baseGrind);
  const [waterTemp, setWaterTemp] = useState(
    String((prefill ? prefill.waterTempC : suggestion?.temperature ?? profile?.waterTempC) ?? ""),
  );
  // Časy držíme jako text ("32" i "2:45") — na sekundy je převede až
  // validace při ukládání (viz lib/validation/recipe.ts). Při editaci se
  // předvyplní z upravovaného receptu, jinak zůstávají prázdné/výchozí.
  const [actualTime, setActualTime] = useState(
    prefill?.actualTotalSeconds != null ? durationToInput(prefill.actualTotalSeconds) : "",
  );
  // Bez vybraného receptu si cílový čas a bloom zadáváš sám; s receptem
  // je oboje dané jeho fázemi.
  const [manualTargetTime, setManualTargetTime] = useState(plan.target);
  const [manualBloomTime, setManualBloomTime] = useState(plan.bloom);
  const [draft, setDraft] = useState<BrewDraft | null>(null);
  const [selectedBag, setSelectedBag] = useState<string | undefined>();
  const [rating, setRating] = useState(prefill?.rating ?? null);
  useEffect(() => {
    if (submitLabel) return;
    const frame = requestAnimationFrame(() => {
      try {
        const saved = readDraft(sessionStorage.getItem(draftKey), location.href, Date.now());
        if (saved && beans.some(b => b.id === saved.beanId) &&
          methods.some(m => m.id === saved.methodId) &&
          (!saved.profileId || profiles.some(p => p.id === saved.profileId && p.methodId === saved.methodId)))
          setDraft(saved);
      } catch { /* Soukromé okno může úložiště blokovat. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [submitLabel, beans, methods, profiles]);

  useEffect(() => {
    if (submitLabel || draft || !beanId) return;
    const save = () => {
      if (!formRef.current) return;
      try {
        const fields = new FormData(formRef.current);
        const data: BrewDraft = { path: location.href, saved: Date.now(), beanId, methodId,
          profileId, values, grind, derived, waterTemp, actualTime, manualTargetTime, manualBloomTime,
          notes, rating: String(fields.get("rating") ?? ""), bagId: String(fields.get("bagId") ?? "") };
        sessionStorage.setItem(draftKey, JSON.stringify(data));
      } catch { /* Zápis přípravy funguje i bez místního úložiště. */ }
    };
    const hide = () => { if (document.hidden) save(); };
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [actualTime, beanId, derived, draft, grind, manualBloomTime, manualTargetTime, methodId,
    notes, profileId, submitLabel, values, waterTemp]);

  function resolveDraft(restore: boolean) {
    if (restore && draft) {
      setBeanId(draft.beanId);
      setMethodId(draft.methodId);
      setProfileId(draft.profileId);
      setValues(draft.values);
      setDerived(draft.derived);
      setGrind(draft.grind);
      setWaterTemp(draft.waterTemp);
      setActualTime(draft.actualTime);
      setManualTargetTime(draft.manualTargetTime);
      setManualBloomTime(draft.manualBloomTime);
      setNotes(draft.notes);
      setRating(Number(draft.rating) || null);
      const available = beans.find(b => b.id === draft.beanId)?.bags;
      setSelectedBag(available?.some(b => b.id === draft.bagId && stock(b).remaining > 0) ? draft.bagId : "");
      setStep("quick");
    }
    setDraft(null);
    try { sessionStorage.removeItem(draftKey); } catch { /* Úložiště nedostupné. */ }
  }

  // Recept doporučuje posun mletí oproti tvému běžnému espresso
  // nastavení — turbo shot výrazně hrubší, klasika beze změny.
  const suggestedGrind =
    profile?.grindOffsetClicks != null
      ? shiftGrind(settings.baseGrind, profile.grindOffsetClicks)
      : null;

  function handleMethodChange(id: string) {
    setMethodId(id);
    const nextMethod = methods.find((m) => m.id === id);
    const nextProfile = profiles.find((p) => p.methodId === id) ?? null;
    setProfileId(nextProfile?.id ?? null);
    applyDefaults(
      nextProfile?.defaultDoseGrams ?? nextMethod?.defaultDoseGrams ?? settings.defaultDoseGrams,
      nextProfile?.defaultRatio ?? nextMethod?.defaultRatio ?? 2,
    );
    if (nextProfile?.waterTempC != null) setWaterTemp(String(nextProfile.waterTempC));
  }

  // `id === null` znamená "Bez receptu" — appka nechá aktuální hodnoty
  // být a přepne na ruční zadání cílového času a bloomu.
  function handleProfileChange(id: string | null) {
    setProfileId(id);
    if (id === null) return;
    const next = methodProfiles.find((p) => p.id === id);
    if (!next) return;
    applyDefaults(
      next.defaultDoseGrams ?? settings.defaultDoseGrams,
      next.defaultRatio ?? method?.defaultRatio ?? 2,
    );
    if (next.waterTempC != null) setWaterTemp(String(next.waterTempC));
    if (next.grindOffsetClicks != null) {
      setGrind(shiftGrind(settings.baseGrind, next.grindOffsetClicks));
    }
  }

  function applyDefaults(dose: number, ratio: number) {
    setDerived("yield");
    setValues({
      dose: String(dose),
      yield: String(Number((dose * ratio).toFixed(1))),
      ratio: String(Number(ratio.toFixed(3))),
    });
  }

  // Fáze pro časovač: podle vybraného receptu, jinak ze zadaného bloomu
  // a cílového času.
  const timerPhases: TimerPhase[] = profile
    ? profile.phases
    : buildManualPhases(manualBloomTime, manualTargetTime);

  const targetSeconds = timerPhases.reduce((sum, phase) => sum + phase.durationSeconds, 0);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-5"
      onSubmit={event => {
        if (step === "setup" || step === "timer") event.preventDefault();
      }}
    >
      {draft && <section className="card space-y-3 p-4 text-sm">
        <p>Obnovit rozepsanou přípravu? Časovač zůstane zastavený. Zkontroluj výběr balení.</p>
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary" onClick={() => resolveDraft(true)}>Obnovit</button>
          <button type="button" className="btn btn-secondary" onClick={() => resolveDraft(false)}>Zahodit</button>
        </div>
      </section>}
      <div className="scroll-mt-20" tabIndex={-1} data-step>
        {step === "quick" ? (
          <button type="button" className="btn btn-secondary w-full" onClick={() => goTo("setup")}>
            Příprava s časovačem
          </button>
        ) : (
          <ol aria-label="Kroky přípravy" className="grid grid-cols-3 gap-1 text-center text-xs sm:text-sm">
            {([["setup", "Nastavení"], ["timer", "Extrakce"], ["review", "Vyhodnocení"]] as const)
              .map(([id, label], index) => (
                <li key={id} aria-current={step === id ? "step" : undefined}
                  className="border-t-2 border-line-strong pt-2 text-stone-500 aria-[current=step]:border-amber-500 aria-[current=step]:font-semibold aria-[current=step]:text-amber-400">
                  {index + 1}. {label}
                </li>
              ))}
          </ol>
        )}
        {step === "setup" && (
          <button type="button" className="btn btn-secondary mt-4 w-full" onClick={() => goTo("quick")}>
            Rychlý zápis bez časovače
          </button>
        )}
        {(step === "timer" || step === "review") && (
          <p className="mt-3 text-center text-sm text-stone-300 [overflow-wrap:anywhere]">
            {method?.name} · {values.dose || "–"} g → {values.yield || "–"} g · mletí {formatGrind(grind)}
          </p>
        )}
      </div>

      {/* Skryté kroky zůstávají součástí FormData i při offline zápisu. */}
      <div hidden={step === "timer" || step === "review"} className="space-y-5">
        {initialBeanId ? (
          <input type="hidden" name="beanId" value={initialBeanId} />
        ) : (
          <div>
            <label htmlFor="beanId" className="label">
              Zrnko
            </label>
            <select
              id="beanId"
              name="beanId"
              required
              value={beanId}
              onChange={event => setBeanId(event.target.value)}
              className="mt-1 input"
            >
              <option value="" disabled>
                Vyber zrnko…
              </option>
              {beans.map((bean) => (
                <option key={bean.id} value={bean.id}>
                  {bean.roaster} — {bean.coffeeName}
                </option>
              ))}
            </select>
          </div>
        )}

        {!!bags?.length && (
          <label className="block text-sm">Odečíst z balení
            <select key={beanId} name="bagId" className="input mt-1"
              value={selectedBag === "" || bags.some(b => b.id === selectedBag) ? selectedBag : bags[0].id}
              onChange={event => setSelectedBag(event.target.value)}>
              {bags.map(b => <option key={b.id} value={b.id}>
                {b.openedAt.toLocaleDateString("cs-CZ", {timeZone:"Europe/Prague"})} · zbývá {stock(b).remaining} z {b.grams} g
              </option>)}
              <option value="">Bez odečtu</option>
            </select>
          </label>
        )}
        {suggestion && (
          <aside className="rounded-xl border border-amber-500/30 p-4 text-sm">
            Podle pražení · 1:{Number(suggestion.ratio.toFixed(3)).toLocaleString("cs-CZ")} · {suggestion.temperature} °C · {suggestion.preheat} předehřev Flair
            <button type="button" className="block py-2 text-amber-500"
              disabled={!(Number(values.dose.replace(",", ".")) > 0)}
              onClick={() => {
                applyDefaults(Number(values.dose.replace(",", ".")), suggestion.ratio);
                setWaterTemp(String(suggestion.temperature));
              }}>Použít poměr a teplotu</button>
          </aside>
        )}
        <input type="hidden" name="methodId" value={methodId} />
        <input type="hidden" name="profileId" value={profileId ?? ""} />
        <input type="hidden" name="ratio" value={values.ratio} />

        {/* Metoda — espresso je hlavní, filtr vedle. */}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {methods.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => handleMethodChange(option.id)}
              aria-pressed={option.id === methodId}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition active:scale-95 ${
                option.id === methodId
                  ? "border-amber-500/60 bg-amber-500/15 font-medium text-amber-300"
                  : "border-line-strong text-stone-400 hover:bg-white/[0.05]"
              }`}
            >
              {option.name}
            </button>
          ))}
        </div>

        {methodProfiles.length > 0 && (
          <section className="card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="section-title">Recept</h2>
              <Link href="/profiles" className="text-xs text-amber-500 hover:underline">
                Spravovat recepty
              </Link>
            </div>
            <div className="mt-3 space-y-2">
              <label
                className={`block cursor-pointer focus-within:ring-2 focus-within:ring-amber-500 rounded-xl border p-3 transition ${
                  profileId === null
                    ? "border-amber-500/50 bg-amber-500/10"
                    : "border-line hover:border-line-strong"
                }`}
              >
                <input
                  type="radio"
                  name="profileChoice"
                  value=""
                  checked={profileId === null}
                  onChange={() => handleProfileChange(null)}
                  className="sr-only"
                />
                <span
                  className={`text-sm font-medium ${
                    profileId === null ? "text-amber-300" : "text-stone-200"
                  }`}
                >
                  Bez receptu (ručně)
                </span>
              </label>
              {methodProfiles.map((option) => (
                <label
                  key={option.id}
                  className={`block cursor-pointer focus-within:ring-2 focus-within:ring-amber-500 rounded-xl border p-3 transition ${
                    option.id === profileId
                      ? "border-amber-500/50 bg-amber-500/10"
                      : "border-line hover:border-line-strong"
                  }`}
                >
                  <input
                    type="radio"
                    name="profileChoice"
                    value={option.id}
                    checked={option.id === profileId}
                    onChange={() => handleProfileChange(option.id)}
                    className="sr-only"
                  />
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        option.id === profileId ? "text-amber-300" : "text-stone-200"
                      }`}
                    >
                      {option.name}
                    </span>
                    {option.defaultRatio && (
                      <span className="shrink-0 text-xs tabular-nums text-stone-500">
                        1:{option.defaultRatio}
                      </span>
                    )}
                  </div>
                  {/* Popis jen u vybraného receptu — jinak by seznam na mobilu
                      zabral dvě obrazovky. */}
                  {option.id === profileId && option.description && (
                    <p className="mt-1 text-xs leading-relaxed text-stone-400">{option.description}</p>
                  )}
                  {option.id === profileId && option.phases.length > 0 && (
                    <p className="mt-2 text-xs text-stone-500">
                      {option.phases.map((phase) => `${phase.label} ${describePhase(phase)}`).join(" → ")}
                    </p>
                  )}
                </label>
              ))}
            </div>
          </section>
        )}

        <RatioCalculator
          values={values}
          derived={derived}
          onEdit={(field, text) => setValues((current) => applyBrewEdit(current, derived, field, text))}
          onDerivedChange={(field) => {
            setDerived(field);
            setValues((current) => changeDerivedField(current, field));
          }}
          labels={
            isEspresso
              ? { dose: "Dávka", yield: "Výdej", ratio: "Poměr (1:N)" }
              : { dose: "Káva", yield: "Voda", ratio: "Poměr (1:N)" }
          }
        />

        {/* Skrytá pole, aby se do akce dostaly dopočítané hodnoty i z read-only polí. */}
        <input type="hidden" name="doseGrams" value={values.dose} />
        <input type="hidden" name="yieldGrams" value={values.yield} />

        <GrindInput
          value={grind}
          onChange={setGrind}
          grinderName={settings.grinderName}
          compareTo={
            suggestedGrind
              ? { setting: suggestedGrind, label: `Doporučeno pro ${profile?.name}` }
              : prefill?.grind
                ? { setting: prefill.grind, label: "Minule" }
                : null
          }
          onUseSuggestion={
            suggestedGrind ? () => setGrind(suggestedGrind) : undefined
          }
        />

        <div className={`grid gap-4 ${profile ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
          <NumberField
            id="waterTempC"
            name="waterTempC"
            label="Teplota vody"
            value={waterTemp}
            onChange={setWaterTemp}
            suffix="°C"
          />
          {profile ? (
            <NumberField
              id="targetTotalSeconds"
              name="targetTotalSeconds"
              label="Cílový čas"
              value={durationToInput(targetSeconds)}
              readOnly
              hint="Součet fází receptu"
            />
          ) : (
            <>
              <NumberField
                id="targetTotalSeconds"
                name="targetTotalSeconds"
                label="Cílový čas"
                value={manualTargetTime}
                onChange={setManualTargetTime}
                duration
                placeholder="např. 2:30"
                hint="mm:ss — čárka napíše dvojtečku"
              />
              <NumberField
                id="bloomSeconds"
                name="bloomSeconds"
                label="Bloom"
                value={manualBloomTime}
                onChange={setManualBloomTime}
                duration
                suffix="s"
                hint="0 = bez bloomu"
              />
            </>
          )}
        </div>

        {/* S vybraným receptem je bloom součástí jeho fází — uložíme délku první fáze. */}
        {profile && (
          <input
            type="hidden"
            name="bloomSeconds"
            value={timerPhases[0]?.durationSeconds ?? ""}
          />
        )}
        {step === "setup" && (
          <button type="button" className="btn btn-primary w-full py-3 text-base" onClick={() => goTo("timer")}>
            Přejít k extrakci
          </button>
        )}
      </div>

      {step === "timer" && (
        <>
          <PhaseTimer phases={timerPhases} running={running} onStart={() => setRunning(true)}
            onStop={seconds => {
              setRunning(false);
              setActualTime(durationToInput(seconds));
              goTo("review");
            }}
          />
          {!running && (
            <div className="flex flex-wrap justify-between gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => goTo("setup")}>Zpět</button>
              <button type="button" className="btn btn-secondary" onClick={() => goTo("review")}>Zadat čas ručně</button>
            </div>
          )}
        </>
      )}

      <div hidden={step === "setup" || step === "timer"} className="space-y-5 [&_[role=radiogroup]]:flex-wrap">
        <NumberField
          id="actualTotalSeconds"
          name="actualTotalSeconds"
          label="Skutečný čas"
          value={actualTime}
          onChange={setActualTime}
          duration
          placeholder="např. 32 nebo 2:45"
          hint="Vyplní se sám po zastavení časovače, jde přepsat. Sekundy, nebo mm:ss — čárka na klávesnici napíše dvojtečku."
        />

        <RatingInput key={rating} name="rating" label="Hodnocení šálku" defaultValue={rating} />
        {isEspresso && <div className="flex flex-wrap gap-2">
          {flavors.map(f => <button key={f} type="button" aria-pressed={notes.startsWith(`[Chuť: ${f}]`)}
            className="btn btn-sm btn-secondary aria-pressed:border-amber-500 aria-pressed:text-amber-500"
            onClick={() => setNotes(markTaste(notes, f))}>{f}</button>)}
        </div>}

        <div>
          <label htmlFor="notes" className="label">
            Poznámky
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            value={notes}
            onChange={event => setNotes(event.target.value)}
            placeholder="Chuť, co příště zkusit…"
            className="mt-1 input"
          />
        </div>

        <p className="text-xs text-stone-600">
          Uloží se s vybavením:{" "}
          {/* Kávovar dává smysl zmiňovat jen u espressa — filtr se na páce nedělá. */}
          {isEspresso && `${settings.brewerName} · `}
          {settings.grinderName} · mletí {formatGrind(grind)}
        </p>

        {state.error && <p role="alert" className="alert-error">{state.error}</p>}

        {step === "review" && (
          <button type="button" className="btn btn-secondary w-full" onClick={() => goTo("setup")}>Upravit nastavení</button>
        )}
        {(step === "review" || step === "quick") && <SubmitButton label={submitLabel ?? "Uložit recept"} />}
      </div>
    </form>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary w-full py-3 text-base"
    >
      {pending ? "Ukládám…" : label}
    </button>
  );
}
