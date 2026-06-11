# Deploy — mcp.musette.cc

Doel: de connector-URL kort en branded maken, net als Strava (`mcp.strava.com/mcp`):

```
https://mcp.musette.cc/mcp   →  (proxy)  →  https://ivjupvshgmvlrwtitoch.supabase.co/functions/v1/mcp-server
```

De proxy (`main.ts`) draait gratis op **Deno Deploy**; een **CNAME bij TransIP** wijst
`mcp.musette.cc` ernaartoe. Geen nameserver-verhuizing, e-mail/MX blijft ongemoeid.

---

## Stap 1 — Proxy deployen op Deno Deploy
1. Ga naar **https://dash.deno.com** → log in met GitHub (Dave).
2. **New Project**. Twee opties:
   - **Git-koppeling (aanbevolen):** koppel de repo, entrypoint = `mcp-proxy/main.ts`. Elke push
     redeployt automatisch.
   - **Snel/handmatig:** installeer `deno` lokaal → `deployctl deploy --project=musette-mcp mcp-proxy/main.ts`.
3. Noteer de project-URL, bv. `https://musette-mcp.deno.dev`.
4. **Test de proxy vóór DNS** (functie moet al live zijn):
   ```bash
   curl -i -X POST https://musette-mcp.deno.dev/mcp \
     -H "content-type: application/json" \
     -H "accept: application/json, text/event-stream" \
     -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
   ```
   Verwacht: dezelfde respons als de Supabase-URL (lijst met 5 tools). Zo niet → eerst fixen.

## Stap 2 — Custom domain koppelen
1. In Deno Deploy: **Project → Settings → Domains → Add domain** → `mcp.musette.cc`.
2. Deno Deploy toont nu de exacte DNS-records die je moet zetten (meestal **één CNAME** of een
   A/AAAA + een verificatie-record). **Neem die over zoals getoond** — niet zelf verzinnen.

## Stap 3 — DNS zetten bij TransIP
1. TransIP → **Domein musette.cc → DNS-instellingen**.
2. **Bestaande `mcp`-record verwijderen/overschrijven.** (`mcp.musette.cc` resolvet nu naar
   TransIP-webhosting `80.69.67.40` — waarschijnlijk een wildcard `*` of een expliciet record.
   Een expliciet `mcp`-record wint van een wildcard.)
3. Voeg de record(s) uit stap 2 toe (de CNAME/A van Deno Deploy).
4. Wacht op propagatie (5-30 min). Deno Deploy provisioneert daarna **automatisch het TLS-cert**
   (Let's Encrypt) — wacht tot de domain-status in Deno Deploy "active/verified" is.

## Stap 4 — Verifiëren op de echte URL
```bash
curl -i https://mcp.musette.cc/mcp -X POST \
  -H "content-type: application/json" \
  -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ping","arguments":{}}}'
```
Verwacht: `"status":"pong"`. Geldig TLS-slotje, geen cert-warning.
Test ook in Claude: **Settings → Connectors → Add custom connector** → `https://mcp.musette.cc/mcp`
→ de 5 Musette-tools verschijnen.

---

## Stap 5 — De URL omklappen (PAS NA stap 4 groen)
Tot de nieuwe URL bewezen werkt, blijft overal de Supabase-URL staan (anders plakken mensen een
dode link). Zodra `https://mcp.musette.cc/mcp` pong geeft, vervang `https://ivjupvshgmvlrwtitoch
.supabase.co/functions/v1/mcp-server` → `https://mcp.musette.cc/mcp` op deze plekken:

- [ ] `src/pages/VerbindMetClaude.tsx` — `MUSETTE_URL` (**belangrijkste** — dit is wat bezoekers plakken)
- [ ] `src/pages/StravaKoppelenAanClaude.tsx` — `MUSETTE_MCP_URL` (staat op branch `seo/pillar-strava-koppelen-aan-claude`)
- [ ] `docs/mcp-public-repo/README.md` — het URL-blok (+ de regel "branded URL on the way" weghalen)
- [ ] `docs/mcp-public-repo/server.json` — `remotes[0].url` + `version` bumpen → nieuwe registry-publish
- [ ] `supabase/functions/mcp-server/index.ts` — alleen de comment op regel ~14 (de `websiteUrl`
      blijft de landingspagina; niet wijzigen)
- [ ] `docs/MCP_DE_SOIGNEUR_PLAN.md` — referentie bijwerken (optioneel)

> De proxy `UPSTREAM` in `main.ts` blíjft de Supabase-URL — dat is juist het doel van de proxy.
> Ik kan deze flip in één commit voor je doen zodra je zegt dat stap 4 groen is.

---

## Onderhoud / risico's
- **Single point of failure:** valt Deno Deploy uit, dan ligt `mcp.musette.cc` plat — maar de
  Supabase-URL blijft dan gewoon werken als fallback (en staat in de registry als `remotes`-backup
  kan je toevoegen).
- **Kosten:** Deno Deploy free tier = 1M requests/maand, ruim zat. TLS gratis.
- **Latency:** +1 hop (~10-30 ms), verwaarloosbaar; Deno Deploy is edge/anycast.
- **Streaming:** de proxy streamt SSE door (`duplex: "half"` + body pass-through) — MCP-transport
  blijft intact.
