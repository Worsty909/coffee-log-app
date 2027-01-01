import type { Bean, Recipe } from "@/generated/prisma/client";
import { recipeGrind } from "@/lib/recommendation";
import { toClicks, formatGrind } from "@/lib/grind";

function diamond(a: number, b: number, c: number, d: number) {
  return `150,${90-a*12} ${150+b*12},90 150,${90+c*12} ${150-d*12},90`;
}

export function BeanCharts({ bean, recipes }: {
  bean: Bean; recipes: (Recipe & { method: { kind: string } })[];
}) {
  const { sweetness: a, acidity: b, body: c, aftertaste: d } = bean;
  const espresso = recipes.filter(r => r.method.kind === "ESPRESSO" && recipeGrind(r));
  const points = espresso.filter(r => r.grinderLabel === espresso[0].grinderLabel)
    .slice(0, 12).reverse().map(r => {
      const grind = recipeGrind(r)!;
      return { id: r.id, clicks: toClicks(grind), label: formatGrind(grind),
        date: r.brewedAt.toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" }) };
    });
  const min = Math.min(...points.map(p => p.clicks));
  const range = Math.max(1, ...points.map(p => p.clicks - min));
  const xy = points.map((p, i) => [14 + i*272/Math.max(1,points.length-1), 76 - (p.clicks-min)*62/range]);
  return <>
    {a && b && c && d ? <svg viewBox="0 0 300 180" className="mx-auto max-w-sm text-xs" role="img"
      aria-label={`Sladkost ${a}, kyselost ${b}, tělo ${c}, dochuť ${d} z pěti`}>
      {[1,2,3,4,5].map(i => <polygon key={i} points={diamond(i,i,i,i)} stroke="currentColor" opacity=".2" fill="none" />)}
      <polygon points={diamond(a,b,c,d)} className="text-amber-500" stroke="currentColor" fill="currentColor" fillOpacity=".25" strokeWidth="2" />
      <g fill="currentColor" textAnchor="middle">
        <text x="150" y="18">Sladkost</text><text x="245" y="94">Kyselost</text>
        <text x="150" y="170">Tělo</text><text x="55" y="94">Dochuť</text>
      </g>
    </svg> : null}
    {points.length > 1 && <section className="card p-4">
      <h2 className="section-title">Mletí espressa · {espresso[0].grinderLabel ?? "bez názvu mlýnku"}</h2>
      <svg viewBox="0 0 300 90" className="w-full text-amber-500" aria-hidden="true">
        <polyline points={xy.map(pair => pair.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
        {xy.map(([x,y],i) => <circle key={points[i].id} cx={x} cy={y} r="3" fill="currentColor">
          <title>{points[i].date} · {points[i].label}</title></circle>)}
      </svg>
      <div className="flex justify-between text-xs">{[points[0], points[points.length-1]].map(p =>
        <span key={p.id}>{p.date} · {p.label}</span>)}</div>
      <details className="mt-3 text-sm"><summary>Hodnoty v pořadí příprav · výš znamená hruběji</summary>
        {points.map(p => <p key={p.id}>{p.date} · {p.label} · {p.clicks} kliků</p>)}
      </details>
    </section>}
  </>;
}
