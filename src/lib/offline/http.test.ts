import { expect, it, vi } from "vitest";
import { guard, readJson } from "./http";
import { isAuthenticated } from "../auth/server";

vi.mock("../auth/server", () => ({ isAuthenticated: vi.fn() }));

function request(origin: string, body = "{}") {
  return new Request("https://coffee.test/api/backup", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body,
  });
}

it("zamítne nepřihlášený a cizí požadavek", async () => {
  vi.mocked(isAuthenticated).mockResolvedValueOnce(false).mockResolvedValue(true);
  expect((await guard(request("https://coffee.test")))?.status).toBe(401);
  expect((await guard(request("https://other.test")))?.status).toBe(403);
  expect(await guard(request("https://coffee.test"))).toBeUndefined();
});

it("měří limit v bajtech i bez Content-Length", async () => {
  expect(await readJson(request("https://coffee.test", '"č"'), 3)).toBeNull();
  expect(await readJson(request("https://coffee.test", '"č"'), 4)).toBe("č");
  expect(await readJson(request("https://coffee.test", "{"), 10)).toBeNull();
});
