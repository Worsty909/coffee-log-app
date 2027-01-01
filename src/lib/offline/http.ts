import { isAuthenticated } from "../auth/server";
import { sameOrigin } from "./origin";

export function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function guard(request: Request) {
  if (!await isAuthenticated()) return reply(null, 401);
  if (request.method === "POST" && (
    !sameOrigin(request) ||
    request.headers.get("content-type") !== "application/json"
  )) return reply(null, 403);
}

export async function readJson(request: Request, max: number) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0;
  let value = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      size += chunk.length;
      if (size > max) {
        await reader.cancel();
        return null;
      }
      value += decoder.decode(chunk, { stream: true });
    }
    return JSON.parse(value + decoder.decode());
  } catch {
    return null;
  }
}
