# Elsewhen

Explore alternate timelines on a world map. This GitHub edition has 37 curated events, optional Wikidata and World Bank imports, a local OpenAI endpoint, and an optional PostGIS database. It is separate from the earlier hosted prototype.

## Run locally

Install Node 22.12+ or 24. From this directory run

```sh
npm install
npm test
npm run ingest
npm run build
npm start
```

Open http://127.0.0.1:3000. The ingest step needs internet access and takes time. Skip it for curated events only. Use npm run dev for front-end development. OpenAI requires the Node server on port 3000. Rebuild after updating data.

## Data and interpretation

- Atlas uses modern reference borders and approximate event points. Double-click to zoom. Markers are thinned at low zoom. Search covers the entire filtered set. Added events and saved scenarios stay in browser storage.
- Borders loads dated snapshots on demand from [Historical Basemaps by A. Ourednik and contributors](https://github.com/aourednik/historical-basemaps). They are approximate historical reconstructions. They do not change in response to a fictional premise.
- Compare shows two synchronized country maps for one year. Select a country and edit the four assumptions to test a different world. The first three curated scenarios provide illustrative starting values. Other events start at zero. Percentage changes apply to population and nominal GDP. Years and percentage points apply to life expectancy and urban share. GDP per person is recomputed. There is no effect at or before the year of divergence. These controls are sensitivity tests, not causal estimates. Missing data stays missing. No cross-border spillovers or inflation adjustment.
- The first three scenarios use historical accounts from the [Library of Congress](https://loc.gov/exhibits/exploring-the-early-americas/columbus-and-the-taino.html), [USHMM](https://encyclopedia.ushmm.org/content/en/timeline-event/holocaust/1942-1945/german-forces-surrender-to-the-allies) and [Museu di a Corsica](https://www.museudiacorsica.corsica/wp-content/uploads/2021/03/58882e039502eba5aa1f3b9d24cefa68.pdf#page=45). Alternate outcomes are fiction. Artwork is generated.

## Refresh sources

- npm run ingest -- --events-only queries [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access) (CC0) for a bounded selection of eight classes with coordinates and dates since 1000. P585 or P580 supplies the date. The first usable row per QID wins. Data is biased toward conflicts and disasters. Duplicates across different QIDs and curated entries are possible. P361 means part of and does not imply causality. Regions use Natural Earth modern polygons through world-atlas. Small islands may be unassigned.
- npm run ingest -- --metrics-only imports [World Bank World Development Indicators](https://databank.worldbank.org/source/world-development-indicators) for 1960, 1980, 2000 and 2022. Series are SP.POP.TOTL, NY.GDP.MKTP.CD, SP.DYN.LE00.IN and SP.URB.TOTL.IN.ZS. Check underlying indicator terms before redistribution. Upstream results can change or be rate limited.
- Generated JSON stays in public/data and is ignored by Git. Each completed file replaces its previous version. Rerun individual imports if an upstream query fails.

## Optional PostgreSQL and PostGIS

Create an untracked .env with POSTGRES_PASSWORD set to a unique local password. Run docker compose up -d --wait followed by npm run seed after both imports. The seed transaction upserts events and country observations and rebuilds part-of edges. Missing upstream records from earlier runs are retained. The UI reads the JSON snapshots independently. Example query for events within 100 km of Paris

```sql
SELECT year, title FROM historical_event
WHERE ST_DWithin(location::geography, ST_SetSRID(ST_Point(2.35,48.85),4326)::geography,100000)
ORDER BY year;
```

## Optional AI

Put OPENAI_API_KEY in .env locally, optionally set OPENAI_MODEL, then restart npm start. Never commit credentials. After running a scenario select Explore with OpenAI. Only this action requests a paid narrative. The server sends event title, year, description and premise to OpenAI. The response does not control numerical assumptions. The loopback server is intended for a single local user. Add authentication and budget controls before hosting it remotely.
