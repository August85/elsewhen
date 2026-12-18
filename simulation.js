// All coefficients are illustrative editable assumptions. No fitted probabilities.
import { measure } from "./model.js";
export const defaultEffects = {
  Exploration: [1, 5, 0, 1],
  Conflict: [2, 4, 1, 1],
  Politics: [0, 2, 0, 1],
  Culture: [0, 1, 0, 0],
  Science: [0, 3, 0.5, 1],
  Environment: [1, 2, 1, 0],
};
const authored = {
  0: [
    [4, 12, 2, 3],
    [-1, -4, 0, -1],
  ],
  1: [
    [-8, -20, -4, -5],
    [3, 6, 1, 1],
  ],
  2: [
    [2, 5, 1, 1],
    [0, 3, 0, 1],
  ],
  18: [[3, 10, 1, 4]],
  29: [[2, 4, 1, 1]],
};
export function defaults(e, i) {
  if (i >= e.options.length) return [0, 0, 0, 0];
  return [...(authored[e.id]?.[i] || defaultEffects[e.type] || [0, 0, 0, 0])];
}
export function branch(parent, next) {
  if (!next.focus || !next.premise?.trim())
    throw Error("Choose an affected country and an outcome.");
  if (parent.some((p) => p.id === next.id))
    throw Error("This event is already in this branch.");
  if (parent.length && parent.at(-1).year > next.year)
    throw Error("Choose a later event or start a new branch.");
  return [...parent, structuredClone(next)];
}
export function effects(chain, year, neighbors = {}, strength = 1) {
  const out = {};
  for (const event of chain) {
    const elapsed = year - event.year;
    if (elapsed <= 0) continue;
    const ramp = Math.min(1, elapsed / 25);
    const targets = [
      [event.focus, 1],
      ...(neighbors[event.focus] || [])
        .filter((id) => id !== event.focus)
        .map((id) => [id, (event.spill ?? 0) / 100]),
    ];
    for (const [id, weight] of targets) {
      if (!weight) continue;
      const entry = (out[id] ??= { delta: [0, 0, 0, 0], causes: [] });
      const values = event.delta.map((v) => v * ramp * weight * strength);
      entry.causes.push({
        year: event.year,
        title: event.title,
        direct: weight === 1,
        values,
      });
      values.forEach((v, i) => {
        const old = entry.delta[i];
        entry.delta[i] =
          i < 2 ? 100 * ((1 + old / 100) * (1 + v / 100) - 1) : old + v;
      });
    }
  }
  return out;
}
export function estimate(rows, code, metric, impact) {
  return measure(rows?.[code], metric, impact[code]?.delta);
}
export function unions(chain, year) {
  const parent = {};
  function find(x) {
    return !parent[x] || parent[x] === x ? x : find(parent[x]);
  }
  for (const step of chain)
    if (step.partner && year > step.year) {
      const a = find(step.focus),
        b = find(step.partner);
      if (a !== b) parent[b] = a;
    }
  return find;
}
