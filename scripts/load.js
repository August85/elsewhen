import { readFile } from "node:fs/promises";
import { events } from "../events.js";
const read = (file) => readFile(file, "utf8");
export async function seed(client) {
  const collection = [
    ...events,
    ...JSON.parse(await read("public/data/history.json")),
  ];
  const metrics = JSON.parse(await read("public/data/metrics.json"));
  try {
    await client.query("BEGIN");
    for (const sql of (await read("schema.sql"))
      .split(";")
      .filter((s) => s.trim()))
      await client.query(sql);
    await client.query(
      `INSERT INTO historical_event SELECT d->>'id',(d->>'year')::int,d->>'title',ST_SetSRID(ST_Point((d->>'x')::float,(d->>'y')::float),4326),d FROM jsonb_array_elements($1::jsonb) d
 ON CONFLICT(id) DO UPDATE SET year=excluded.year,title=excluded.title,location=excluded.location,document=excluded.document`,
      [JSON.stringify(collection)],
    );
    await client.query("DELETE FROM event_edge WHERE predicate='wdt:P361'");
    await client.query(
      "INSERT INTO event_edge SELECT id,'wdt:P361',document->>'part' FROM historical_event WHERE document->>'part' IS NOT NULL",
    );
    for (const [year, data] of Object.entries(metrics))
      await client.query(
        `INSERT INTO baseline SELECT key,$1,(value->>0)::bigint,(value->>1)::float,(value->>2)::real,(value->>3)::real FROM jsonb_each($2::jsonb) ON CONFLICT(country,year) DO UPDATE SET population=excluded.population,gdp_usd=excluded.gdp_usd,life_expectancy=excluded.life_expectancy,urban_percent=excluded.urban_percent`,
        [year, JSON.stringify(data)],
      );
    await client.query("COMMIT");
    console.log("Seeded", collection.length, "events");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}
