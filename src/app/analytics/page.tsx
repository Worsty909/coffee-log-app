import { prisma } from "@/lib/prisma";
import { dayKey, groups, totals } from "@/lib/insights";

export const dynamic = "force-dynamic";
const fmt = (n: number | null) => n == null ? "–" : n.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });

export default async function Analytics() {
  const cups = await prisma.recipe.findMany({
    orderBy: { brewedAt: "desc" },
    select: { brewedAt: true, doseGrams: true, rating: true, actualTotalSeconds: true,
      bean: { select: { roaster: true, originCountry: true } },
      bag: { select: { grams: true, priceHaler: true } },
      method: { select: { name: true, kind: true } }, profile: { select: { name: true } } },
  });
  const months = groups(cups, c => dayKey(c.brewedAt).slice(0, 7));
  const all = totals(cups);
  const max = Math.max(1, ...months.map(m => m.grams));
  const sections = [
    { title: "Recepty", rows: groups(cups, c => c.profile?.name ?? c.method.name) },
    { title: "Pražírny", rows: groups(cups, c => c.bean.roaster) },
    { title: "Země původu", rows: groups(cups, c => c.bean.originCountry) },
    { title: "Espresso podle délky extrakce", rows: groups(cups.filter(c =>
      c.method.kind === "ESPRESSO" && c.actualTotalSeconds != null), c => {
      const start = Math.floor(c.actualTotalSeconds! / 5) * 5;
      return `${start}–${start + 4} s`;
    }).sort((a,b) => parseInt(a.name) - parseInt(b.name)) },
  ];
  return <div className="space-y-6">
    <header><p className="eyebrow">Celá historie · {all.count} příprav</p>
      <h1 className="page-title">Analýzy</h1></header>
    {!cups.length ? <p className="empty">Po první přípravě tu uvidíš spotřebu a hodnocení.</p> :
      <section className="card daily space-y-4 p-5">
        <h2 className="section-title">Měsíční spotřeba</h2>
        {months.map(m => <div key={m.name}>
          <div className="flex flex-wrap justify-between gap-1 text-sm tabular-nums">
            <span>{m.name.split("-").reverse().join("/")} · {m.count}×</span>
            <strong>{fmt(m.grams)} g · {m.cost == null ? "bez ceny" : fmt(m.cost) + " Kč"}</strong>
          </div>
          <div className="mt-2 h-2 rounded-full bg-surface-raised"><div className="h-full rounded-full bg-amber-500" style={{width: m.grams / max * 100 + "%"}} /></div>
        </div>)}
        <p className="text-xs text-stone-400">Cenu známe u {all.priced} z {all.count} příprav. Průměr za oceněný šálek {all.cost === null ? "zatím chybí" : fmt(all.cost / all.priced) + " Kč"}.</p>
      </section>}
    {sections.map(({ title, rows }) => rows.length > 0 && <section key={title}>
      <h2 className="section-title mb-2">{title}</h2>
      <div className="card divide-y divide-line px-4">
        {rows.map(r => <div key={r.name} className="flex items-center justify-between gap-3 py-3 text-sm">
          <div>{r.name}<p className="text-xs text-stone-500">Příprav {r.count} · hodnoceno {r.rated}</p></div>
          <span className="chip whitespace-nowrap">{fmt(r.average)} / 5</span>
        </div>)}
      </div>
    </section>)}
  </div>;
}
