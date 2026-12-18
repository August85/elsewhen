import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { gzipSync, gunzipSync } from "node:zlib";
await mkdir("public/data", { recursive: true });
for (const name of ["metrics", "history"]) {
  const file = "public/data/" + name + ".json",
    packed = "snapshots/" + name + ".json.gz";
  if (process.argv.includes("--pack")) {
    const source = await readFile(file);
    JSON.parse(source.toString());
    await writeFile(packed, gzipSync(source, { level: 9 }));
  } else {
    try {
      await access(file);
    } catch {
      await writeFile(file, gunzipSync(await readFile(packed)));
    }
  }
}
