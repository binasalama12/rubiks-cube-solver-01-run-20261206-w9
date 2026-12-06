// Two-phase search (own implementation of Kociemba's algorithm) plus a
// random-dive sampler for short solutions.
//
// The exhaustive search enumerates phase-1 paths in a fixed order; finding
// a solution of 19 moves or fewer that way can take 10^8 nodes, because
// most phase-1 paths lead to subgroup states whose phase-2 distance is
// 10+. The sampler instead dives to a RANDOM subgroup state (a seeded,
// deterministic walk that stays within reach of the subgroup) and tries
// phase 2 there; each dive is cheap, and many dives explore many different
// subgroup states, so a short phase-2 tail is found far sooner.
import {
  T, COORD, cornerParity, dist1, dist2,
  NEXT1, NEXT2, N_SLICE, N_SLICE2, MOVES2, IN_MOVES2, PARITY_MOVE,
  initTables,
} from './tables.mjs';

// Deterministic PRNG (mulberry32). No clock, no Math.random: two runs on the
// same cube make the same dives.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function coordsOf(cube) {
  return {
    flip: COORD.flip.get(cube),
    twist: COORD.twist.get(cube),
    frtobr: COORD.FRtoBR.get(cube),
    urftodlf: COORD.URFtoDLF.get(cube),
    urtoul: COORD.URtoUL.get(cube),
    ubtodf: COORD.UBtoDF.get(cube),
    parity: cornerParity(cube),
  };
}

/**
 * Exhaustive two-phase search: phase 1 by iterative deepening to the
 * subgroup, phase 2 inside the moves left. {moves, nodes}; moves null when
 * none fits maxLength within the node budget. With `first`, stops at the
 * first solution (as the baseline does); otherwise keeps the shortest found
 * within the budget. `order` optionally reorders the phase-1 move lists
 * (an array of 18 move indices in try order) to explore another subtree first.
 */
export function solveTwoPhase(cube, { maxLength = 22, nodes = Infinity, first = false, order = null } = {}) {
  initTables();
  const c0 = coordsOf(cube);
  const flip0 = c0.flip, twist0 = c0.twist, slice0 = (c0.frtobr / 24) | 0;
  const { urftodlf: urftodlf0, urtoul: urtoul0, ubtodf: ubtodf0, parity: parity0 } = c0;
  const frtobr0 = c0.frtobr;

  const flipT = T.flip, twistT = T.twist, frT = T.FRtoBR;
  const urftodlfT = T.URFtoDLF, urtoulT = T.URtoUL, ubtodfT = T.UBtoDF, mergeT = T.merge;
  const d1 = (flip, twist, slice) =>
    Math.max(T.sliceFlip[N_SLICE * flip + slice], T.sliceTwist[N_SLICE * twist + slice]);
  const d2 = (urtodf, urftodlf, frtobr, parity) =>
    Math.max(
      T.sliceURtoDFParity[(N_SLICE2 * urtodf + frtobr) * 2 + parity],
      T.sliceURFtoDLFParity[(N_SLICE2 * urftodlf + frtobr) * 2 + parity],
    );

  // Per-order move lists (default = the canonical order).
  const next1 = order
    ? NEXT1.map((list) => Int8Array.from([...list].sort((a, b) => order.indexOf(a) - order.indexOf(b))))
    : NEXT1;
  const next2 = order
    ? NEXT2.map((list) => Int8Array.from([...list].sort((a, b) => order.indexOf(a) - order.indexOf(b))))
    : NEXT2;

  const path = new Int8Array(64);
  let best = null;
  let bestLen = maxLength + 1;
  let spent = 0;
  let stop = false;

  function phase2(depth, togo, urtodf, urftodlf, frtobr, parity, last) {
    if (++spent > nodes) { stop = true; return false; }
    if (togo === 0) return d2(urtodf, urftodlf, frtobr, parity) === 0;
    if (d2(urtodf, urftodlf, frtobr, parity) > togo) return false;
    const next = next2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1, T.URtoDF[urtodf * 18 + m], urftodlfT[urftodlf * 18 + m], frT[frtobr * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1depth) {
    let urftodlf = urftodlf0, frtobr = frtobr0, parity = parity0;
    let urtoul = urtoul0, ubtodf = ubtodf0;
    for (let i = 0; i < d1depth; i++) {
      const m = path[i];
      urftodlf = urftodlfT[urftodlf * 18 + m];
      frtobr = frT[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      urtoul = urtoulT[urtoul * 18 + m];
      ubtodf = ubtodfT[ubtodf * 18 + m];
    }
    const urtodf = mergeT[urtoul * 336 + ubtodf];
    const last = d1depth === 0 ? 6 : (path[d1depth - 1] / 3) | 0;
    const d2min = d2(urtodf, urftodlf, frtobr, parity);
    for (let d2v = d2min; d1depth + d2v < bestLen; d2v++) {
      if (phase2(d1depth, d2v, urtodf, urftodlf, frtobr, parity, last)) {
        best = Array.from(path.subarray(0, d1depth + d2v));
        bestLen = d1depth + d2v;
        if (first) stop = true;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > nodes) { stop = true; return; }
    if (togo === 0) {
      if (d1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (d1(flip, twist, slice) > togo) return;
    const next = next1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(depth + 1, togo - 1, flipT[flip * 18 + m], twistT[twist * 18 + m], (frT[slice * 24 * 18 + m] / 24) | 0, (m / 3) | 0);
      if (stop) return;
    }
  }

  for (let dd = 0; dd < bestLen && !stop; dd++) phase1(0, dd, flip0, twist0, slice0, 6);
  return { moves: best, nodes: Math.min(spent, nodes) };
}

/**
 * Random-G1 sampler: look for a solution of at most `target` moves by
 * sampling subgroup states. A seeded, randomized depth-first search walks
 * phase 1 to depth d1 (d2 = target - d1 is 7 or 8) and, for every subgroup
 * state it reaches, runs a node-capped phase-2 search to exactly d2 moves.
 * Subgroup states whose phase-2 tail is that short are rare (well under
 * one in a hundred), so this is a lottery ticket: many states, each cheap
 * to test. Returns {moves, nodes, tried} with the shortest found, or
 * moves null. Deterministic: the RNG seed is fixed per cube.
 */
export function sampleShort(cube, { target, states = 400, nodesPerState = 20000, seed = 0x9e3779b9 } = {}) {
  initTables();
  const c0 = coordsOf(cube);
  const flipT = T.flip, twistT = T.twist, frT = T.FRtoBR;
  const urftodlfT = T.URFtoDLF, urtoulT = T.URtoUL, ubtodfT = T.UBtoDF, mergeT = T.merge;
  let best = null;
  let spent = 0;
  let tried = 0;
  const path = new Int8Array(64);

  function phase2Exact(depth, togo, urtodf, urftodlf, frtobr, parity, last, budget) {
    if (++spent > budget) return false;
    if (togo === 0) return dist2(urtodf, urftodlf, frtobr, parity) === 0;
    if (dist2(urtodf, urftodlf, frtobr, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2Exact(depth + 1, togo - 1, T.URtoDF[urtodf * 18 + m], urftodlfT[urftodlf * 18 + m], frT[frtobr * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0, budget)) return true;
      if (spent > budget) return false;
    }
    return false;
  }

  // Test one subgroup state (reached by `path[0..d1)`) for a phase-2 tail
  // of exactly `d2` moves.
  function testState(d1, d2, last) {
    const c = cube.clone();
    for (let i = 0; i < d1; i++) c.turn(path[i]);
    const cc = coordsOf(c);
    const urtodf = mergeT[cc.urtoul * 336 + cc.ubtodf];
    if (dist2(urtodf, cc.urftodlf, cc.frtobr, cc.parity) > d2) return false;
    tried++;
    const budget = spent + nodesPerState;
    return phase2Exact(d1, d2, urtodf, cc.urftodlf, cc.frtobr, cc.parity, last, budget);
  }

  for (const d2 of [8, 7]) {
    if (best !== null) break;
    const d1 = target - d2;
    if (d1 < 0) continue;
    const rng = mulberry32((seed ^ (d1 * 0x9e3779b1)) >>> 0);
    let seen = 0;
    // Randomized depth-first walk of phase 1 to depth d1.
    (function dfs(depth, flip, twist, slice, last) {
      if (best !== null || seen >= states || spent > states * nodesPerState) return;
      if (depth === d1) {
        if (dist1(flip, twist, slice) === 0) {
          seen++;
          if (testState(d1, d2, last)) best = Array.from(path.subarray(0, target));
        }
        return;
      }
      if (dist1(flip, twist, slice) > d1 - depth) return;
      const next = [...NEXT1[last]];
      for (let i = next.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [next[i], next[j]] = [next[j], next[i]]; }
      for (const m of next) {
        if (best !== null || seen >= states || spent > states * nodesPerState) return;
        spent++;
        path[depth] = m;
        dfs(depth + 1, flipT[flip * 18 + m], twistT[twist * 18 + m], (frT[slice * 24 * 18 + m] / 24) | 0, (m / 3) | 0);
      }
    })(0, c0.flip, c0.twist, (c0.frtobr / 24) | 0, 6);
  }
  return { moves: best, nodes: spent, tried };
}
