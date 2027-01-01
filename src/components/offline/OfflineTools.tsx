"use client";

import { useState } from "react";
import { flush, keys } from "@/lib/offline/queue";
import { backup, limit } from "@/lib/offline/schema";

async function download() {
  const res = await fetch("/api/backup", { cache: "no-store", redirect: "error" });
  const version = res.headers.get("X-Backup-Version");
  if (!res.ok || !version) throw new Error();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await res.blob());
  link.download = "coffee-log-" + new Date().toISOString().replaceAll(":", "-") + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return version;
}

async function restore(file: File) {
  if (keys(localStorage).length) return "Nejdřív synchronizuj čekající přípravy.";
  if (file.size > limit) return "Limit zálohy je 8 MiB.";
  const body = await file.text();
  const data = backup.safeParse(JSON.parse(body));
  if (!data.success) return "Neplatná záloha nebo vazby mezi záznamy.";
  const version = await download();
  if (!confirm("Zkontroluj, že se stáhla záloha současných dat. Nahradit celý deník? "
    + "Kávy: " + data.data.beans.length + ", balení: " + data.data.bags.length
    + ", přípravy: " + data.data.recipes.length + ".")) return "Obnova zrušena.";
  const res = await fetch("/api/backup", {
    method: "POST", body, redirect: "error",
    headers: { "Content-Type": "application/json", "X-Backup-Version": version },
  });
  if (!res.ok || !(await res.json()).restored) return "Obnova zamítnuta. Ověř přihlášení a případné souběžné změny.";
  localStorage.removeItem("coffee:catalog");
  location.reload();
  return "Obnoveno.";
}

async function prepare() {
  const res = await fetch("/api/offline", { cache: "no-store", redirect: "error" });
  if (!res.ok) throw new Error();
  const catalog = await res.json();
  if (!catalog.beans.length || !catalog.methods.length) return "Nejdřív přidej kávu a metodu.";
  const registration = await navigator.serviceWorker.register("/sw.js");
  const worker = registration.installing;
  if (worker) await new Promise<void>((resolve, reject) => {
    worker.onstatechange = () => {
      if (worker.state === "redundant") reject();
      if (worker.state === "installed" || worker.state === "activated") resolve();
    };
  });
  await navigator.serviceWorker.ready;
  localStorage.setItem("coffee:catalog", JSON.stringify(catalog));
  return "Seznam připraven. Při změnách ho aktualizuj tímto tlačítkem.";
}

export function OfflineTools() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage("Pracuji…");
    try {
      setMessage(await action());
    } catch {
      setMessage("Akci nelze potvrdit. Zkontroluj připojení, přihlášení, úložiště a formát souboru.");
    } finally {
      setBusy(false);
    }
  }
  const button = "rounded-xl border border-line px-3 py-2 text-amber-500";
  return (
    <fieldset disabled={busy} className="space-y-4 rounded-2xl border border-line p-4 text-sm">
      <legend className="font-display text-xl">Offline přípravy a zálohy</legend>
      <p>Jen na vlastním zařízení. Offline seznam je dostupný bez PINu. Při otevření přihlašovací
        stránky se smaže. Čekající zápisy zůstanou v prohlížeči i po odhlášení a odešlou se po přihlášení.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => run(prepare)}>Připravit offline seznam</button>
        <a className={button} href="/offline.html">Offline zápis</a>
        <button type="button" className={button} onClick={() => run(async () => {
          await flush(localStorage, fetch);
          return "Zbývá odeslat: " + keys(localStorage).length;
        })}>Synchronizovat</button>
        <button type="button" className={button} onClick={() => run(async () => {
          localStorage.removeItem("coffee:catalog");
          return "Místní seznam odstraněn. Čekající zápisy zůstávají.";
        })}>Odstranit seznam</button>
      </div>
      <p>JSON obsahuje soukromá data deníku včetně balení a nastavení. Fotky zálohuj zvlášť.
        Obnova nahradí celý deník. Limit 8 MiB.</p>
      <button type="button" className={button} onClick={() => run(async () => {
        await download();
        return "Stahování zahájeno.";
      })}>Stáhnout zálohu</button>
      <label className="block">Obnovit z JSON
        <input className="block w-full py-2" type="file" accept=".json,application/json" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void run(() => restore(file));
        }} />
      </label>
      <p role="status">{message}</p>
    </fieldset>
  );
}
