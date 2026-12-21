// Générateur de séance : sélectionne les exercices selon le profil, les règles
// de coaching et l'historique, puis ajuste les durées pour tomber pile.
import { bornesEtape, nominalEtape, remplir, TRANSITION, nbTransitions, dureeTotale } from './durations.js';
import { minutesRotExtSemaine, seancesForceSemaine, usagesRecents, OBJECTIFS, labelZone, FORCE_PDC, LIFTOFFS, OUVERTURES } from './stats.js';
import { niveaux, tropAvances, choixForce, choixGainage } from './progression.js';
import { DEBUT_GAINAGE, FIN_GAINAGE } from '../data/pilates.js';
import { ordonnerParPosition } from './ordre.js';
import { iso } from './dates.js';
import { normaliserDouleurs, compatibleDouleur, sollicite, maxSoulager, ALERTE_DOULEUR } from './douleur.js';

export { OBJECTIFS, ALERTE_DOULEUR };

// ---------- Aléatoire reproductible ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let uidN = 0;
const uid = () => 'b' + Date.now().toString(36) + (uidN++).toString(36);

// ---------- Analyse du sport du jour ----------
const RE_JAMBES = /squat|step.?up|fente|lunge|deadlift|soulev|thruster|wall.?ball|pistol|box|clean/i;

export function analyseWod(wod = '') {
  const zones = new Set(), cibles = new Set(), lu = [];
  if (/overhead|ohs|snatch|arraché|jerk|press|développé|thruster|handstand|hspu|wall.?ball|pull.?up|traction|toes.?to.?bar|t2b|muscle.?up/i.test(wod)) {
    zones.add('epaules'); zones.add('bras'); zones.add('thorax'); cibles.add('poignets'); cibles.add('hautdos'); lu.push('overhead → épaules et poignets');
  }
  if (/squat|thruster|wall.?ball|lunge|fente|pistol|step.?up|box|clean|épaulé/i.test(wod)) {
    zones.add('hanches'); zones.add('jambes'); cibles.add('chevilles'); cibles.add('adducteurs'); lu.push('squats → hanches et chevilles');
  }
  if (/deadlift|soulev|rdl|swing|kb|good.?morning|row|rameur/i.test(wod)) {
    zones.add('post'); zones.add('dos'); cibles.add('ischios'); cibles.add('fessiers'); lu.push('tirage / charnière → chaîne postérieure');
  }
  if (/run|course|burpee|double.?under|du\b|corde|jump/i.test(wod)) {
    zones.add('jambes'); cibles.add('mollets'); lu.push('course / sauts → mollets');
  }
  if (!lu.length) { zones.add('hanches'); zones.add('epaules'); zones.add('jambes'); lu.push('WOD non détaillé → hanches, épaules, jambes'); }
  return { zones: [...zones], cibles: [...cibles], lu, jambesLourdes: RE_JAMBES.test(wod) };
}

function cibleSport(sport) {
  if (!sport || !sport.type) return { zones: [], cibles: [], lu: [] };
  switch (sport.type) {
    case 'course': return { zones: ['jambes', 'post', 'hanches'], cibles: ['mollets', 'ischios', 'flechisseurs'], lu: ['course → mollets, ischios, fléchisseurs de hanche'] };
    case 'velo': return { zones: ['hanches', 'jambes', 'thorax'], cibles: ['flechisseurs', 'quadriceps', 'hautdos'], lu: ['vélo → fléchisseurs, quadriceps, haut du dos'] };
    case 'natation': return { zones: ['epaules', 'thorax', 'cou'], cibles: ['hautdos'], lu: ['natation → épaules, thorax'] };
    case 'crossfit': return analyseWod(sport.wod || '');
    default: return { zones: [], cibles: [], lu: [] };
  }
}

// Zones des tests → zones de la bibliothèque
export const ZONES_TEST_VERS_BIBLIO = {
  epaules: ['epaules'], overhead: ['epaules', 'thorax'], thorax: ['thorax'],
  hanches: ['hanches'], chaine: ['post'], chevilles: ['jambes'],
};

// ---------- Contexte ----------
export function contexte(input, library, journal = []) {
  const objectif = input.objectif;
  const activation = objectif === 'course' || objectif === 'velo';
  const reveil = objectif === 'reveil';
  const gainage = objectif === 'gainage'; // choisi exprès : reste actif même le soir
  const moment = input.moment || 'matin';
  const passif = moment === 'soir' && !activation && !gainage; // règle 2
  const c = { ...(input.contraintes || {}) };
  const douleurs = normaliserDouleurs(input);
  const date = input.date || iso();
  const sport = input.sport && input.sport.type ? input.sport : null;
  const cs = cibleSport(sport);
  const jambesLourdes = !!(sport && (sport.jambesLourdes || (sport.type === 'crossfit' && cs.jambesLourdes)));
  const priorites = (input.priorites || []).flatMap((p) =>
    (ZONES_TEST_VERS_BIBLIO[p.zone] || [p.zone]).map((z) => ({ zone: z, cote: p.cote || null, source: p.zone })));
  // Côté de hanche à favoriser : dernier test, sinon profil d'origine (passif D, actif G).
  const h = input.hanches || {};
  const prioH = priorites.find((p) => p.zone === 'hanches' && p.cote)?.cote;
  const malHanche = douleurs.some((d) => d.zone === 'hanches');
  const hanches = malHanche ? { passif: null, actif: null } : {
    passif: h.passif !== undefined ? h.passif : prioH || 'D',
    actif: h.actif !== undefined ? h.actif : prioH || 'G',
  };
  const niv = niveaux(journal, library, date);
  return {
    niveaux: niv, trop: tropAvances(niv), choixForce: choixForce(niv), choixGainage: choixGainage(niv), gainage,
    objectif, activation, reveil, moment, passif, date, contraintes: c,
    douleurs, cible: input.cible || null, hanches,
    sport, zonesSport: cs.zones, ciblesSport: cs.cibles, lectureSport: cs.lu || [],
    jambesLourdes,
    kettlebellOk: !passif && !jambesLourdes && !c.sansMateriel,
    priorites,
    doseFaite: minutesRotExtSemaine(journal, library, date),
    forceSemaine: seancesForceSemaine(journal, library, date),
    usages: Object.fromEntries(usagesRecents(journal, library, date)),
    // exercices des dernières séances proposées ou lancées (du plus récent au plus ancien)
    recents: (input.recents || []).slice(0, 5),
    eviter: input.eviter || [],
    facteur: 1,
  };
}

// ---------- Filtres ----------
export function respecteContraintes(ex, ctx) {
  // un exercice peut demander plusieurs équipements (ex. mur + charge)
  if (ex.materiels && ex.materiels.length > 1) return ex.materiels.every((m) => respecteContraintes({ ...ex, materiels: null, materiel: m }, ctx));
  const c = ctx.contraintes;
  if (c.sansMateriel && ex.materiel !== 'aucun' && ex.role !== 'cloture') return false;
  if (c.sansMateriel && ex.materiel === 'mur' && ex.role === 'cloture') return false;
  if (c.sansRouleau && ex.materiel === 'rouleau') return false;
  if (c.sansMur && ex.materiel === 'mur') return false;
  if (c.sansFlexion && ex.flexion) return false;
  if (ex.materiel === 'banc' || ex.materiel === 'deux-charges') return false; // absents du profil
  if (ex.materiel === 'kettlebell' && !ctx.kettlebellOk) return false;
  if (ctx.passif && (ex.actif || ex.t === 'force')) return false; // règle 2
  if ((ctx.trop || []).includes(ex.id)) return false; // palier pas encore atteint
  if (!compatibleDouleur(ex, ctx.douleurs)) return false; // règle 9
  return true;
}

export function admissible(ex, ctx) {
  if (ex.interne || ex.role) return false;
  if (!respecteContraintes(ex, ctx)) return false;
  const o = ex.o || [];
  switch (ctx.objectif) {
    case 'course': case 'velo':
      return (ex.activation || []).includes(ctx.objectif) && (ex.t === 'dyn' || ex.t === 'force'); // règle 8
    case 'reveil': // activation matinale : du mouvement doux, sans tenue longue ni charge
      return o.includes('reveil') && ex.t === 'dyn';
    case 'gainage':
      return o.includes('gainage');
    case 'relax':
      return o.includes('relax') && ex.t !== 'force' && !ex.actif;
    case 'post':
      return (o.includes('post') || (o.includes('relax') && ex.t === 'stat')) && ex.t !== 'force' && !ex.actif;
    default:
      return o.includes('mob') || (ctx.passif && o.includes('relax'));
  }
}

// ---------- Score ----------
// Famille d'exercices très proches (ex. toutes les positions 90/90) : on en limite le cumul.
const famille = (ex) => (/\b90\b|90\/90|90-90/.test(`${ex.id} ${ex.n}`) ? '9090' : /pigeon/i.test(ex.n) ? 'pigeon' : /grenouille|frog/i.test(ex.n) ? 'grenouille' : null);

/** Pénalité de répétition : journal sur 14 jours, séances récentes, demande « Autre ». */
export function penaliteRepetition(id, ctx) {
  let p = Math.min(2.5, 0.5 * (ctx.usages[id] || 0));
  (ctx.recents || []).forEach((ids, k) => { if (ids.includes(id)) p += Math.max(0.6, 2.8 - 0.5 * k); });
  if ((ctx.eviter || []).includes(id)) p += 3;
  return p;
}

// Rotation interne de hanche : le complément du 90/90, qui travaille surtout la rotation externe.
const ROT_INTERNE = new Set(['90-to-90-hip-internal-rotations', 'hip-internal-rotation-lean', 'video-rotation-interne-sol', 'video-rotation-interne-negatif', 'video-rotation-90-90-decollement']);

function score(ex, ctx, choisis, rand) {
  let s = 1 + 2.2 * rand();
  if (ROT_INTERNE.has(ex.id) && ctx.objectif === 'mob' && !choisis.some((b) => ROT_INTERNE.has(b.exId))) s += 1.2;
  if (ex.p) s += 0.5; // favori de l'historique, sans écraser les nouveautés
  if (ex.z.includes('hanches')) s += 0.3; // zone prioritaire du profil, déjà servie par le 90/90 et la force
  if (choisis.length && ctx.objectif === 'mob' && ctx.cible !== 'hanches') { // équilibre : hanches à moitié de la séance au plus
    const part = choisis.filter((b) => b.z.includes('hanches')).length / choisis.length;
    if (part >= 0.3) s += ex.z.includes('hanches') ? -2.4 : 0.4;
  }
  // même position que les exercices déjà choisis : moins de changements
  if (choisis.length) {
    const positions = new Set(choisis.map((b) => b.pos));
    if (positions.has(ex.pos)) s += 0.9; else if (positions.size >= 2) s -= positions.size - 0.8;
  }
  for (const p of ctx.priorites) if (ex.z.includes(p.zone)) s += 1.5;
  for (const z of ctx.zonesSport) if (ex.z.includes(z)) s += 1;
  for (const c of ctx.ciblesSport) if ((ex.cibles || []).includes(c)) s += 2.5;
  if (ctx.cible && ex.z.includes(ctx.cible)) s += 2;
  // à soulager : un premier exercice doux est favorisé, pas les suivants (dose limitée)
  for (const d of ctx.douleurs) if (ex.z.includes(d.zone)) s += choisis.some((b) => b.z.includes(d.zone)) ? -1 : 2;
  if (ctx.objectif === 'relax' && ex.t === 'stat') s += 0.5; // préférence statique pour la détente
  const nRot = choisis.filter((b) => b.rotExt).length;
  if (ex.rotExt && !ctx.activation && !ctx.reveil && !ctx.gainage && ctx.doseFaite < 10) s += Math.max(0, 1.8 - 0.9 * nRot); // règle 5
  if (ex.t === 'roll') s -= 0.5; // le rouleau n'est pas le levier principal
  s -= penaliteRepetition(ex.id, ctx); // varier d'une séance à l'autre
  const fam = famille(ex);
  for (const b of choisis) {
    if (fam && b.famille === fam && !ROT_INTERNE.has(ex.id)) s -= 1.2;
    // pénalité proportionnelle à la part de l'exercice déjà couverte : un exercice qui
    // touche plusieurs zones n'est pas désavantagé par un seul recoupement
    const nz = Math.sqrt(ex.z.length), nc = Math.sqrt((ex.cibles || []).length || 1);
    for (const z of ex.z) if ((b.z || []).includes(z)) s -= (z === 'hanches' ? 0.55 : 0.9) / nz;
    for (const c of ex.cibles || []) if ((b.cibles || []).includes(c)) s -= 0.6 / nc;
    if (b.t === ex.t && ex.t === 'roll') s -= 2;
  }
  return s;
}

// ---------- Blocs ----------
function bloc(ex, extra = {}) {
  const steps = ex.cotes
    ? [{ side: 'D', sec: 0, chain: false }, { side: 'G', sec: 0, chain: false }]
    : [{ side: null, sec: 0, chain: false }];
  return {
    uid: uid(), kind: 'simple', exId: ex.id, nom: ex.n, t: ex.t, z: ex.z, role: ex.role || null, pos: ex.pos || 'debout',
    consigne: ex.c, materiel: ex.materiel, actif: ex.actif, rotExt: ex.rotExt, cibles: ex.cibles || [], famille: famille(ex), steps, ...extra,
  };
}

function blocProtocole(byId) {
  const pa = byId.get('9090-passif'), pi = byId.get('9090-pails'), ra = byId.get('9090-rails');
  const steps = [];
  for (const side of ['D', 'G']) {
    steps.push({ side, sec: 0, chain: false, exId: pa.id, label: '90/90 : étirement tenu, en respirant', consigne: pa.c, part: 'passif' });
    steps.push({ side, sec: 20, chain: true, exId: pi.id, label: 'Pousse le genou et le tibia dans le sol', consigne: pi.c, part: 'pails' });
    steps.push({ side, sec: 15, chain: true, exId: ra.id, label: 'Essaie de décoller le genou du sol', consigne: ra.c, part: 'rails' });
  }
  return {
    uid: uid(), kind: 'protocole', exId: '9090-passif', nom: '90/90 en 3 temps : étirer, pousser, décoller',
    t: 'stat', z: ['hanches'], pos: 'assis', role: 'protocole', actif: true, rotExt: true, cibles: [], materiel: 'aucun', famille: '9090',
    consigne: "Enchaîné sans pause sur chaque côté : étirement tenu, puis tu pousses le genou dans le sol de plus en plus fort, puis tu essaies de le décoller. D = jambe droite devant. (Méthode PAILs / RAILs.)",
    steps,
  };
}

function rang(b, ctx) {
  if (b.role === 'ouverture') return 0;
  if (b.role === 'cloture') return 99;
  if (b.role === 'protocole') return 30;
  if (b.role === 'liftoff') return 35;
  if (b.role === 'force' || b.role === 'gainage') return 40;
  if (b.t === 'roll') return 10;
  if (ctx.activation) return b.t === 'force' ? 28 : b.actif ? 25 : 20;
  if (b.t === 'dyn') return b.actif ? 45 : 20;
  if (b.t === 'force') return 50;
  return 60;
}

// L'exercice tel qu'utilisé dans le bloc (le rôle du bloc, ex. ouverture, prime).
const exDuBloc = (b, byId) => { const ex = byId.get(b.exId); return b.role && ex && ex.role !== b.role ? { ...ex, role: b.role } : ex; };

function unites(b, ctx, byId, facteur) {
  if (b.kind === 'protocole') {
    const [dP, , , gP] = b.steps;
    const c = ctx.hanches.passif;
    return [
      { kind: 'pair', light: c === 'G' ? dP : gP, heavy: c === 'G' ? gP : dP, xmin: 45, xmax: Math.round(90 * facteur / 5) * 5, omin: c ? 15 : 0, omax: c ? 30 : 5, asym: !!c },
      ...b.steps.filter((s) => s.part !== 'passif').map((s) => ({ kind: 'single', step: s, min: s.sec, max: s.sec })),
    ];
  }
  const ex = exDuBloc(b, byId);
  const [mn, mx0] = bornesEtape(ex, ctx);
  // rouleau et zones douloureuses : le plafond ne s'étire jamais
  const fragile = ctx.douleurs.some((d) => ex.z.includes(d.zone));
  const mx = ex.t === 'roll' || (ex.max && !ctx.sansPlafond) || fragile ? mx0 : Math.max(mn, Math.round((mx0 * facteur) / 5) * 5);
  if (b.steps.length === 1) return [{ kind: 'single', step: b.steps[0], min: mn, max: mx }];
  const [d, g] = b.steps;
  const pair = (heavy, light, omin, omax, asym, xmin = mn, xmax = mx) => ({ kind: 'pair', heavy, light, xmin, xmax, omin, omax, asym });
  // règle 4 : le côté le moins mobile (passif) ou le moins contrôlé (actif) reçoit un peu plus
  const vers = (c, omin, omax, ...r) => (c === null ? pair(d, g, 0, 5, false, ...r) : c === 'G' ? pair(g, d, omin, omax, true, ...r) : pair(d, g, omin, omax, true, ...r));
  if (b.role === 'liftoff') return [ctx.hanches.actif ? vers(ctx.hanches.actif, 15, 15, 25, 25) : vers(null, 0, 5, 30, 35)];
  const hanches = ex.z.includes('hanches');
  if (hanches && ex.t === 'stat' && !ctx.activation) return [vers(ctx.hanches.passif, 15, 30)];
  if (hanches && (ex.actif || ex.t === 'force')) return [vers(ctx.hanches.actif, 5, 15)];
  const prio = ctx.priorites.find((p) => p.cote && ex.z.includes(p.zone));
  if (prio) return prio.cote === 'G' ? [pair(g, d, 10, 15, true)] : [pair(d, g, 10, 15, true)];
  return [ex.actif ? pair(g, d, 0, 5, false) : pair(d, g, 0, 5, false)];
}

// Grandes étapes d'une séance ; à l'intérieur, les exercices sont regroupés par position.
function phase(b, ctx) {
  if (b.role === 'ouverture') return 0;
  if (b.role === 'cloture') return 9;
  if (ctx.activation) return b.t === 'force' ? 2 : 1;
  if (ctx.gainage) return b.role === 'debut' ? 0 : b.role === 'fin' ? 9 : 2;
  if (ctx.reveil || ctx.passif || ctx.objectif !== 'mob') return 1;
  if (['protocole', 'liftoff', 'force', 'gainage'].includes(b.role) || b.actif) return 2;
  return b.t === 'stat' ? 3 : 1;
}
const ordonner = (blocks, ctx) => ordonnerParPosition(blocks, (b) => phase(b, ctx), (b) => rang(b, ctx), ctx.activation || ctx.reveil);

/** Ajuste les durées d'une liste de blocs. Retourne { r, facteur }. */
export function ajusterDurees(blocks, ctx, byId, budgetSec, facteurMax = 1) {
  const net = budgetSec - TRANSITION * nbTransitions(blocks);
  let f = ctx.facteur || 1, r;
  for (;;) {
    r = remplir(blocks.flatMap((b) => unites(b, ctx, byId, f)), net);
    if (r !== 'pas-assez' || f >= facteurMax) break;
    f = Math.min(facteurMax, f * 1.25);
  }
  return { r, facteur: f };
}

function nominal(blocks, ctx, byId) {
  let t = 0;
  for (const b of blocks) {
    const ex = exDuBloc(b, byId);
    for (const s of b.steps) t += (s.chain ? s.sec : s.sec || nominalEtape(ex, ctx)) + (s.chain ? 0 : TRANSITION);
  }
  return t;
}

// ---------- Douleur ----------
const fragile = (ex, ctx) => ctx.douleurs.some((d) => sollicite(ex).has(d.zone));
function messagesDouleur(ctx, alertes) {
  if (!ctx.douleurs.length) return;
  for (const d of ctx.douleurs) {
    const nom = labelZone(d.zone) + (d.cote ? (d.cote === 'D' ? ' côté droit' : ' côté gauche') : '');
    alertes.push(d.mode === 'eviter'
      ? `À éviter, ${nom} : aucun exercice ne sollicite cette zone.${d.force ? ` À ${d.intensite}/10, l'appli évite la zone même si tu voulais la soulager.` : ''}`
      : `À soulager, ${nom} : quelques mouvements doux, sans force ni charge. Reste sous 5/10, et arrête l'exercice si la douleur monte.`);
  }
  alertes.push(ALERTE_DOULEUR);
}

// ---------- Génération ----------
export function generer(input, library, journal = [], opts = {}) {
  const seed = opts.seed ?? Math.floor(Math.random() * 1e9);
  const rand = rng(seed);
  const ctx = contexte(input, library, journal);
  const byId = new Map(library.map((e) => [e.id, e]));
  const budget = Math.round(input.duree) * 60;
  const c = ctx.contraintes;
  const maxEx = c.maxExercices ? Math.max(2, c.maxExercices) : Infinity;
  const alertes = [], notes = [];

  // Routine fixe : exercices et ordre imposés, seules les durées s'ajustent.
  if (input.routine && input.routine.length) {
    const prevus = input.routine.map((id) => byId.get(id)).filter(Boolean);
    const gardes = prevus.filter((e) => compatibleDouleur(e, ctx.douleurs));
    if (gardes.length < 2) {
      const s = generer({ ...input, routine: null, routineNom: null }, library, journal, opts);
      s.notes.unshift('La routine ne convient pas aux douleurs déclarées : voici une séance adaptée à la place.');
      return s;
    }
    if (gardes.length < prevus.length) notes.push(`Retiré à cause de la douleur : ${prevus.filter((e) => !gardes.includes(e)).map((e) => e.n).join(' ; ')}.`);
    messagesDouleur(ctx, alertes);
    const blocks = gardes.map((e) => bloc(e, { douleur: fragile(e, ctx) }));
    const res = ajusterDurees(blocks, ctx, byId, budget, 16);
    if (res.r !== 'ok') throw new Error(`Impossible d'ajuster la routine (${res.r})`);
    ctx.facteur = res.facteur;
    notes.push(`Routine fixe : ${blocks.length} exercices enchaînés, environ ${Math.round((budget - TRANSITION * nbTransitions(blocks)) / blocks.length)} s chacun.`);
    return { id: 's' + Date.now().toString(36), creeLe: new Date().toISOString(), seed, params: JSON.parse(JSON.stringify(input)), ctx, duree: input.duree, blocks, alertes, notes, totalSec: dureeTotale(blocks) };
  }

  // Blocs imposés (ouverture, protocole, force, clôture), du plus au moins indispensable.
  const fixes = [];
  const optionnels = [];
  const add = (ex, opt = true, extra) => {
    if (!ex) return null;
    const b = bloc(ex, extra);
    fixes.push(b);
    if (opt) optionnels.push(b);
    return b;
  };
  // Tirage d'exercices dans une liste, en écartant les plus récents (avec une part de hasard).
  const tirer = (ids, n) => ids.map((id) => byId.get(id))
    .filter((e) => e && respecteContraintes(e, ctx) && !(ctx.contraintes.sansFlexion && e.flexion))
    .map((e) => [e, penaliteRepetition(e.id, ctx) + 1.5 * rand()])
    .sort((a, b) => a[1] - b[1]).slice(0, n).map((x) => x[0]);
  const ritualSoir = !ctx.activation && (ctx.passif || ctx.objectif === 'relax');
  if (ritualSoir) {
    const [ouv] = tirer(OUVERTURES, 1);
    add(ouv || byId.get('respiration-ventrale'), false, { role: 'ouverture' });
    const mur = byId.get('jambes-au-mur');
    add(respecteContraintes(mur, ctx) ? mur : byId.get('respiration-jambes-surelevees'), false);
  }
  // Un exercice par axe de gainage : ventre, planche, côtés, dos, pompes.
  const axes = (n) => tirer(ctx.choixGainage.map((x) => tirer(x.ids, 1)[0]?.id).filter(Boolean), n);
  if (ctx.gainage) {
    for (const e of tirer(DEBUT_GAINAGE, 1)) add(e, true, { role: 'debut' });
    for (const e of axes(input.duree >= 12 ? 4 : input.duree >= 8 ? 3 : 2)) add(e, true, { role: 'gainage' });
    if (input.duree >= 7) for (const e of tirer(FIN_GAINAGE, 1)) add(e, true, { role: 'fin' });
    notes.push('Ordre : on mobilise la colonne, on renforce, puis on relâche. Expire pendant l\'effort, sans bloquer le souffle.');
    if (ctx.moment === 'soir') notes.push('Plutôt le matin ou en journée : le soir, garde au moins une heure avant de dormir.');
  }
  if (ctx.objectif === 'mob' && !ctx.passif) {
    // règle 5 : protocole 90/90 tant que la dose hebdomadaire (15 min) n'est pas atteinte
    const douleurBas = ctx.douleurs.some((d) => ['hanches', 'jambes', 'post', 'dos'].includes(d.zone)); // ni contraction maximale ni force
    if (input.duree >= 10 && !douleurBas && ctx.doseFaite < 15) {
      const p = blocProtocole(byId);
      fixes.push(p); optionnels.push(p);
    }
    if (input.duree >= 15 && !douleurBas) for (const e of tirer(LIFTOFFS, 1)) add(e, true, { role: 'liftoff' });
    if (input.duree >= 12) for (const e of axes(1)) add(e, true, { role: 'gainage' }); // gainage profond
    if (input.duree >= 12 && ctx.forceSemaine < 2 && !douleurBas) { // règle 6
      // un exercice par échelle de progression, au palier actuel (ou plus simple s'il ne convient pas)
      const possibles = ctx.choixForce.map((x) => x.ids.find((id) => byId.get(id) && respecteContraintes(byId.get(id), ctx))).filter(Boolean);
      const forces = tirer(possibles, input.duree >= 18 ? 2 : 1);
      for (const e of forces) add(e, true, { role: 'force', poidsDuCorps: e.materiel !== 'kettlebell' });
      if (forces.length) notes.push(`Renforcement : séance ${ctx.forceSemaine + 1} sur 2 cette semaine${ctx.jambesLourdes ? ', au poids du corps (jambes lourdes récemment)' : ''}.`);
    }
  }
  if (ctx.objectif === 'mob' && ctx.passif && input.duree >= 8 && ctx.doseFaite < 15) {
    // une tenue passive en rotation externe, en alternant les positions
    const tenues = library.filter((e) => e.rotExt && e.t === 'stat' && e.z.includes('hanches') && !e.actif && (e.id === '9090-passif' || admissible(e, ctx))).map((e) => e.id);
    for (const e of tirer(tenues, 1)) add(e);
  }
  while (fixes.length > maxEx && optionnels.length) {
    const b = optionnels.pop();
    fixes.splice(fixes.indexOf(b), 1);
  }

  // Candidats
  const dejaPris = new Set(fixes.map((b) => b.exId));
  // en mobilité, les exercices de renforcement gardent leur créneau : ils ne servent pas aussi de remplissage
  const reserves = new Set(ctx.objectif === 'mob' && !ctx.passif && input.duree >= 12 ? ctx.choixForce.flatMap((x) => x.ids) : []);
  const pool = library.filter((e) => !dejaPris.has(e.id) && !reserves.has(e.id) && admissible(e, ctx));
  // Douleur : si trop peu d'exercices restent, on complète par des mouvements doux, puis la respiration.
  if ((ctx.douleurs.length || ctx.gainage) && nominal([...fixes, ...pool.map((e) => bloc(e))], ctx, byId) < budget * 1.5) {
    const doux = library.filter((e) => !dejaPris.has(e.id) && !pool.includes(e) && !e.interne && !e.actif && e.t !== 'force' && e.t !== 'roll'
      && (!e.role || (e.role === 'ouverture' && !ritualSoir)) && !((ctx.activation || ctx.reveil) && e.t === 'stat' && !e.role) && respecteContraintes(e, ctx));
    pool.push(...doux);
    if (doux.length && (ctx.activation || ctx.reveil)) alertes.push("Peu d'exercices d'échauffement conviennent à cette douleur : la séance est complétée par des mouvements doux. Si tu dois courir ou rouler, demande-toi s'il vaut mieux reporter.");
  }
  const plafond = maxSoulager(input.duree);
  const rollMax = ctx.activation || ctx.reveil ? 0 : ctx.objectif === 'mob' ? 1 : 2;
  const choisis = [];
  const scores = new Map();
  const meilleur = () => {
    const tous = [...fixes, ...choisis];
    const nRoll = tous.filter((b) => b.t === 'roll').length;
    let best = null, bs = -Infinity;
    for (const e of pool) {
      if (tous.some((b) => b.exId === e.id)) continue;
      if (e.t === 'roll' && nRoll >= rollMax) continue;
      if (ctx.douleurs.some((d) => e.z.includes(d.zone) && tous.filter((b) => b.z.includes(d.zone)).length >= plafond)) continue;
      const s = score(e, ctx, tous, rand);
      if (s > bs) { bs = s; best = e; }
    }
    if (best) scores.set(best.id, bs);
    return best;
  };
  const ajouter = () => {
    if (fixes.length + choisis.length >= maxEx) return false;
    const e = meilleur();
    if (!e) return false;
    choisis.push(bloc(e, { douleur: fragile(e, ctx) }));
    return true;
  };
  // Équilibre : un exercice d'épaules et un du haut du dos dans chaque séance de mobilité.
  if (ctx.objectif === 'mob' && input.duree >= 10) for (const z of ['epaules', 'thorax']) {
    if (fixes.length + choisis.length >= maxEx || [...fixes, ...choisis].some((b) => b.z[0] === z)) continue;
    const candidats = pool.filter((e) => e.z.includes(z) && !e.z.includes('hanches') && !choisis.some((b) => b.exId === e.id) && !(e.t === 'roll' && rollMax < 1)
      && !ctx.douleurs.some((d) => e.z.includes(d.zone))).map((e) => [e, score(e, ctx, [...fixes, ...choisis], rand) - penaliteRepetition(e.id, ctx)]).sort((a, b) => b[1] - a[1]);
    if (!candidats.length) continue;
    choisis.push(bloc(candidats[0][0], { douleur: fragile(candidats[0][0], ctx) }));
    scores.set(candidats[0][0].id, 10); // retiré en dernier si la séance déborde
  }
  while (nominal([...fixes, ...choisis], ctx, byId) < budget) if (!ajouter()) break;

  // Ajustement : ajoute ou retire des exercices jusqu'à ce que les durées tombent pile.
  let res, blocks, plusDAjout = false;
  for (let i = 0; i < 80; i++) {
    blocks = ordonner([...fixes, ...choisis], ctx);
    res = ajusterDurees(blocks, ctx, byId, budget, plusDAjout ? 16 : 1);
    if (res.r === 'ok') break;
    if (res.r === 'trop') {
      plusDAjout = true;
      if (choisis.length) {
        let w = 0;
        choisis.forEach((b, j) => { if ((scores.get(b.exId) ?? 0) < (scores.get(choisis[w].exId) ?? 0)) w = j; });
        choisis.splice(w, 1);
      } else if (optionnels.length) {
        const b = optionnels.pop();
        fixes.splice(fixes.indexOf(b), 1);
      } else break;
    } else if (plusDAjout || !ajouter()) {
      plusDAjout = true;
    }
  }
  if (res.r === 'pas-assez') { // trop peu d'exercices pour la durée : on allonge aussi le gainage
    ctx.sansPlafond = true;
    res = ajusterDurees(blocks, ctx, byId, budget, 16);
    if (res.r === 'ok') alertes.push('Peu d\'exercices pour cette durée : les efforts sont longs. Repose-toi dès que la position se dégrade.');
  }
  if (res.r !== 'ok') throw new Error(`Impossible d'ajuster la séance (${res.r})`);
  ctx.facteur = res.facteur;

  // Messages
  messagesDouleur(ctx, alertes);
  if (ctx.cible) notes.push(`Zone travaillée davantage : ${labelZone(ctx.cible)}.`);
  if (ctx.lectureSport.length) notes.push('Adapté au sport : ' + ctx.lectureSport.join(' ; ') + '.');
  if (ctx.priorites.length) notes.push('Priorités du dernier test : ' + [...new Set(ctx.priorites.map((p) => labelZone(p.source) + (p.cote ? ' ' + p.cote : '')))].join(', ') + '.');
  const rotSec = secRotExt(blocks, byId);
  if (!ctx.activation && !ctx.reveil && !ctx.gainage) notes.push(`Rotation externe de hanche : ${ctx.doseFaite} min cette semaine (objectif 10–15), cette séance en apporte ${Math.round(rotSec / 60 * 10) / 10} min.`);
  if (ctx.passif) notes.push('Séance du soir : uniquement du passif, sans contraction ni charge.');

  return {
    id: 's' + Date.now().toString(36),
    creeLe: new Date().toISOString(),
    seed,
    params: JSON.parse(JSON.stringify(input)),
    ctx,
    duree: input.duree,
    blocks,
    alertes,
    notes,
    totalSec: dureeTotale(blocks),
  };
}

export function secRotExt(blocks, byId) {
  let t = 0;
  for (const b of blocks) for (const s of b.steps) if (byId.get(s.exId || b.exId)?.rotExt) t += s.sec;
  return t;
}

// ---------- Remplacement ----------
export function alternatives(session, uidBloc, library) {
  const b = session.blocks.find((x) => x.uid === uidBloc);
  if (!b || b.kind === 'protocole') return [];
  const ctx = session.ctx;
  const ex = library.find((e) => e.id === b.exId);
  const pris = new Set(session.blocks.map((x) => x.exId));
  return library.filter((a) => {
    if (pris.has(a.id) || a.interne) return false;
    if (b.role === 'ouverture') return OUVERTURES.includes(a.id) && respecteContraintes(a, ctx);
    if (b.role === 'cloture') return a.role === b.role && respecteContraintes(a, ctx);
    if (b.role === 'debut') return DEBUT_GAINAGE.includes(a.id) && respecteContraintes(a, ctx);
    if (b.role === 'fin') return FIN_GAINAGE.includes(a.id) && respecteContraintes(a, ctx);
    if (b.role === 'gainage') return ctx.choixGainage.some((x) => x.ids.includes(a.id)) && respecteContraintes(a, ctx);
    if (b.role === 'liftoff') return LIFTOFFS.includes(a.id) && respecteContraintes(a, ctx);
    if (b.role === 'force') return [...(ctx.choixForce || []).flatMap((x) => x.ids), ...FORCE_PDC].includes(a.id) && respecteContraintes(a, ctx);
    return admissible(a, ctx) && a.t === ex.t && a.z.some((z) => ex.z.includes(z));
  }).sort((x, y) => (y.z[0] === ex.z[0]) - (x.z[0] === ex.z[0]) || (y.pos === ex.pos) - (x.pos === ex.pos) || y.p - x.p);
}

/** Remplace un bloc par une alternative de même zone et même type, puis recalcule les durées. */
export function remplacer(session, uidBloc, library) {
  const byId = new Map(library.map((e) => [e.id, e]));
  const i = session.blocks.findIndex((x) => x.uid === uidBloc);
  if (i < 0) return null;
  const ancien = session.blocks[i];
  const essais = [...(ancien.essais || []), ancien.exId];
  let alts = alternatives(session, uidBloc, library);
  const neufs = alts.filter((a) => !essais.includes(a.id));
  if (neufs.length) alts = neufs; else if (!alts.length) return null;
  const ctx = { ...session.ctx, facteur: 1 };
  for (const a of alts) {
    const nb = bloc(a, { role: ancien.role, essais: neufs.length ? essais : [], douleur: fragile(a, ctx) });
    const blocks = session.blocks.map((x, j) => (j === i ? nb : x)).map((x) => ({ ...x, steps: x.steps.map((s) => ({ ...s })) }));
    const res = ajusterDurees(blocks, ctx, byId, session.duree * 60, 16);
    if (res.r === 'ok') {
      return { ...session, blocks, ctx: { ...ctx, facteur: res.facteur }, totalSec: dureeTotale(blocks) };
    }
  }
  return null;
}
