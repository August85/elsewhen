import Compare from "./Compare.jsx";
import { defaults, branch } from "./simulation.js";
import React, { useEffect, useState as use, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { geoPath, geoEquirectangular, geoContains, geoIdentity } from "d3-geo";
import { feature } from "topojson-client";
import topo from "world-atlas/countries-110m.json";
import { events, types, regions } from "./events.js";
import { timeline } from "./model.js";
import "./style.css";

const project = geoEquirectangular()
  .scale(480 / Math.PI)
  .translate([480, 240]);
const path = geoPath(project);
const countries = feature(topo, topo.objects.countries).features.filter(
  (c) => c.id,
);
countries.forEach((c) => (c.shape = path(c)));
const years = [
  1000, 1100, 1200, 1279, 1300, 1400, 1492, 1500, 1530, 1600, 1650, 1700, 1715,
  1783, 1800, 1815, 1878, 1880, 1900, 1914, 1920, 1930, 1938, 1945, 1960, 1994,
  2000, 2010,
];

const local = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k)) || [];
  } catch {
    return [];
  }
};
function persist(k, a) {
  try {
    localStorage.setItem(k, JSON.stringify(a));
  } catch {
    alert("Browser storage unavailable");
  }
}
function Drawer({ close, children }) {
  return (
    <div className="veil" onClick={close}>
      <div
        className="dialog"
        role="dialog"
        onClick={(a) => a.stopPropagation()}
      >
        <button className="close" onClick={close}>
          Close ×
        </button>
        {children}
      </div>
    </div>
  );
}
function Borders({ year }) {
  const [shapes, set] = use(null);
  useEffect(() => {
    const ctrl = new AbortController();
    const p = geoPath(
      geoIdentity()
        .reflectY(true)
        .scale(960 / 360)
        .translate([480, 240]),
    );
    set(null);
    fetch(
      "https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/world_" +
        year +
        ".geojson",
      { signal: ctrl.signal },
    )
      .then((r) => r.json())
      .then((d) => set(d.features.map((c) => [p(c), c.properties.NAME])))
      .catch(() => {
        if (!ctrl.signal.aborted) set([]);
      });
    return () => ctrl.abort();
  }, [year]);
  return (
    <>
      {shapes?.length ? (
        shapes.map(([d, name], i) => (
          <path
            key={i}
            d={d}
            fill={"hsl(" + ((i * 137) % 360) + " 25% 42%)"}
            stroke="#101e23"
            strokeWidth=".5"
          >
            <title>{name}</title>
          </path>
        ))
      ) : (
        <text x="480" y="220" fill="white" textAnchor="middle">
          {shapes ? "Snapshot unavailable" : "Loading historical geography…"}
        </text>
      )}
    </>
  );
}
function Narrative({ e, premise, prior, ai, setAI, apply, country }) {
  const [answer, set] = use("");
  const union = countries.find(
    (c) => c.id === ai?.union && c.properties.name !== country,
  );
  const active = React.useRef(true);
  useEffect(
    () => () => {
      active.current = false;
    },
    [],
  );
  async function ask() {
    set("Generating…");
    try {
      const r = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: e.title,
          fact: e.fact,
          country,
          year: e.year,
          premise,
          prior: prior.slice(-5).map((p) => [p.year, p.premise]),
        }),
      });
      const d = await r.json();
      if (!active.current) return;
      if (d.text) {
        setAI(d);
        set("");
      } else set(d.error);
    } catch {
      set("Use npm start with the Node server and a configured API key.");
    }
  }
  return (
    <>
      <button onClick={ask} disabled={answer === "Generating…"}>
        Explore with OpenAI ↗
      </button>
      <p>
        Optional paid request. Sends the event, target, premise and up to five
        prior changes to OpenAI.
      </p>
      <div style={{ whiteSpace: "pre-wrap" }}>{answer || ai?.text}</div>
      {ai && (
        <>
          <p>{ai.reason}</p>
          <button onClick={() => apply(ai.delta, union?.id)}>
            Apply AI assumptions · {ai.delta.join(" / ")}
          </button>
          <p>
            Population %, GDP %, life expectancy in years, urban percentage
            points. These are hypothetical.{" "}
            {union && "Proposed union with " + union.properties.name + "."}
          </p>
        </>
      )}
    </>
  );
}
function App() {
  const drag = React.useRef(null);

  const [prior, setPrior] = use([]),
    [spill, setSpill] = use(10),
    [partner, setPartner] = use(""),
    [adding, extend] = use(false);
  const [ai, setAI] = use(null);
  const [catalog, filter] = use("All");

  const [extra, add] = use(local("extra")),
    [books, save] = use(local("timelines")),
    [e, select] = use(events[0]),
    [view, setView] = use("Atlas"),
    [index, choose] = use(0),
    [custom, write] = use(""),
    [run, start] = use(false);
  const [history, load] = use([]),
    [data, setData] = use({}),
    [metric, setMetric] = use(0),
    [year, setYear] = use(2022),
    [era, setEra] = use(1492),
    [focus, target] = use("356"),
    [delta, adjust] = use(defaults(events[0], 0));
  const [q, query] = use(""),
    [region, area] = use(""),
    [type, kind] = use(""),
    [low, min] = use(1000),
    [high, max] = use(2026),
    [modal, show] = use(""),
    [limit, more] = use(60),
    [zoom, scale] = use(1),
    [center, pan] = use([480, 240]);
  useEffect(() => {
    for (const [file, set] of [
      ["history", load],
      ["metrics", setData],
    ])
      fetch("/data/" + file + ".json")
        .then((r) => r.json())
        .then(set)
        .catch(() => {});
  }, []);
  const all = useMemo(
    () => [...events, ...extra, ...history].sort((a, b) => a.year - b.year),
    [history, extra],
  );
  const list = useMemo(
    () =>
      all.filter(
        (m) =>
          (catalog === "All" ||
            (catalog === "Curated" && typeof m.id === "number") ||
            (catalog === "Wikidata" && m.source)) &&
          (!adding ||
            (m.year >= e.year &&
              m.id !== e.id &&
              !prior.some((p) => p.id === m.id))) &&
          m.year >= low &&
          m.year <= high &&
          (!type || m.type === type) &&
          (!region || m.region === region) &&
          [m.title, m.year, m.place, m.fact, m.id]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
      ),
    [all, q, type, region, low, high, catalog, adding, prior, e],
  );
  const related = useMemo(
    () =>
      e.part
        ? history
            .filter((m) => m.part === e.part && m.id !== e.id)
            .sort(
              (a, b) => Math.abs(a.year - e.year) - Math.abs(b.year - e.year),
            )
        : [],
    [e, history],
  );
  const choice = e.options[index] || [custom.trim()];
  const step = {
    id: e.id,
    title: e.title,
    year: e.year,
    premise: choice[0],
    focus,
    delta,
    spill,
    partner,
    index,
    custom,
    ai,
  };
  const chain = [...prior, step];
  function reset() {
    area("");
    kind("");
    min(1000);
    max(2026);
    query("");
    more(60);
    filter("All");
  }
  function append() {
    reset();
    extend(true);
    show("Find");
  }
  function restore(steps) {
    const s = steps.at(-1);
    const event = all.find((m) => m.id === s.id);
    if (!event) return;
    reset();
    pick(event, false);
    setPrior(steps.slice(0, -1));
    choose(s.index);
    write(s.custom);
    target(s.focus);
    adjust(s.delta);
    setPartner(s.partner || "");
    setSpill(s.spill ?? 10);
    setAI(s.ai || null);
    start(true);
    setView("Compare");
  }
  function pick(m, keep = adding) {
    if (!m) return;
    if (keep) {
      setPrior(branch(prior, step));
      reset();
    } else setPrior([]);
    extend(false);
    setSpill(10);
    setPartner("");
    setAI(null);
    select(m);
    choose(0);
    write("");
    start(false);
    show("");
    setView("Atlas");
    scale(1);
    pan([480, 240]);
    const country = countries.find((c) => geoContains(c, [m.x, m.y]));
    target(["356", "276", "250"][m.id] || country?.id || "");
    adjust(defaults(m, 0));
    setEra(years.filter((y) => y <= m.year).at(-1));
  }
  function bookmark() {
    const updated = [
      {
        id: e.id,
        index,
        custom,
        focus,
        delta,
        year,
        metric,
        title: choice[0],
        chain,
        key: crypto.randomUUID(),
      },
      ...books,
    ];
    persist("timelines", updated);
    save(updated);
    show("Saved");
  }
  function changeChoice(i) {
    choose(i);
    start(false);
    adjust(defaults(e, i));
    setAI(null);
    setPartner("");
  }
  function form(a) {
    a.preventDefault();
    const m = Object.fromEntries(new FormData(a.target));
    const event = {
      ...m,
      id: "local-" + Date.now(),
      year: +m.year,
      x: +m.x,
      y: +m.y,
      options: [[m.premise, m.first, m.later]],
    };
    const updated = [...extra, event];
    persist("extra", updated);
    add(updated);
    reset();
    pick(event);
  }
  const visible = useMemo(() => {
    const cells = new Map();
    for (const m of [...list].sort(
      (a, b) =>
        Number(typeof a.id === "string") - Number(typeof b.id === "string"),
    )) {
      const [x, y] = project([m.x, m.y]),
        cell = Math.round((x * zoom) / 16) + "-" + Math.round((y * zoom) / 16);
      if (!cells.has(cell) || m === e) cells.set(cell, m);
    }
    return [...cells.values()].sort(
      (a, b) => Number(a === e) - Number(b === e),
    );
  }, [list, e, zoom]);
  function chart() {
    return (
      <svg
        className="map"
        onPointerDown={(a) => {
          if (a.target.tagName === "circle" || zoom === 1) return;
          a.currentTarget.setPointerCapture(a.pointerId);
          drag.current = {
            x: a.clientX,
            y: a.clientY,
            center,
            scale: a.currentTarget.getScreenCTM().a,
          };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(a) => {
          const d = drag.current;
          if (d)
            pan([
              Math.max(
                0,
                Math.min(960, d.center[0] - (a.clientX - d.x) / d.scale),
              ),
              Math.max(
                0,
                Math.min(480, d.center[1] - (a.clientY - d.y) / d.scale),
              ),
            ]);
        }}
        style={{ touchAction: zoom > 1 ? "none" : "pan-y" }}
        viewBox={[
          center[0] - 480 / zoom,
          center[1] - 240 / zoom,
          960 / zoom,
          480 / zoom,
        ].join(" ")}
        onDoubleClick={(a) => {
          const p = new DOMPoint(a.clientX, a.clientY).matrixTransform(
            a.currentTarget.getScreenCTM().inverse(),
          );
          pan([p.x, p.y]);
          scale(Math.min(10, zoom * 2));
        }}
      >
        {view === "Borders" ? (
          <Borders year={era} />
        ) : (
          countries.map((c) => {
            return (
              <path
                key={c.id}
                d={c.shape}
                fill="#a58d67"
                stroke="#132632"
                strokeWidth={0.5 / zoom}
              >
                <title>{c.properties.name}</title>
              </path>
            );
          })
        )}
        {view === "Atlas" && e.id === 0 && list.includes(e) && index === 0 && (
          <path
            d={
              run
                ? "M461 141 Q370 243 473 275 Q547 413 626 276 L682 210"
                : "M461 141 Q395 190 281 176"
            }
            stroke="#ffe5a8"
            fill="none"
            strokeWidth={1.7 / zoom}
            strokeDasharray="5 4"
            pointerEvents="none"
          />
        )}
        {view === "Atlas" &&
          visible.map((m) => {
            const [x, y] = project([m.x, m.y]);
            return (
              <circle
                key={m.id}
                cx={x}
                cy={y}
                r={(m === e ? 8 : typeof m.id === "number" ? 4.8 : 2.9) / zoom}
                fill={m === e ? "#ff9033" : "#ffdd8f"}
                stroke={m === e ? "#fff" : "#684b28"}
                strokeWidth={1 / zoom}
                onClick={() => pick(m)}
              >
                <title>
                  {m.year} · {m.title}
                </title>
              </circle>
            );
          })}
      </svg>
    );
  }
  return (
    <>
      <header>
        <strong>✧ Elsewhen</strong>
        {["Atlas", "Borders", "Compare"].map((v) => (
          <button
            key={v}
            className={v === view ? "on" : ""}
            onClick={() => setView(v)}
          >
            {v}
          </button>
        ))}
        <button onClick={() => show("Saved")}>Saved ({books.length})</button>
      </header>
      {view === "Compare" ? (
        <Compare
          {...{
            chain,
            books,
            data,
            metric,
            setMetric,
            year,
            setYear,
            focus,
            target,
            delta,
            adjust,
            spill,
            setSpill,
            partner,
            setPartner,
          }}
          onSave={bookmark}
          onBranch={append}
          onEdit={(i) => restore(chain.slice(0, i + 1))}
        />
      ) : (
        <main>
          <section>
            <div className="bar">
              <button onClick={() => show("Find")}>
                Search {list.length.toLocaleString()} events
              </button>
              <select
                aria-label="Collection"
                value={catalog}
                onChange={(a) => filter(a.target.value)}
              >
                {["All", "Curated", "Wikidata"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <select
                aria-label="Region"
                value={region}
                onChange={(a) => area(a.target.value)}
              >
                <option value="">All regions</option>
                {[...regions, "Unassigned"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <select
                aria-label="Category"
                value={type}
                onChange={(a) => kind(a.target.value)}
              >
                <option value="">All categories</option>
                {types.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <button onClick={() => show("Add")}>+ Event</button>
              <button onClick={reset}>Clear</button>
            </div>
            <div className="center">
              {view === "Borders" && (
                <div className="bar">
                  <select
                    aria-label="Border snapshot"
                    value={era}
                    onChange={(a) => setEra(+a.target.value)}
                  >
                    {years.map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href="https://github.com/aourednik/historical-basemaps"
                  >
                    Approximate historical snapshots · A. Ourednik ↗
                  </a>
                </div>
              )}
              {chart()}
              {view === "Atlas" && (
                <p>
                  {history.length.toLocaleString()} Wikidata events ·{" "}
                  {events.length} curated · Modern borders. Zoom for more
                  points. Search for overlapping events.
                </p>
              )}
              <div className="bar">
                <button
                  onClick={() => {
                    scale(1);
                    pan([480, 240]);
                  }}
                >
                  Reset map
                </button>
                <button
                  onClick={() => {
                    pan(project([e.x, e.y]));
                    scale(Math.min(zoom * 2, 10));
                  }}
                >
                  Zoom to event +
                </button>
                <button onClick={() => scale(Math.max(1, zoom / 2))}>−</button>
              </div>
            </div>
            <footer>
              <div className="bar">
                From{" "}
                <input
                  type="number"
                  value={low}
                  min="1000"
                  max="2026"
                  onChange={(a) => min(+a.target.value)}
                />{" "}
                to{" "}
                <input
                  type="number"
                  value={high}
                  min="1000"
                  max="2026"
                  onChange={(a) => max(+a.target.value)}
                />
                <button
                  disabled={!list.length}
                  onClick={() =>
                    pick(list[Math.floor(Math.random() * list.length)])
                  }
                >
                  Surprise me
                </button>
              </div>
              <input
                aria-label="Nearest event"
                type="range"
                min="1000"
                max="2026"
                value={e.year}
                disabled={!list.length}
                onChange={(a) =>
                  pick(
                    list.reduce((p, m) =>
                      Math.abs(m.year - a.target.value) <
                      Math.abs(p.year - a.target.value)
                        ? m
                        : p,
                    ),
                  )
                }
              />
              <div className="bar">
                <span>1000</span>
                <strong>{e.year}</strong>
                <span>2026</span>
              </div>
            </footer>
          </section>
          <aside key={e.id + String(run)}>
            <div
              className="scene"
              style={{
                backgroundPosition:
                  ["left top", "right top", "left bottom"][e.id] ||
                  "right bottom",
              }}
            />
            <article>
              <small>
                {e.year} · {e.type} · {e.place}
              </small>
              <h1>{e.title}</h1>
              <p>{e.fact}</p>
              {e.source && (
                <a href={e.source} target="_blank" rel="noreferrer">
                  Wikidata · {e.id} ↗
                </a>
              )}
              {!run && related.length > 0 && (
                <details>
                  <summary>{related.length} related events</summary>
                  <p>
                    Same Wikidata parent · nearest in time. This is not a causal
                    link.
                  </p>
                  {related.slice(0, 8).map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        reset();
                        pick(m);
                      }}
                    >
                      {m.year} · {m.title}
                    </button>
                  ))}
                </details>
              )}
              {run ? (
                <>
                  <button onClick={() => start(false)}>← Edit premise</button>
                  <h2>Speculative timeline</h2>
                  {prior.map((s) => (
                    <div className="step" key={s.id}>
                      <b>{s.year} · Earlier change</b>
                      <p>{s.premise}</p>
                    </div>
                  ))}
                  {timeline(e, choice).map(([y, t]) => (
                    <div className="step" key={y}>
                      <b>{y}</b>
                      <p>{t}</p>
                    </div>
                  ))}
                  <button
                    className="primary"
                    onClick={() => setView("Compare")}
                  >
                    Compare indicators →
                  </button>
                  <button onClick={append} disabled={!focus}>
                    + Change another event
                  </button>
                  <button onClick={bookmark}>Save timeline</button>
                  <Narrative
                    country={
                      countries.find((c) => c.id === focus)?.properties.name ||
                      e.place
                    }
                    key={e.id + choice[0]}
                    e={e}
                    premise={choice[0]}
                    prior={prior}
                    ai={ai}
                    setAI={setAI}
                    apply={(v, partner) => {
                      if (partner) setPartner(partner);
                      adjust(v);
                      setView("Compare");
                    }}
                  />
                </>
              ) : (
                <>
                  <h2>Change history</h2>
                  {[...e.options, ["Write your own outcome"]].map(([s], i) => (
                    <button
                      key={i}
                      className={i === index ? "on" : ""}
                      onClick={() => changeChoice(i)}
                    >
                      {s}
                    </button>
                  ))}
                  {index === e.options.length && (
                    <textarea
                      maxLength="450"
                      value={custom}
                      onChange={(a) => {
                        write(a.target.value);
                        setAI(null);
                      }}
                      placeholder="What changes?"
                    />
                  )}
                  <button
                    className="primary"
                    disabled={!choice[0]}
                    onClick={() => start(true)}
                  >
                    Run simulation →
                  </button>
                  <p>
                    Short scenarios use written or category-based effects.
                    Choose OpenAI after running to interpret free text.
                  </p>
                </>
              )}
            </article>
          </aside>
        </main>
      )}
      {modal && (
        <Drawer
          close={() => {
            show("");
            extend(false);
          }}
        >
          <h2>
            {adding ? "Add a divergence from " + e.year : modal + " events"}
          </h2>
          {modal === "Find" ? (
            <>
              <input
                autoFocus
                placeholder="Search within filters"
                value={q}
                onChange={(a) => {
                  query(a.target.value);
                  more(60);
                }}
              />
              <p>{list.length} matches</p>
              {!list.length && <button onClick={reset}>Reset filters</button>}
              {list.slice(0, limit).map((m) => (
                <button key={m.id} onClick={() => pick(m)}>
                  {m.year} · {m.title}
                </button>
              ))}
              {list.length > limit && (
                <button onClick={() => more(limit + 60)}>More</button>
              )}
            </>
          ) : modal === "Saved" ? (
            <>
              {!books.length && <p>No saved scenarios in this browser.</p>}
              {books.map((b, i) => (
                <div key={i}>
                  <button
                    disabled={!all.some((m) => m.id === b.id)}
                    onClick={() => {
                      if (b.chain) {
                        restore(b.chain);
                        setYear(b.year);
                        setMetric(b.metric);
                        return;
                      }
                      reset();
                      pick(all.find((m) => m.id === b.id));
                      choose(b.index);
                      write(b.custom);
                      target(b.focus);
                      adjust(b.delta);
                      setYear(b.year);
                      setMetric(b.metric);
                      start(true);
                    }}
                  >
                    {b.title} · {b.year} · {b.chain?.length || 1} event(s)
                  </button>
                  <button
                    onClick={() => {
                      const a = books.filter((_, j) => i !== j);
                      save(a);
                      persist("timelines", a);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </>
          ) : (
            <form onSubmit={form}>
              {[
                "title",
                "place",
                "year",
                "x",
                "y",
                "fact",
                "premise",
                "first",
                "later",
              ].map((k, i) => (
                <label key={k}>
                  {
                    [
                      "Event",
                      "Place",
                      "Year",
                      "Longitude",
                      "Latitude",
                      "Recorded history",
                      "Alternate outcome",
                      "One year later",
                      "Ten years later",
                    ][i]
                  }
                  <input
                    name={k}
                    type={i >= 2 && i <= 4 ? "number" : "text"}
                    min={i === 2 ? 1000 : i === 3 ? -180 : -90}
                    max={i === 2 ? 2026 : i === 3 ? 180 : 90}
                    step={i === 2 ? 1 : "any"}
                    required={i < 7}
                    maxLength="450"
                  />
                </label>
              ))}
              <select name="region">
                {regions.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <select name="type">
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button className="primary">Add event</button>
            </form>
          )}
        </Drawer>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
