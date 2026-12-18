# Source snapshots

history.json.gz contains a transformed sample of [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) structured data (CC0). Every row carries its QID and source URL. Coverage is limited by the selected classes, coordinate availability, English labels, query caps and upstream result order. Where multiple dates or coordinates exist, the first usable row is selected. A battle may have a separate curated entry. Regions are approximate modern map labels. A P361 link records membership in a larger event, not causation.

metrics.json.gz contains selected [World Bank World Development Indicators](https://databank.worldbank.org/source/world-development-indicators) observations, converted to ISO numeric codes, grouped by year and stored in the order below. Data accessed December 2026. [World Bank data terms](https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets). Attribution applies to historical inputs only. Elsewhen scenarios are independent illustrations.

- [Population](https://data.worldbank.org/indicator/SP.POP.TOTL)
- [GDP, current USD](https://data.worldbank.org/indicator/NY.GDP.MKTP.CD)
- [Life expectancy at birth](https://data.worldbank.org/indicator/SP.DYN.LE00.IN)
- [Urban population share](https://data.worldbank.org/indicator/SP.URB.TOTL.IN.ZS)

Use npm run ingest -- --extended --refresh to query both sources. Run node scripts/snapshots.js --pack after reviewing the generated public/data files to replace these archives. Existing local JSON wins over the compressed snapshots. Remove stale generated JSON to restore repository defaults.
