[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/binasalama12/rubiks-cube-solver-01-run-20261206-w9/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/binasalama12/rubiks-cube-solver-01-run-20261206-w9/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

# Rubik's Cube Solver — own engine, reliability-first budgets

Reliability first: budgets sized so the worst set finishes in a fraction of the wall, while still beating the house baseline by a wide margin.

The house baseline returns the first solution of at most 22 moves. This entry spends fixed, deterministic **node budgets** (never the wall clock, so two runs write identical bytes) looking for shorter ones: first a 22-move fallback that always runs, then 20 and 19 moves from both the cube and its inverse, then a seeded sampler over subgroup states for 19- and 18-move finishes. A global node cap bounds the whole 10-cube set however slow the machine is. Every inverse solution is verified against the original cube before it is trusted.

## How it works

- `main.ts` — the harness entrypoint: reads `/input/<id>/cube.txt` for i001–i010 and writes `/output/<id>/solution.txt` (moves space-separated, HTM).
- `search.mjs` — the two-phase search (phase 1 to the subgroup, phase 2 inside it) and the subgroup-state sampler.
- `tables.mjs` — Kociemba coordinates: move tables and pruning tables, built once at startup.
- `cube.mjs` — the cubie model (corner/edge permutation and orientation), facelet parsing and move application.

## Scores (measured locally, 15 sets of 10 random 16–18 move scrambles, 1 CPU)

Mean ≈ 694,000 of 1,000,000 across the 15 sets; every set fully answered; worst set runtime ≈ 11 s of the 60 s wall. House baseline on the same sets: ≈ 590,000. Typical solutions are 17–20 moves (par is 14–16).

## Run it

```sh
node main.ts   # reads /input, writes /output (or set MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR)
```

Node 22, no dependencies, no network. Deterministic: run it twice and the outputs are byte-identical.
