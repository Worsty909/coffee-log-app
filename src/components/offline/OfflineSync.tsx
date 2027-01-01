"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { flush } from "@/lib/offline/queue";
import { draftKey } from "@/lib/brew-draft";

export function OfflineSync() {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (path !== "/brew/new") {
      try { sessionStorage.removeItem(draftKey); } catch { /* Úložiště nedostupné. */ }
    }
    if (path === "/login") {
      try { localStorage.removeItem("coffee:catalog"); } catch { /* Úložiště nedostupné. */ }
      return;
    }
    async function sync() {
      try {
        if (await flush(localStorage, fetch)) router.refresh();
      } catch {
        // Při výpadku zůstane nepotvrzený zápis ve frontě.
      }
    }
    void sync();
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, [path, router]);
  return null;
}
