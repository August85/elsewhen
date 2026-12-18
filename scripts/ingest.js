import { events as curated } from "../events.js";
import { mkdir, writeFile, rename, readFile } from "node:fs/promises";
import { normalize } from "../model.js";
import iso from "i18n-iso-countries";
import nations from "world-countries";
import topo from "world-atlas/countries-110m.json" with { type: "json" };
import { feature } from "topojson-client";
import { geoContains } from "d3-geo";
const countries = feature(topo, topo.objects.countries).features;
const path = "public/data/";
await mkdir(path, { recursive: true });
await mkdir(".cache", { recursive: true });
async function retrieve(url, key) {
  const cache = ".cache/" + key;
  if (!process.argv.includes("--refresh")) {
    try {
      return JSON.parse(await readFile(cache, "utf8"));
    } catch {}
  }
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 1100 * (i + 1)));
    const res = await fetch(url, {
      signal: AbortSignal.timeout(90000),
      headers: {
        "User-Agent": "Elsewhen/0.2 (https://github.com/August85/elsewhen)",
      },
    });
    if (res.ok) {
      const payload = await res.json();
      await writeFile(cache, JSON.stringify(payload));
      return payload;
    }
    if (![429, 502, 503, 504].includes(res.status))
      throw Error("Upstream " + res.status);
    await new Promise((r) =>
      setTimeout(
        r,
        1000 * Math.max(10, Number(res.headers.get("retry-after")) || 10),
      ),
    );
  }
  throw Error("Upstream unavailable");
}
async function save(name, data) {
  const file = path + name + ".json";
  await writeFile(file + ".tmp", JSON.stringify(data));
  await rename(file + ".tmp", file);
}
const series = [
  "SP.POP.TOTL",
  "NY.GDP.MKTP.CD",
  "SP.DYN.LE00.IN",
  "SP.URB.TOTL.IN.ZS",
];
const metrics = {};
if (!process.argv.includes("--events-only")) {
  for (const year of [1960, 1980, 2000, 2022]) {
    const out = (metrics[year] = {});
    for (const [i, code] of series.entries()) {
      const [meta, rows] = await retrieve(
        "https://api.worldbank.org/v2/country/all/indicator/" +
          code +
          "?format=json&date=" +
          year +
          "&per_page=400",
        code + year,
      );
      if (
        meta.pages !== 1 ||
        !rows.length ||
        rows.some((r) => +r.date !== year || r.indicator.id !== code)
      )
        throw Error(code);
      for (const r of rows) {
        const id = iso.alpha3ToNumeric(r.countryiso3code);
        if (!id) continue;
        out[id] ??= [null, null, null, null];
        out[id][i] = r.value;
      }
    }
    console.log(year, Object.keys(out).length, "economies");
  }
  await save("metrics", metrics);
}
if (!process.argv.includes("--metrics-only")) {
  const events = new Map();
  const classes = {
    Q178561: "Conflict",
    Q188055: "Conflict",
    Q7944: "Environment",
    Q40231: "Politics",
    Q124757: "Politics",
    Q8065: "Environment",
    Q13418847: "Culture",
    Q8465: "Conflict",
    Q168983: "Environment",
    Q13406554: "Culture",
    Q188686: "Conflict",
    Q3199915: "Conflict",
    Q752783: "Science",
    Q209715: "Politics",
    Q35140: "Culture",
  };
  const slices = [
    1000, 1400, 1600, 1750, 1800, 1850, 1900, 1914, 1939, 1946, 1970, 1990,
    2010, 2027,
  ];
  for (const [group, type] of Object.entries(classes)) {
    const bounds =
      group === "Q178561" && !process.argv.includes("--quick")
        ? slices
        : [1000, 2027];
    for (const [idx, from] of bounds.slice(0, -1).entries()) {
      const until = bounds[idx + 1];
      const key = bounds.length === 2 ? group : group + "-" + from;

      const query =
        "SELECT ?event ?date ?coord ?eventLabel ?eventDescription ?countryLabel ?part WHERE { ?event wdt:P31 wd:" +
        group +
        "; wdt:P585|wdt:P580 ?date; wdt:P625 ?coord . FILTER(YEAR(?date)>=" +
        from +
        " && YEAR(?date)<" +
        until +
        ') OPTIONAL {?event wdt:P17 ?country} OPTIONAL {?event wdt:P361 ?part} SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } LIMIT ' +
        (group === "Q178561" ? 5000 : 1200);
      const data = await retrieve(
        "https://query.wikidata.org/sparql?" +
          new URLSearchParams({ query, format: "json" }),
        key,
      );
      for (const row of data.results.bindings) {
        const e = normalize(row, type);
        if (
          !e ||
          events.has(e.id) ||
          curated.some(
            (m) =>
              m.year === e.year &&
              m.title.toLowerCase() === e.title.toLowerCase(),
          )
        )
          continue;
        const c = countries.find((t) => geoContains(t, [e.x, e.y]));
        const n = c?.id ? nations.find((t) => t.ccn3 === c.id) : null;
        e.country = c?.id;
        e.region =
          n?.region === "Americas"
            ? n.subregion === "South America"
              ? "South America"
              : "North America"
            : n?.region || "Unassigned";
        events.set(e.id, e);
      }
      console.log(key, events.size, "unique events so far");
    }
  }
  if (!events.size) throw Error("No qualifying events");
  await save("history", [...events.values()]);
}
