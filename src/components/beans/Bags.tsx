import { addBag, changeBag, updateRemaining, deleteBag } from "@/lib/actions/bags";
import { prisma } from "@/lib/prisma";
import { stock } from "@/lib/stock";

export async function Bags({ beanId }: { beanId: string }) {
  const bags = await prisma.bag.findMany({ where: { beanId }, orderBy: { openedAt: "desc" },
    include: { recipes: { select: { doseGrams: true } } } });
  return <section className="space-y-3 rounded-2xl border border-stone-700/50 p-4">
    <h2 className="font-semibold">Balení a zásoby</h2>
    {bags.map(b => {
      const { remaining, cost } = stock(b);
      return <div key={b.id} className="space-y-2 border-t border-stone-700/50 pt-3 text-sm">
        <p>{b.openedAt.toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" })} · {b.archived ? "Archiv" : b.frozen ? "Mrazák" : remaining <= 0 ? "Spotřebováno" : "Otevřeno"}</p>
        <p><strong>{remaining < 0 ? `Překročeno o ${-remaining} g` : `Zbývá ${remaining} z ${b.grams} g`}</strong>
          {b.priceHaler !== null && cost !== null && ` · balení za ${(b.priceHaler / 100).toLocaleString("cs-CZ")} Kč · spotřeba za ${cost.toLocaleString("cs-CZ")} Kč`}</p>
        <progress className="w-full accent-amber-500" value={Math.max(0, remaining)} max={b.grams} />
        <form action={changeBag.bind(null, beanId, b.id)} className="flex flex-wrap gap-2">
          {(b.archived || b.frozen) && <button className="btn btn-sm btn-secondary" name="state" value="active">Vrátit do zásob</button>}
          {!b.archived && !b.frozen && <button className="btn btn-sm btn-secondary" name="state" value="frozen">Do mrazáku</button>}
          {!b.archived && <button className="btn btn-sm btn-secondary" name="state" value="archived">Archivovat</button>}
        </form>
        <div className="flex flex-wrap gap-3" key={remaining}>
          <details>
            <summary className="cursor-pointer text-amber-500">Upravit zůstatek</summary>
            <form action={updateRemaining.bind(null, beanId, b.id)} className="mt-2 space-y-2">
              <label>Zbývá (g)
                <input className="input" type="number" name="remaining" min="0" max={b.grams}
                  step="0.01" required defaultValue={Math.max(0, remaining)} />
              </label>
              <p>Pro spotřebované balení zadej 0 g.</p>
              <button className="btn btn-sm btn-primary">Uložit zůstatek</button>
            </form>
          </details>
          <details>
            <summary className="cursor-pointer text-red-500">Smazat balení</summary>
            <form action={deleteBag.bind(null, beanId, b.id)} className="mt-2 space-y-2">
              <p>Opravdu smazat balení? Přípravy zůstanou v historii, ale ztratí údaj o ceně. Pro zachování ceny nastav zůstatek na 0 g.</p>
              <button className="btn btn-sm btn-secondary text-red-500">Ano, smazat balení</button>
            </form>
          </details>
        </div>
      </div>;
    })}
    <details>
      <summary className="cursor-pointer text-amber-500">Přidat balení</summary>
      <form action={addBag.bind(null, beanId)} className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <label>Hmotnost (g)<input className="input" type="number" min="1" max="100000" required defaultValue="250" name="grams" /></label>
        <label>Cena balení (Kč)<input className="input" type="number" min="0" max="1000000" step="0.01" name="price" /></label>
        <label>Otevřeno (výchozí dnes)<input className="input" type="date" name="openedAt" /></label>
        <button className="btn btn-primary self-end">Uložit balení</button>
      </form>
    </details>
  </section>;
}
