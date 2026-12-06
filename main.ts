// rubiks-cube-solver-01 (6 December 2026 run) — variant "own-lean w9":
// this entry's own implementation of Kociemba's two-phase algorithm,
// searched from both sides of the cube plus a small seeded subgroup-state
// sampler, all on a deliberately SMALL deterministic budget.
//
// Why small: a run that does not finish inside the 60-second wall scores
// nothing at all, so this entry is built reliability-first. The house
// baseline takes the first solution of at most 22 moves; this entry only
// needs to beat that. It spends fixed NODE budgets (never the wall clock,
// so two runs write identical bytes):
//   stage A: forward, first solution of at most 22 moves (fallback)
//   stage B: forward, first solution of at most 20 moves
//   stage C: inverse,  first solution of at most 20 moves
//   stage D: forward, first solution of at most 19 moves
//   stage E: inverse,  first solution of at most 19 moves
//   stage F: sampler, 19-move solutions from seeded subgroup states
//   stage G: sampler, 18-move solutions from seeded subgroup states
// The inverse cube has the same optimal length but a different search
// tree, so a short solution the forward search misses can turn up there.
// The sampler walks phase 1 in a seeded random order (the seed comes from
// the cube's own facelets, so it is the same on every run) and tests
// subgroup states for a short phase-2 tail. A global node cap bounds the
// whole set however slow the machine is; stage A always runs, so every
// cube is always answered. Each stage keeps the shortest solution found
// so far; a cube already solved in 15 moves or fewer is left alone.
//
// The solver is this entry's own code (cube.mjs / tables.mjs /
// search.mjs): the standard cubie model, Kociemba coordinates, move and
// pruning tables built at runtime, and the standard two-phase search.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Cube, moveName } from './cube.mjs';
import { initTables } from './tables.mjs';
import { solveTwoPhase, sampleShort } from './search.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const STOP_AT = 15;
const GLOBAL_NODE_CAP = 90_000_000;

// The inverse cube: C . C^-1 is solved.
function inverseCube(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) { inv.cp[cube.cp[i]] = i; inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { inv.ep[cube.ep[i]] = i; inv.eo[cube.ep[i]] = cube.eo[i]; }
  return inv;
}
const invMove = (m) => (m % 3 === 1 ? m : m % 3 === 0 ? m + 2 : m - 2);
const invertSolution = (moves) => moves.slice().reverse().map(invMove);

initTables();
let spentTotal = 0;
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const seed = createHash('sha256').update(facelets).digest().readUInt32LE(0);
  const inv = inverseCube(cube);
  let best = null;
  const take = (r, side) => {
    if (!r || r.moves === null) return;
    spentTotal += r.nodes ?? 0;
    const moves = side === 'fwd' ? r.moves : invertSolution(r.moves);
    if (side === 'inv' && !cube.clone().apply(moves).isSolved()) return;
    if (best === null || moves.length < best.length) best = moves;
  };
  const room = () => spentTotal < GLOBAL_NODE_CAP;
  const open = () => best === null || best.length > STOP_AT;
  take(solveTwoPhase(cube, { maxLength: 22, nodes: 3_000_000, first: true }), 'fwd');
  if (open() && room()) take(solveTwoPhase(cube, { maxLength: 20, nodes: 6_000_000, first: true }), 'fwd');
  if (open() && room()) take(solveTwoPhase(inv, { maxLength: 20, nodes: 6_000_000, first: true }), 'inv');
  if (open() && room()) take(solveTwoPhase(cube, { maxLength: 19, nodes: 5_000_000, first: true }), 'fwd');
  if (open() && room()) take(solveTwoPhase(inv, { maxLength: 19, nodes: 5_000_000, first: true }), 'inv');
  if (open() && room()) take(sampleShort(cube, { target: 19, states: 100, nodesPerState: 10_000, seed: seed ^ 5628074265 }), 'fwd');
  if (open() && room()) take(sampleShort(cube, { target: 18, states: 100, nodesPerState: 10_000, seed: (seed ^ 5628074265) ^ 0x51ed }), 'fwd');
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
