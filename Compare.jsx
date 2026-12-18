import React, { useState, useEffect, useMemo } from "react";
import { feature, neighbors, merge } from "topojson-client";
import { geoPath, geoEquirectangular } from "d3-geo";
import topo from "world-atlas/countries-110m.json";
import { measures } from "./model.js";
import { effects, estimate, unions } from "./simulation.js";
const geoms = topo.objects.countries.geometries.filter((g) => g.id);
const names = new Map(geoms.map((g) => [g.id, g.properties.name]));
const ids = [...names.keys()].sort((a, b) =>
  names.get(a).localeCompare(names.get(b)),
);
const adj = Object.fromEntries(
  neighbors(geoms).map((arr, i) => [geoms[i].id, arr.map((j) => geoms[j].id)]),
);
const path = geoPath(
  geoEquirectangular()
    .scale(480 / Math.PI)
    .translate([480, 240]),
);
const outlines = new Map(geoms.map((g) => [g.id, path(feature(topo, g))]));
const fmt = (v, m) =>
  v == null
    ? "No data"
    : v.toLocaleString("en-US", {
        maximumFractionDigits: m === 0 || m === 1 ? 0 : 2,
      });
const signed = (v, m) =>
  v == null ? "No data" : (v > 0 ? "+" : "") + fmt(v, m);
const dates = [1960, 1980, 2000, 2022];
function political(chain, year) {
  const leader = unions(chain, year),
    groups = new Map();
  for (const g of geoms) {
    const id = leader(g.id);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(g);
  }
  return [...groups].map(([id, gs]) => ({
    id,
    title: gs.map((g) => names.get(g.id)).join(" + "),
    shape: gs.length === 1 ? outlines.get(id) : path(merge(topo, gs)),
  }));
}
function Country({ value, set, placeholder }) {
  return (
    <select value={value} onChange={(a) => set(a.target.value)}>
      <option value="">{placeholder}</option>
      {ids.map((id) => (
        <option key={id} value={id}>
          {names.get(id)}
        </option>
      ))}
    </select>
  );
}
export default function Compare({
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
  onSave,
  onBranch,
  onEdit,
}) {
  const [mode, view] = useState("Pair"),
    [basis, compare] = useState(""),
    [inspect, select] = useState(focus),
    [strength, scale] = useState(1),
    [playing, play] = useState(false),
    [camera, frame] = useState([0, 0, 960, 480]);
  const step = chain.at(-1);
  const other = books.find((b) => b.key === basis);
  const base = other?.chain || [];
  const rows = data[year];
  const left = effects(base, year, adj),
    right = effects(chain, year, adj, strength);
  const leftShape = useMemo(() => political(base, year), [other, year]);
  const rightShape = useMemo(
    () => political(chain, year),
    [JSON.stringify(chain.map((s) => [s.focus, s.partner, s.year])), year],
  );
  const before = (id, m = metric) => estimate(rows, id, m, left),
    after = (id, m = metric) => estimate(rows, id, m, right);
  const diff = (id, m) =>
    before(id, m) == null || after(id, m) == null
      ? null
      : after(id, m) - before(id, m);
  const peak = Math.max(1, ...ids.flatMap((id) => [before(id), after(id)]));
  const maxChange = Math.max(
    0.000001,
    ...ids.map((id) => Math.abs(diff(id) || 0)),
  );
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setYear((y) => dates[(dates.indexOf(y) + 1) % dates.length]),
      1700,
    );
    return () => clearInterval(timer);
  }, [playing]);
  function paint(v) {
    if (v == null) return "#41515d";
    if (mode === "Change")
      return v === 0
        ? "#d4d7cf"
        : "hsl(" +
            (v < 0 ? 12 : 170) +
            " 62% " +
            (84 - 53 * Math.sqrt(Math.abs(v) / maxChange)) +
            "%)";
    const r = Math.pow(Math.max(0, v) / peak, 0.28);
    return "hsl(" + (188 - 150 * r) + " 55% " + (23 + 45 * r) + "%)";
  }
  function draw(title, fn, groups) {
    return (
      <div className="pane">
        <div className="cap">
          <b>{title}</b>
          <span>
            {mode === "Political"
              ? groups.length + " areas"
              : mode === "Change"
                ? signed(fn(inspect), metric)
                : fmt(fn(inspect), metric)}
          </span>
        </div>
        <svg
          viewBox={camera.join(" ")}
          onDoubleClick={(a) => {
            const p = new DOMPoint(a.clientX, a.clientY).matrixTransform(
              a.currentTarget.getScreenCTM().inverse(),
            );
            const w = Math.max(camera[2] / 2, 60);
            frame([p.x - w / 2, p.y - w / 4, w, w / 2]);
          }}
        >
          {mode === "Political"
            ? groups.map((g) => (
                <path
                  key={g.id}
                  d={g.shape}
                  fill={"hsl(" + ((Number(g.id) * 137) % 360) + " 35% 47%)"}
                  stroke="#142536"
                  strokeWidth=".6"
                  onClick={() => select(g.id)}
                >
                  <title>{g.title}</title>
                </path>
              ))
            : ids.map((id) => (
                <path
                  key={id}
                  d={outlines.get(id)}
                  onClick={() => select(id)}
                  fill={paint(fn(id))}
                  stroke={id === inspect ? "white" : "#102431"}
                  strokeWidth={((id === inspect ? 2 : 0.5) * camera[2]) / 960}
                >
                  <title>
                    {names.get(id)} · {fmt(fn(id), metric)}
                  </title>
                </path>
              ))}
        </svg>
      </div>
    );
  }
  function chooseTarget(id) {
    target(id);
    select(id);
    if (partner === id) setPartner("");
  }
  return (
    <main className="lab">
      <section>
        <div className="bar">
          {["Pair", "Change", "Political"].map((v) => (
            <button
              key={v}
              className={v === mode ? "on" : ""}
              onClick={() => view(v)}
            >
              {v}
            </button>
          ))}
          <select
            aria-label="Indicator"
            value={metric}
            onChange={(a) => {
              setMetric(+a.target.value);
              if (mode === "Political") view("Pair");
            }}
          >
            {measures.map((m, i) => (
              <option value={i} key={i}>
                {m}
              </option>
            ))}
          </select>
          <button onClick={() => frame([0, 0, 960, 480])}>Reset zoom</button>
        </div>
        <div className="bar">
          <label>
            Compare against{" "}
            <select value={basis} onChange={(a) => compare(a.target.value)}>
              <option value="">Recorded baseline</option>
              {books
                .filter((b) => b.chain)
                .map((b, i) => (
                  <option key={b.key} value={b.key}>
                    {i + 1}. {b.title}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Inspect{" "}
            <Country
              value={inspect}
              set={select}
              placeholder="Select country"
            />
          </label>
        </div>
        <div className="mapset">
          {!rows && mode !== "Political" ? (
            <p>
              Observation data unavailable. Restore the bundled snapshots and
              rebuild.
            </p>
          ) : mode === "Change" ? (
            draw("Scenario minus reference", diff, [])
          ) : (
            <>
              {draw(
                other
                  ? "Saved branch"
                  : mode === "Political"
                    ? "Modern reference"
                    : "World Bank · " + year,
                before,
                leftShape,
              )}
              {draw("Active branch", after, rightShape)}
            </>
          )}
        </div>
        <div className="legend">
          {mode === "Political"
            ? "Illustrative unions of modern map units. Hover for members. No metric aggregation."
            : mode === "Change"
              ? "Coral = decrease · neutral = unchanged · green = increase · gray = missing"
              : "Teal to gold · 0 to " +
                fmt(peak) +
                " · shared power scale · gray = missing"}{" "}
          · Double-click to zoom both maps
        </div>
        <div className="bar">
          <button onClick={() => play(!playing)}>
            {playing ? "Pause" : "Play"}
          </button>
          {dates.map((y) => (
            <button
              key={y}
              className={y === year ? "on" : ""}
              onClick={() => {
                play(false);
                setYear(y);
              }}
            >
              {y}
            </button>
          ))}
        </div>
        <table>
          <caption>
            {names.get(inspect)} · {year}
          </caption>
          <thead>
            <tr>
              <th>Indicator</th>
              <th>Reference</th>
              <th>Scenario</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {measures.map((m, i) => (
              <tr key={m}>
                <td>{m}</td>
                <td>{fmt(before(inspect, i), i)}</td>
                <td>{fmt(after(inspect, i), i)}</td>
                <td>{signed(diff(inspect, i), i)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <aside>
        <article>
          <small>Scenario assumptions</small>
          <h2>{step.premise}</h2>
          <p>
            These are hypothetical effects. They phase in over 25 years after
            each event.
          </p>
          {chain.map((s, i) => (
            <div className="step" key={s.id}>
              <b>
                {s.year} · {names.get(s.focus) || "Choose target"}
              </b>
              <div>{s.title}</div>
              {i < chain.length - 1 && (
                <button onClick={() => onEdit(i)}>Fork from this event</button>
              )}
            </div>
          ))}
          <label>
            Affected country{" "}
            <Country
              value={focus}
              set={chooseTarget}
              placeholder="Choose target"
            />
          </label>
          {[
            "Population %",
            "GDP %",
            "Life expectancy · years",
            "Urban share · percentage points",
          ].map((v, i) => (
            <label key={v}>
              {v} · {delta[i]}
              <input
                type="range"
                min={i === 2 ? -15 : -50}
                max={i === 2 ? 15 : 50}
                step={0.5}
                value={delta[i]}
                onChange={(a) =>
                  adjust(delta.map((n, j) => (i === j ? +a.target.value : n)))
                }
              />
            </label>
          ))}
          <label>
            Share reaching each land neighbor · {spill}%
            <input
              type="range"
              value={spill}
              max="50"
              onChange={(a) => setSpill(+a.target.value)}
            />
          </label>
          <label>
            Optional political union{" "}
            <Country
              value={partner}
              set={(id) => {
                setPartner(id === focus ? "" : id);
                view("Political");
              }}
              placeholder="No union"
            />
          </label>
          <label>
            Preview sensitivity · {strength}×
            <input
              type="range"
              step=".25"
              max="1.5"
              value={strength}
              onChange={(a) => scale(+a.target.value)}
            />
          </label>
          <p>Preview scales every numerical effect. Saves use 1×.</p>
          <button
            className="primary"
            disabled={!focus || !step.premise}
            onClick={onSave}
          >
            Save branch
          </button>
          <button disabled={!focus || !step.premise} onClick={onBranch}>
            + Change another event
          </button>
          <h2>Why {names.get(inspect) || "this change"}?</h2>
          {right[inspect]?.causes.map((c, i) => (
            <p key={i}>
              {c.year} · {c.title} · {c.direct ? "direct" : "neighbor"}
              <br />
              {c.values
                .map(
                  (v, j) =>
                    signed(v) +
                    ["% population", "% GDP", " years", " pp urban"][j],
                )
                .join(" · ")}
            </p>
          )) || (
            <p>
              No active effects on this country in {year}. Choose a later
              observation or another country.
            </p>
          )}
          <p>
            Population and GDP changes compound. Years and percentage points
            add. GDP per person is recalculated. Sources and assumptions are
            documented in the repository.
          </p>
        </article>
      </aside>
    </main>
  );
}
