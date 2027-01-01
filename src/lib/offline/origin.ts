export function sameOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  // Next.js může v URL nahradit IPv4/IPv6 smyčku za localhost.
  // Rozhoduje původní Host včetně portu. Aliasy nejsou zaměnitelné.
  if (url.hostname === "localhost" && host) {
    const port = url.port ? ":" + url.port : "";
    return ["localhost", "127.0.0.1", "[::1]"].some(name =>
      host === name + port && origin === url.protocol + "//" + host);
  }
  return origin === url.origin && (!host || host === url.host);
}
