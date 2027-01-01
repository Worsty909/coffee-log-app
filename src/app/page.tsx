import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { dayKey, totals } from "@/lib/insights";
import { stock } from "@/lib/stock";
import { getFreshness } from "@/lib/freshness";
import { dial } from "@/lib/dial";
import { getSettings } from "@/lib/settings";
import { formatGrind } from "@/lib/grind";
import { formatSeconds } from "@/lib/format";
import { ChevronRightIcon, CupIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const now = new Date();
  const [recentRecipes, bags, daily] = await Promise.all([
    prisma.recipe.findMany({
      orderBy: { brewedAt: "desc" },
      take: 5,
      include: {
        bean: { select: { id: true, roaster: true, coffeeName: true } },
        profile: { select: { name: true } },
        method: { select: { name: true } },
      },
    }),
    prisma.bag.findMany({ where: { frozen: false, archived: false },
      orderBy: { openedAt: "asc" }, include: { bean: { select: { id: true, coffeeName: true, roaster: true, roastDate: true } },
        recipes: { select: { doseGrams: true } } } }),
    prisma.recipe.findMany({ where: { brewedAt: { gte: new Date(now.getTime() - 26 * 3600000), lte: now } },
      select: { brewedAt: true, doseGrams: true, rating: true, bag: { select: { grams: true, priceHaler: true } } } }),
  ]);

  const lastBean = recentRecipes[0]?.bean ?? null;
  const today = totals(daily.filter(c => dayKey(c.brewedAt) === dayKey(now)));
  const active = bags.filter(b => stock(b).remaining > 0);
  const bag = active.find(b => b.beanId === lastBean?.id) ?? active[0];
  const freshness = getFreshness(bag?.bean.roastDate ?? null);
  const current = bag?.bean ?? lastBean;
  const gear = await getSettings();
  const { best, text } = dial(current ? await prisma.recipe.findMany({
    where: { beanId: current.id, method: { kind: "ESPRESSO" },
      grinderLabel: gear.grinderName, brewerLabel: gear.brewerName },
    orderBy: [{ brewedAt: "desc" }, { id: "desc" }],
  }) : []);

  return (
    <div className="space-y-7">
      <section className="card daily relative overflow-hidden p-5">
        {/* Dekorace: velký šálek v rohu karty. */}
        <CupIcon
          className="pointer-events-none absolute -right-6 -bottom-8 h-40 w-40 text-amber-500/10"
          strokeWidth={1}
        />
        <p className="eyebrow text-amber-500">{bag ? "Otevřené balení" : lastBean ? "Poslední káva" : "Deník kávy"}</p>
        <h1 className="page-title mt-1">{current ? <Link href={`/beans/${current.id}`}>{current.coffeeName}</Link> : "Co si dnes uvaříš?"}</h1>
        <p className="mt-1 text-sm text-stone-400">{current?.roaster ?? "Začni výběrem kávy nebo přidej nová zrnka."}
          {freshness && ` · praženo ${freshness.ageLabel}`}</p>
        {bag && <div className="mt-4 max-w-xs">
          <strong className="text-xl tabular-nums">{stock(bag).remaining} g</strong> z {bag.grams} g
          <progress className="block h-2 w-full accent-amber-500" value={stock(bag).remaining} max={bag.grams} />
        </div>}
        <div className="relative mt-4 flex flex-wrap gap-2">
          <Link href={current ? `/brew/new?beanId=${current.id}` : "/beans"} className="btn btn-primary">
            <CupIcon className="h-5 w-5" />
            {current ? "Připravit kávu" : "Vybrat zrnka"}
          </Link>
          {lastBean && (
            <Link href={`/brew/new?beanId=${lastBean.id}&recipeId=${recentRecipes[0].id}`} className="btn btn-secondary">
              Zopakovat · {lastBean.coffeeName}
            </Link>
          )}
        </div>
      </section>

      {(best || text) && <section className="card space-y-3 p-4 text-sm">
        <h2 className="section-title">Další espresso · {current?.coffeeName}</h2>
        {text && <p>{text}</p>}
        {best && <Link className="block text-amber-500" href={`/brew/new?beanId=${best.beanId}&recipeId=${best.id}`}>
          Nejlépe hodnocený pokus se stejným profilem · {best.rating}/5 · {best.doseGrams} → {best.yieldGrams} g ↗
        </Link>}
      </section>}
      <section className="grid grid-cols-3 gap-2.5">
        <Stat value={String(today.count)} label="Dnes připraveno" href="/analytics" />
        <Stat value={today.grams.toLocaleString("cs-CZ") + " g"} label="Dnešní spotřeba" href="/analytics" />
        <Stat value={String(active.length)} label="Otevřená balení" href="/beans" />
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="section-title">Poslední přípravy</h2>
          <Link href="/beans" className="text-xs text-amber-500 hover:underline">
            Všechna zrnka →
          </Link>
        </div>

        {recentRecipes.length === 0 ? (
          <p className="empty mt-3">Zatím žádná příprava. Začni tlačítkem výše.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {recentRecipes.map((recipe) => (
              <li key={recipe.id}>
                <Link href={`/beans/${recipe.bean.id}`} className="card flex items-center gap-3 p-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-stone-100">
                        {recipe.bean.coffeeName}
                      </span>
                      {recipe.rating && <span className="chip shrink-0">{recipe.rating}/5</span>}
                    </div>
                    <p className="mt-1 truncate text-xs tabular-nums text-stone-500">
                      {recipe.profile?.name ?? recipe.method.name} · {recipe.doseGrams} →{" "}
                      {recipe.yieldGrams} g
                      {recipe.grindRotations !== null &&
                        recipe.grindNumber !== null &&
                        recipe.grindClicks !== null &&
                        ` · ${formatGrind({
                          rotations: recipe.grindRotations,
                          number: recipe.grindNumber,
                          clicks: recipe.grindClicks,
                        })}`}
                      {recipe.actualTotalSeconds !== null &&
                        ` · ${formatSeconds(recipe.actualTotalSeconds)}`}
                    </p>
                  </div>
                  <ChevronRightIcon className="h-4 w-4 shrink-0 text-stone-600" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ value, label, href }: { value: string; label: string; href?: string }) {
  const content = (
    <>
      <p className="font-display text-2xl font-semibold tabular-nums text-stone-50">{value}</p>
      <p className="mt-0.5 text-xs text-stone-500">{label}</p>
    </>
  );
  return href ? (
    <Link href={href} className="card block px-3 py-3 text-center">
      {content}
    </Link>
  ) : (
    <div className="card px-3 py-3 text-center">{content}</div>
  );
}
