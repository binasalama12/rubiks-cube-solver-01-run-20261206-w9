// Cubie model for the 3x3x3 cube (own implementation of the standard
// Kociemba cubie representation). Faces U R F D L B; a facelet string is
// Kociemba's 54-letter order. Moves are numbered face*3+power (power 0 =
// quarter turn, 1 = half, 2 = counter-quarter); 18 moves in all.
export const FACES = 'URFDLB';
const MOVE_NAMES = [];
for (const f of FACES) MOVE_NAMES.push(f, f + '2', f + "'");

export const moveName = (m) => MOVE_NAMES[m];

// Corners URF UFL ULB UBR DFR DLF DBL DRB; edges UR UF UL UB DR DF DL DB FR FL BL BR.
const C = {
  URF: 0, UFL: 1, ULB: 2, UBR: 3, DFR: 4, DLF: 5, DBL: 6, DRB: 7,
};
const E = {
  UR: 0, UF: 1, UL: 2, UB: 3, DR: 4, DF: 5, DL: 6, DB: 7, FR: 8, FL: 9, BL: 10, BR: 11,
};
// The six quarter-turns, as (new cubie at position i comes from old position
// cp[i], with orientation change co[i]). Written from the cube geometry.
export const BASIC = [
  // U: URF<-UBR, UFL<-URF, ULB<-UFL, UBR<-ULB; UR<-UB, UF<-UR, UL<-UF, UB<-UL
  { cp: [C.UBR, C.URF, C.UFL, C.ULB, C.DFR, C.DLF, C.DBL, C.DRB], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [E.UB, E.UR, E.UF, E.UL, E.DR, E.DF, E.DL, E.DB, E.FR, E.FL, E.BL, E.BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R: URF<-DFR, UBR<-URF, DFR<-DRB, DRB<-UBR; UR<-FR, DR<-BR, FR<-DR, BR<-UR
  { cp: [C.DFR, C.UFL, C.ULB, C.URF, C.DRB, C.DLF, C.DBL, C.UBR], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [E.FR, E.UF, E.UL, E.UB, E.BR, E.DF, E.DL, E.DB, E.DR, E.FL, E.BL, E.UR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F: URF<-UFL, UFL<-DLF, DFR<-URF, DLF<-DFR; UF<-FL, DF<-FR, FR<-UF, FL<-DF
  { cp: [C.UFL, C.DLF, C.ULB, C.UBR, C.URF, C.DFR, C.DBL, C.DRB], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [E.UR, E.FL, E.UL, E.UB, E.DR, E.FR, E.DL, E.DB, E.UF, E.DF, E.BL, E.BR], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D: DFR<-DLF, DLF<-DBL, DBL<-DRB, DRB<-DFR; DR<-DF, DF<-DL, DL<-DB, DB<-DR
  { cp: [C.URF, C.UFL, C.ULB, C.UBR, C.DLF, C.DBL, C.DRB, C.DFR], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [E.UR, E.UF, E.UL, E.UB, E.DF, E.DL, E.DB, E.DR, E.FR, E.FL, E.BL, E.BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L: UFL<-ULB, ULB<-DBL, DLF<-UFL, DBL<-DLF; UL<-BL, DL<-FL, FL<-UL, BL<-DL
  { cp: [C.URF, C.ULB, C.DBL, C.UBR, C.DFR, C.UFL, C.DLF, C.DRB], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [E.UR, E.UF, E.BL, E.UB, E.DR, E.DF, E.FL, E.DB, E.FR, E.UL, E.DL, E.BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B: ULB<-UBR, UBR<-DRB, DBL<-ULB, DRB<-DBL; UB<-BR, DB<-BL, BL<-UB, BR<-DB
  { cp: [C.URF, C.UFL, C.UBR, C.DRB, C.DFR, C.DLF, C.ULB, C.DBL], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [E.UR, E.UF, E.UL, E.BR, E.DR, E.DF, E.DL, E.BL, E.FR, E.FL, E.UB, E.DB], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export class Cube {
  constructor(o) {
    this.cp = o ? o.cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = o ? o.co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = o ? o.ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = o ? o.eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  clone() { return new Cube(this); }
  cornerMultiply(m) {
    const cp = new Array(8), co = new Array(8);
    for (let to = 0; to < 8; to++) { const from = m.cp[to]; cp[to] = this.cp[from]; co[to] = (this.co[from] + m.co[to]) % 3; }
    this.cp = cp; this.co = co; return this;
  }
  edgeMultiply(m) {
    const ep = new Array(12), eo = new Array(12);
    for (let to = 0; to < 12; to++) { const from = m.ep[to]; ep[to] = this.ep[from]; eo[to] = (this.eo[from] + m.eo[to]) % 2; }
    this.ep = ep; this.eo = eo; return this;
  }
  turn(m) {
    const face = BASIC[(m / 3) | 0];
    for (let k = 0; k <= m % 3; k++) this.cornerMultiply(face).edgeMultiply(face);
    return this;
  }
  apply(moves) { for (const m of moves) this.turn(m); return this; }
  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }
  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i]; // centres never move
    for (let i = 0; i < 8; i++) {
      const c = CORNER_COLOR[this.cp[i]];
      for (let k = 0; k < 3; k++) out[CORNER_FACELET[i][(k + this.co[i]) % 3]] = c[k];
    }
    for (let i = 0; i < 12; i++) {
      const e = EDGE_COLOR[this.ep[i]];
      for (let k = 0; k < 2; k++) out[EDGE_FACELET[i][(k + this.eo[i]) % 2]] = e[k];
    }
    return out.join('');
  }
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const cube = new Cube();
    for (let i = 0; i < 8; i++) {
      // Determine the corner piece and orientation from the three facelets.
      // CORNER_FACELET[i][0] is the U/D facelet; co[i] is the index of the
      // facelet holding the piece's U/D colour (matches toFacelets).
      const cols = [s[CORNER_FACELET[i][0]], s[CORNER_FACELET[i][1]], s[CORNER_FACELET[i][2]]];
      let piece = -1, o = 0;
      for (let p = 0; p < 8; p++) {
        const cc = CORNER_COLOR[p];
        if (cols.includes(cc[0]) && cols.includes(cc[1]) && cols.includes(cc[2])) { piece = p; break; }
      }
      if (piece === -1) return null;
      const cc = CORNER_COLOR[piece];
      for (let k = 0; k < 3; k++) if (cols[k] === cc[0]) { o = k; break; }
      // orientation: which facelet holds the U/D colour (cc[0] is U or D)
      cube.cp[i] = piece;
      cube.co[i] = o;
    }
    for (let i = 0; i < 12; i++) {
      const cols = [s[EDGE_FACELET[i][0]], s[EDGE_FACELET[i][1]]];
      let piece = -1;
      for (let p = 0; p < 12; p++) {
        const ec = EDGE_COLOR[p];
        if (cols.includes(ec[0]) && cols.includes(ec[1])) { piece = p; break; }
      }
      if (piece === -1) return null;
      cube.ep[i] = piece;
      cube.eo[i] = cols[0] === EDGE_COLOR[piece][0] ? 0 : 1;
    }
    // Validate: corners/edges must be a permutation with correct orientation sums.
    const seenC = new Set(cube.cp), seenE = new Set(cube.ep);
    if (seenC.size !== 8 || seenE.size !== 12) return null;
    if (cube.co.reduce((a, b) => a + b, 0) % 3 !== 0) return null;
    if (cube.eo.reduce((a, b) => a + b, 0) % 2 !== 0) return null;
    if (cube.toFacelets() !== s) return null;
    return cube;
  }
}
