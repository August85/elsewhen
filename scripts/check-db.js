import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { seed } from "./load.js";
import assert from "node:assert/strict";
const db = new PGlite({ extensions: { postgis } });
try {
  const counts = async () =>
    (
      await db.query(
        "select (select count(*) from historical_event) events,(select count(*) from event_edge) edges,(select count(*) from baseline) observations",
      )
    ).rows[0];
  await seed(db);
  const first = await counts();
  console.log(first);
  assert.ok(first.events > 37 && first.edges > 0 && first.observations > 0);
  await seed(db);
  assert.deepEqual(await counts(), first);
  const nearby = await db.query(
    "SELECT title FROM historical_event WHERE ST_DWithin(location::geography, ST_SetSRID(ST_Point(13.4,52.5),4326)::geography,5000)",
  );
  assert.ok(nearby.rows.some((r) => r.title.includes("Surrender")));
} finally {
  await db.close();
}
