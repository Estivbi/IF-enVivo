# FOCOS

Fires around the world, detected automatically from satellite data (NASA FIRMS/VIIRS). No hand-kept fire lists.

*Versión en español: [README.es.md](./README.es.md)*

**Not an official alert. In an emergency, call 112 in the EU or your local emergency number.**

## Open agentic website: "Is there a fire nearby?"

Live: https://focosif.vercel.app/agentes

Type any city or town in the world, or share your location, and see the nearest detected fires and how old the data is.

### How it works

| Part | What it does |
| --- | --- |
| `guia` agent | Talks to the visitor, in their language |
| `analista` agent | Reads the fire data |
| `check_fires` site action | Computes distance and data age in code, not in the model |

- The agents run in your browser. The site pays for the default model, so no key is needed.
- You can use your own key instead, in the model settings.
- For the assistant, your location is rounded to about 10 km first.
- The assistant never picks a place you did not ask about. If several places share the name, it asks which one.

Network: [`focos.hocon`](./public/agentes/focos.hocon). Manifest: [`agent-manifest.json`](./public/agentes/agent-manifest.json).

### Try it (testing instructions)

1. Open https://focosif.vercel.app/agentes
2. Type a place, such as *Perth, Australia*, and press the check button. No key needed. The page follows your browser language (English or Spanish).
3. Ask the assistant: *Is there a fire near Valencia?* No key needed. There are several, so it asks which one you mean.

If there are no active fires that day, tick "Include fires already out".

## Run it locally

```bash
npm install
cp .env.example .env.local   # FIRMS_MAP_KEY, DATABASE_URL, NOMINATIM_USER_AGENT, CRON_SECRET
npm run db:push
npm run dev
```

Checks: `npm test`, `npm run lint`.

## Stack

Next.js 15, TypeScript, Tailwind, MapLibre GL, Drizzle, Neon Postgres, Vercel. A GitHub Actions job ingests new satellite data every 20 minutes.

## Public API

- `GET /api/fires` (`?status=active|all`): GeoJSON of fire events in Spain
  - `?bbox=west,south,east,north`: fires in any area of the world (up to 1,000, strongest first)
  - `?near=lon,lat`: the 50 nearest fires. At most one decimal, so nobody sends an exact position
- `GET /api/places?q=`: places of the world by name
  - `&resolve=1`: one place for a name or id, or the candidates if it is ambiguous
- `GET /api/fires/:id/points`: raw detections of one fire

CORS is open and requests are rate limited.

## Data limits

Satellite detections arrive 1 to 3 hours late and can be missed under dense cloud or smoke. A fire is only "active" or "past": no severity levels or predictions.

## Credits

The browser runtime in `public/agentes/runtime/` is an unmodified copy from the `agentify-website` skill of [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), based on nsdeploy (Apache 2.0, see its `LICENSE.txt`). Fire data: NASA FIRMS. Geocoding: OpenStreetMap Nominatim. Places: [GeoNames](https://www.geonames.org) (CC BY 4.0).
