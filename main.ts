// Musette MCP — branded URL proxy.
//
// Gives the connector a short, branded endpoint:
//
//     https://mcp.musette.cc/mcp   ──►   https://<ref>.supabase.co/functions/v1/mcp-server
//
// Runs on Deno Deploy (free). A CNAME at TransIP points mcp.musette.cc here; Deno
// Deploy provisions TLS automatically. The proxy is a thin, streaming pass-through:
// it forwards method, headers and body verbatim and streams the response back, so
// the MCP Streamable HTTP transport (incl. SSE) keeps working untouched.
//
// Why a proxy and not a plain CNAME: Supabase routes by Host header and expects the
// /functions/v1/mcp-server path, and serves a *.supabase.co TLS cert — so the branded
// host must be terminated here and rewritten.
//
// Deploy: see ./DEPLOY.md

const UPSTREAM = "https://ivjupvshgmvlrwtitoch.supabase.co/functions/v1/mcp-server";

// Hop-by-hop headers must not be forwarded (RFC 7230 §6.1) + host is set by fetch.
const STRIP_REQ_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function proxyHeaders(src: Headers): Headers {
  const out = new Headers();
  for (const [k, v] of src) {
    if (!STRIP_REQ_HEADERS.has(k.toLowerCase())) out.set(k, v);
  }
  return out;
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);

  // Map both the branded root (/) and /mcp to the single MCP endpoint. Anything
  // else 404s, so the host only ever exposes the connector.
  if (url.pathname !== "/" && url.pathname !== "/mcp") {
    return new Response("Not found. The Musette MCP endpoint is https://mcp.musette.cc/mcp", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  // Preserve the query string (none today, but future-proof).
  const target = UPSTREAM + url.search;

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers: proxyHeaders(req.headers),
      body: hasBody ? req.body : undefined,
      // Required when streaming a request body through (Deno/undici).
      ...(hasBody ? { duplex: "half" } : {}),
      redirect: "manual",
    });
  } catch (e) {
    return new Response(
      `Bad gateway: kon de Musette MCP-server niet bereiken (${e instanceof Error ? e.message : "fout"}).`,
      { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }

  // Stream the upstream response straight back — status, headers and body verbatim.
  // Upstream already sets permissive CORS, so it passes through unchanged.
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: upstream.headers,
  });
});
