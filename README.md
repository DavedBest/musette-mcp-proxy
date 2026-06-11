# musette-mcp-proxy

Branded-URL proxy voor de **Musette MCP**. Geeft de connector een korte URL —
`https://mcp.musette.cc/mcp` — door door te sturen naar de bestaande Supabase MCP-functie.

- **Entrypoint:** `main.ts` (Deno, streaming reverse-proxy, zero-dep)
- **Host:** Deno Deploy (gratis), custom domain `mcp.musette.cc` via CNAME bij TransIP
- **Upstream:** `https://ivjupvshgmvlrwtitoch.supabase.co/functions/v1/mcp-server`

Waarom een aparte repo: Deno Deploy hangt het custom domain aan de productie-timeline = de
default-branch. Zo blijft de hoofdrepo (`musette-auto-cycle`) `main` schoon. Zie `DEPLOY.md`.
