import { test } from "node:test";
import assert from "node:assert/strict";
import { effects, branch, estimate, unions, defaults } from "./simulation.js";
import { events } from "./events.js";
import { propose } from "./ai.js";
const first = {
  id: 0,
  focus: "356",
  year: 1492,
  premise: "Reroute",
  delta: [5, 10, 1, 2],
  spill: 20,
  partner: "586",
};
const next = { ...first, id: 1, year: 1945, partner: "050" };
test("branch is immutable and chronological", () => {
  const chain = branch([], first);
  const child = branch(chain, next);
  assert.equal(chain.length, 1);
  assert.throws(() => branch(child, next));
  assert.throws(() => branch(child, { ...first, id: 77 }));
  assert.equal(unions(child, 1492)("586"), "586");
  assert.equal(unions(child, 1950)("050"), "356");
  assert.deepEqual(defaults(events[0], 2), [0, 0, 0, 0]);
});
test("effects phase in, compound, cross one land border and never precede divergence", () => {
  const graph = { 356: ["586"], 586: ["004"] };
  assert.deepEqual(effects([first], 1492, graph), {});
  const result = effects([first, next], 1950, graph);
  assert.ok(Math.abs(result["356"].delta[1] - 12.2) < 1e-8);
  assert.ok(Math.abs(result["586"].delta[2] - 0.24) < 1e-8);
  assert.equal(result["004"], undefined);
  assert.equal(estimate({}, "356", 0, result), null);
  assert.equal(estimate({ 356: [1000, 200, 70, 30] }, "356", 2, result), 71.2);
});
test("OpenAI interface uses structured responses and refuses invalid assumptions", async () => {
  const mock = (value) => async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    return {
      ok: true,
      json: async () => ({
        output: [
          {
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  text: "story",
                  reason: "hypothesis",
                  population: value,
                  gdp: 4,
                  urbanPoints: 0,
                  lifeYears: 1,
                }),
              },
            ],
          },
        ],
      }),
    };
  };
  assert.deepEqual((await propose({}, mock(3))).delta, [3, 4, 1, 0]);
  await assert.rejects(propose({}, mock(150)));
});

test("the original painting sheet is complete", async () => {
  const { readFile } = await import("node:fs/promises");
  const image = await readFile("public/scenes.png");
  assert.equal(image.subarray(-8, -4).toString(), "IEND");
});
