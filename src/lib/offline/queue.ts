export function keys(storage: Storage) {
  return Object.keys(storage).filter(k => k.startsWith("coffee:queue:"));
}

export async function flush(storage: Storage, send: typeof fetch) {
  let saved = 0;
  for (const key of keys(storage)) {
    const body = storage.getItem(key);
    if (!body) continue;
    const response = await send("/api/offline", {
      method: "POST", headers: { "Content-Type": "application/json" }, body, redirect: "error",
    });
    if (response.status === 401) break;
    if (!response.ok) continue;
    const ack = await response.json();
    if (key === "coffee:queue:" + ack.id && storage.getItem(key) === body) {
      storage.removeItem(key);
      saved++;
    }
  }
  return saved;
}
