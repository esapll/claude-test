// Ordre des exercices : on regroupe ceux qui se font dans la même position,
// pour éviter de se relever et de se rallonger sans cesse.
const HAUTEUR = { dos: 0, ventre: 0.5, cote: 0.5, assis: 1, genoux: 2, debout: 3 };
const cout = (a, b) => (a == null || a === b ? 0 : 1 + 0.1 * Math.abs(HAUTEUR[a] - HAUTEUR[b]));

function permutations(l) {
  if (l.length < 2) return [l];
  return l.flatMap((x, i) => permutations([...l.slice(0, i), ...l.slice(i + 1)]).map((p) => [x, ...p]));
}

/**
 * blocs : [{ pos }] ; phase(b) : numéro de phase (croissant) ; rang(b) : ordre dans une
 * même position ; monter : du sol vers la position debout (réveil, échauffement).
 */
export function ordonnerParPosition(blocs, phase, rang, monter = false) {
  const phases = [...new Set(blocs.map(phase))].sort((a, b) => a - b).map((p) => {
    const l = blocs.filter((b) => phase(b) === p);
    const positions = [...new Set(l.map((b) => b.pos))].sort((a, b) => HAUTEUR[a] - HAUTEUR[b]);
    return { l, ordres: monter ? [positions] : permutations(positions) };
  });
  // meilleur enchaînement connu pour chaque position de fin
  let etats = new Map([[null, { c: 0, ordres: [] }]]);
  for (const ph of phases) {
    const suiv = new Map();
    for (const [fin, e] of etats) for (const o of ph.ordres) {
      let c = e.c, p = fin;
      for (const x of o) { c += cout(p, x); p = x; }
      if (!suiv.has(p) || c < suiv.get(p).c - 1e-9) suiv.set(p, { c, ordres: [...e.ordres, o] });
    }
    etats = suiv;
  }
  const best = [...etats.values()].sort((a, b) => a.c - b.c)[0];
  return phases.flatMap((ph, i) => best.ordres[i].flatMap((pos) =>
    ph.l.filter((b) => b.pos === pos).map((b, j) => [b, j]).sort((x, y) => rang(x[0]) - rang(y[0]) || x[1] - y[1]).map((x) => x[0])));
}

export const changementsPosition = (blocs) => blocs.reduce((n, b, i) => n + (i && b.pos !== blocs[i - 1].pos ? 1 : 0), 0);
