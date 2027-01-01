import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { processLabels, roastLevelLabels } from "@/lib/validation/bean";
import { getFreshness } from "@/lib/freshness";
import { BeanList, type BeanListItem } from "@/components/beans/BeanList";

export const dynamic = "force-dynamic";

export default async function BeansPage() {
  const beans = await prisma.bean.findMany({
    orderBy: { createdAt: "desc" },
    include: { recipes: { select: { rating: true } } },
  });

  const shopping = beans.filter(b => b.buyAgain);
  const items: BeanListItem[] = beans.map((bean) => {
    const ratings = bean.recipes.flatMap((recipe) => (recipe.rating === null ? [] : [recipe.rating]));
    const freshness = getFreshness(bean.roastDate);
    return {
      id: bean.id,
      coffeeName: bean.coffeeName,
      roaster: bean.roaster,
      origin: `${bean.originCountry}${bean.region ? `, ${bean.region}` : ""}`,
      process: processLabels[bean.process],
      roastLevel: bean.roastLevel ? roastLevelLabels[bean.roastLevel] : null,
      recipeCount: bean.recipes.length,
      bestRating: ratings.length > 0 ? Math.max(...ratings) : null,
      roastAge: freshness ? `praženo ${freshness.ageLabel}` : null,
    };
  });

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="page-title">Zrnka</h1>
        <Link
          href="/beans/new"
          className="btn btn-sm btn-primary"
        >
          + Nové zrnko
        </Link>
      </header>

      {shopping.length > 0 && <section className="card space-y-2 p-4">
        <h2 className="section-title">Koupit znovu · {shopping.length}</h2>
        {shopping.map(b => <Link className="block py-1 text-sm text-amber-500" key={b.id}
          href={`/beans/${b.id}`}>{b.roaster} · {b.coffeeName} →</Link>)}
      </section>}
      {items.length === 0 ? (
        <p className="empty">
          Zatím tu nic není. Přidej první zrnko tlačítkem výše.
        </p>
      ) : (
        <BeanList beans={items} />
      )}
    </div>
  );
}
