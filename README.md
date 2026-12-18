# Elsewhen

A React and Node.js alternate-history atlas. The bundled sample has 37 authored scenarios and 10,464 Wikidata records, plus four World Bank observation years. PostgreSQL, Docker and an OpenAI key are optional.

## Run

Use Node 22.12+ or Node 24.

```sh
npm ci
npm run build
npm start
```

Open [the atlas](http://127.0.0.1:3000). The prebuild script expands the committed data archives when local JSON is absent. No API call is needed to explore the sample. Run npm run dev for front-end development. Use npm start after rebuilding to enable the Node API.

## Try a branch

1. Start with Columbus reaching India. Run the simulation and open Compare. Inspect India in 2022 and change the GDP assumption.
2. Save the branch. Choose it from Saved, select Change another event and search for Plassey. Pick the 1757 battle and run the second scenario.
3. In Compare choose the saved branch as the reference. Use Change for a difference map. Click a country to inspect the five indicators. Changing the inspected country leaves the simulation target unchanged.
4. Select an optional political union to merge two modern reference polygons on the Political map. Use Play to step through four observation years. Double-click a map to zoom both.
5. Save again to keep both versions. Fork from an earlier change to revise a branch. Custom events, generated text and saved branches stay in local browser storage. Removing browser data removes these saves.

## Milestones and current limits

| Area | Implementation |
| --- | --- |
| M0 · Repository | Locked dependencies, GitHub Actions, Node HTTP server and React client |
| M1 · Storage | Optional PostgreSQL 16/PostGIS service, spatial index and typed relationship table. The browser reads snapshots independently. |
| M2 · Events | Cached Wikidata class queries split across historical periods for battles. P361 edges indicate membership in a larger event, not cause. |
| M3 · Maps and observations | Modern Natural Earth map units via world-atlas, 28 selectable historical snapshots requested on demand from [Historical Basemaps](https://github.com/aourednik/historical-basemaps), and World Bank indicators. Historic borders are approximate and require internet access. |
| M4 · Scenarios | Written and template timelines plus optional OpenAI structured responses. The user reviews proposed effects before applying them. |
| M5 · Overlays | Population, nominal GDP, life expectancy, urban share and derived GDP per person. Changes are computed from editable assumptions. |
| M6 · Comparison | Synchronized map pairs, saved or recorded reference, change map, selected political unions and playback. |
| M7 · Branching | Chronological event chains, saved branches, sensitivity controls and tests. |

### What the numbers mean

This is a sensitivity model. It is not fitted to causal data. Presets are fictional starting points, not historical estimates. Each change has a target and four incremental assumptions. At observation year Y the applied fraction is zero through the event year, grows linearly for 25 years and then stays at one. A chosen fraction also reaches each adjacent modern map unit once, without feedback. Population and GDP percentage changes compound. Life expectancy and urban share changes add, with values bounded to 0–130 years and 0–100%. Per-person GDP is recomputed. The preview multiplier varies the active branch only and is not saved.

Only 1960, 1980, 2000 and 2022 have observations. Missing data stays missing. Modern units stay fixed for comparisons. A political union changes only the displayed boundary and does not aggregate economic values. The app does not infer arbitrary new borders. All effects after 2022 remain unobserved. Shocks do not imply migration or resource conservation. Timelines for custom input use category templates until an AI request is made.

### Refresh the data

Read [source and attribution notes](snapshots/README.md). Run npm run ingest -- --refresh to requery the sources. Use --metrics-only or --events-only to refresh one dataset, or --quick to limit battle queries. Without --refresh the downloader reuses the local .cache directory. Completed files replace public/data individually. Rebuild after updating. The snapshot is a bounded sample with strong geographic and conflict biases, not all events since 1000. Live results and availability vary.

### Optional database

Create an untracked .env with POSTGRES_PASSWORD set to a unique local password. Run docker compose up -d --wait and npm run seed. The seed transaction upserts observations and events and rebuilds part-of edges. It retains previously ingested events. The following example finds events within 100 km of Paris.

```sql
SELECT year, title FROM historical_event
WHERE ST_DWithin(location::geography, ST_SetSRID(ST_Point(2.35,48.85),4326)::geography,100000)
ORDER BY year;
```

### Optional AI

Set OPENAI_API_KEY in .env locally, optionally set OPENAI_MODEL, then restart npm start. Never commit credentials. Explore with OpenAI submits the selected event, target, premise and up to five previous changes to your configured account. API usage can incur charges. The endpoint accepts only local JSON requests from the Node app. Review any suggestion before applying it. The development server requires additional authentication and quota controls before remote hosting.

### Checks

- npm test checks simulation arithmetic, chronology, ingestion validation and the AI interface with a stub.
- npm run check:db uses an in-memory PGlite/PostGIS instance to seed twice and run a distance query.
- After building, run CHROME_BIN=/path/to/chrome node scripts/check-browser.js to exercise comparisons and saved branches.
- GET /api/events?q=Kursk&offset=0&limit=50 queries the built catalog.

Featured historical references include the [Library of Congress](https://loc.gov/exhibits/exploring-the-early-americas/columbus-and-the-taino.html), [USHMM](https://encyclopedia.ushmm.org/content/en/timeline-event/holocaust/1942-1945/german-forces-surrender-to-the-allies) and [Museu di a Corsica](https://www.museudiacorsica.corsica/wp-content/uploads/2021/03/58882e039502eba5aa1f3b9d24cefa68.pdf#page=45). Paintings are generated illustrations.
