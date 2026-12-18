import pg from "pg";
import { seed } from "./load.js";
const client = new pg.Client({
  host: "127.0.0.1",
  database: "elsewhen",
  user: "elsewhen",
  password: process.env.POSTGRES_PASSWORD,
});
await client.connect();
try {
  await seed(client);
} finally {
  await client.end();
}
