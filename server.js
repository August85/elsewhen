import { propose } from "./ai.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { events } from "./events.js";
const history = JSON.parse(await readFile("dist/data/history.json", "utf8"));
const records = [...events, ...history];
const root = resolve("dist"),
  port = Number(process.env.PORT || 3000);
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".json": "application/json",
};
let last = 0;
createServer(async (req, res) => {
  const send = (code, value) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/api/events") {
      const params = new URL(req.url, "http://localhost").searchParams;
      const q = (params.get("q") || "").toLowerCase();
      const offset = Math.max(0, Number(params.get("offset")) || 0);
      const limit = Math.min(
        500,
        Math.max(1, Number(params.get("limit")) || 50),
      );
      const matches = records.filter((e) =>
        [e.title, e.place, e.year, e.id].join(" ").toLowerCase().includes(q),
      );
      return send(200, {
        total: matches.length,
        offset,
        items: matches.slice(offset, offset + limit),
      });
    }
    if (path === "/api/ai") {
      if (!process.env.OPENAI_API_KEY)
        return send(503, {
          error: "Configure OPENAI_API_KEY in the Node server environment.",
        });
      if (
        req.method !== "POST" ||
        !["localhost", "127.0.0.1"].some(
          (h) =>
            req.headers.origin === "http://" + h + ":" + port &&
            req.headers.host === h + ":" + port,
        ) ||
        req.headers["content-type"] !== "application/json"
      )
        return send(403, { error: "Use the local Node app." });
      if (Date.now() - last < 5000)
        return send(429, { error: "Wait five seconds between requests." });
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8000)
          return send(413, { error: "Request too large" });
      }
      const {
        title,
        year,
        fact,
        premise,
        prior = [],
        country,
      } = JSON.parse(body);
      if (
        ![title, fact, premise].every(
          (v) => typeof v === "string" && v.length > 0 && v.length <= 600,
        ) ||
        !Number.isInteger(year)
      )
        return send(400, { error: "Invalid scenario" });
      if (
        !Array.isArray(prior) ||
        prior.length > 5 ||
        !prior.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            Number.isInteger(p[0]) &&
            typeof p[1] === "string" &&
            p[1].length <= 600,
        ) ||
        typeof country !== "string" ||
        !country ||
        country.length > 90
      )
        return send(400, {
          error: "Check the target country and earlier changes.",
        });
      last = Date.now();
      try {
        return send(
          200,
          await propose({ title, year, fact, premise, prior, country }),
        );
      } catch {
        return send(502, {
          error:
            "OpenAI response unavailable or invalid. Check the model, credentials and quota.",
        });
      }
    }
    const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!file.startsWith(root + "/") || !mime[extname(file)])
      return send(404, { error: "Missing file" });
    const bytes = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[extname(file)] });
    res.end(bytes);
  } catch {
    send(req.method === "POST" ? 502 : 404, { error: "Request unavailable" });
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Elsewhen http://127.0.0.1:" + port),
);
