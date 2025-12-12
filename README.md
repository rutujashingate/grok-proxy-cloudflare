# Groq Palette Proxy (Cloudflare Worker)

Cloudflare Worker that proxies palette generation requests to the Groq Chat Completions API so the client never sees your API key.

## Quick start
- Install Wrangler: `npm install -g wrangler`
- Set your secret: `wrangler secret put GROQ_API_KEY`
- Optional: change the model in `wrangler.toml` via `MODEL`.
- Dev: `wrangler dev`
- Deploy: `wrangler deploy`

## Endpoint
- `POST /palette`
  - Body: `{"prompt":"modern fintech dashboard"}` (JSON)
  - Returns: `{"palette":{...},"usage":{...}}`
  - CORS: `*` allowed for simple usage; tighten if needed.

Example request:
```bash
curl -X POST "http://localhost:8787/palette" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"calm healthcare mobile app"}'
```

## Notes
- The Groq API key stays in the worker secret; do not embed it in clients.
- The worker enforces a 30s timeout and validates the palette JSON coming back from Groq.
- Adjust response handling in `src/worker.ts` if you want to return the raw Groq payload.
