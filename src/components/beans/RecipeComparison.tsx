"use client";

import Link from "next/link";
import { useState } from "react";
import { comparisonRows, type ComparisonItem } from "@/lib/recipe-comparison";

export function RecipeComparison({
  items,
  previousId,
}: {
  items: ComparisonItem[];
  previousId: string;
}) {
  const [leftId, setLeftId] = useState(items[0].id);
  const [rightId, setRightId] = useState(previousId);
  const left = items.find((item) => item.id === leftId) ?? items[0];
  const right = items.find((item) => item.id === rightId && item.id !== left.id)
    ?? items.find((item) => item.id !== left.id)!;

  function picker(side: "A" | "B", selected: ComparisonItem, other: ComparisonItem) {
    return (
      <label className="flex items-center gap-3">
        <span className="chip">{side}</span>
        <select
          aria-label={`Příprava ${side}`}
          className="input min-w-0 flex-1"
          value={selected.id}
          onChange={(event) => {
            const id = event.target.value;
            // Výběr protějšího pokusu prohodí sloupce i u pouhých dvou záznamů.
            if (id === other.id) {
              setLeftId(right.id);
              setRightId(left.id);
            } else if (side === "A") {
              setLeftId(id);
            } else {
              setRightId(id);
            }
          }}
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <details className="card mb-3 px-3 sm:px-4">
      <summary className="cursor-pointer py-3 text-sm font-medium text-amber-300">
        Porovnat dvě přípravy
      </summary>
      <div className="space-y-2 pb-4">
        {picker("A", left, right)}
        {picker("B", right, left)}
        <table className="w-full table-fixed text-left text-xs tabular-nums sm:text-sm">
          <caption className="sr-only">Porovnání vybraných příprav</caption>
          <thead>
            <tr className="text-stone-300">
              <th scope="col" className="w-[30%] py-2 text-left">Parametr</th>
              <th scope="col" className="text-center">A</th>
              <th scope="col" className="text-center">B</th>
            </tr>
          </thead>
          <tbody>
            {comparisonRows(left, right).map(({ label, left, right, different }) => (
              <tr
                key={label}
                className={`border-t border-line [overflow-wrap:anywhere] ${
                  different ? "bg-amber-500/8 font-medium text-amber-100" : "text-stone-400"
                }`}
              >
                <th scope="row" className="px-1 py-2 font-normal">{label}</th>
                <td className="px-1 py-2 text-center whitespace-pre-wrap">{left ?? "—"}</td>
                <td className="px-1 py-2 text-center whitespace-pre-wrap">{right ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Link className="btn btn-secondary px-2" href={left.href}>Zopakovat A</Link>
          <Link className="btn btn-secondary px-2" href={right.href}>Zopakovat B</Link>
        </div>
      </div>
    </details>
  );
}
