import { it, expect } from "vitest";
import { sameOrigin } from "./origin";

it("vyžaduje stejnou adresu včetně protokolu a portu", () => {
  const check = (host: string, origin: string) => sameOrigin(new Request("http://localhost:3000/api/offline",
    { headers: { host, origin } }));
  expect(check("127.0.0.1:3000", "http://127.0.0.1:3000")).toBe(true);
  expect(check("localhost:3000", "http://127.0.0.1:3000")).toBe(false);
  expect(check("localhost:3000", "http://localhost:3001")).toBe(false);
  expect(check("localhost:3000", "https://localhost:3000")).toBe(false);
  expect(check("evil.test:3000", "http://evil.test:3000")).toBe(false);
  expect(sameOrigin(new Request("https://coffee.test/", {headers:{origin:"https://other.test"}}))).toBe(false);
  expect(sameOrigin(new Request("https://coffee.test/"))).toBe(false);
});
