// Import d'exercices en masse : texte collé (tableur, Notes) ou fichier CSV / JSON.
// Une ligne par exercice, colonnes séparées par « ; », tabulation ou « , ».
// Les valeurs sont tolérantes : « Hanches », « hanche », « Épaules », « oui », « x »…

export const COLONNES = ['nom', 'zones', 'objectifs', 'type', 'materiel', 'cotes', 'actif', 'consigne', 'activation', 'prioritaire', 'source'];

export const MODELE_CSV = [
  'Nom;Zones;Objectifs;Type;Matériel;Côtés;Actif;Consigne;Activation;Prioritaire',
  "Étirement du psoas debout;hanches;relax, post;statique;aucun;oui;non;Fente debout, bassin rentré, avance doucement la hanche arrière. Respire.;;non",
  'Swing kettlebell léger;post, hanches;mob;force;kettlebell;non;oui;Charnière de hanche, dos neutre, la hanche propulse la cloche.;course;non',
  "Cercles d'épaules au bâton;épaules;mob;dynamique;aucun;non;non;Bâton tenu large, passe-le devant puis derrière sans plier les coudes.;velo;oui",
].join('\n');

const sansAccent = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const ALIAS_COLONNES = {
  nom: ['nom', 'n', 'name', 'exercice', 'intitule'],
  zones: ['zones', 'zone', 'z'],
  objectifs: ['objectifs', 'objectif', 'o', 'usage'],
  type: ['type', 't'],
  materiel: ['materiel', 'equipement', 'm'],
  cotes: ['cotes', 'cote', 'd/g', 'bilateral', 'unilateral'],
  actif: ['actif', 'active'],
  consigne: ['consigne', 'consignes', 'c', 'description', 'instructions'],
  activation: ['activation', 'avant sport', 'echauffement'],
  prioritaire: ['prioritaire', 'p', 'priorite', 'favori'],
  source: ['source', 's'],
};
function colonne(entete) {
  const e = sansAccent(entete);
  return Object.keys(ALIAS_COLONNES).find((k) => ALIAS_COLONNES[k].includes(e)) || null;
}

const ZONES = [
  [/hanch|psoas|fessi|adduct|bassin/, 'hanches'], [/^dos|lomba|colonne|bas du dos/, 'dos'],
  [/thora|haut du dos|torse|cote/, 'thorax'], [/epaul|overhead/, 'epaules'], [/cou|nuque|cervic/, 'cou'],
  [/jamb|mollet|quadri|chevil|genou|pied/, 'jambes'], [/post|ischio|chaine/, 'post'],
  [/ventre|abdo|gainage|tronc/, 'tronc'], [/bras|poignet|avant-bras|coude/, 'bras'], [/global|tout le corps|corps entier/, 'global'],
];
const OBJ = [[/gainage|pilates|renfo/, 'gainage'], [/relax|detente|soir|coucher|sommeil/, 'relax'], [/mob|fond|matin/, 'mob'], [/post|recup|apres/, 'post']];
const TYPES = [[/^dyn/, 'dyn'], [/^stat|etire|tenu/, 'stat'], [/roul|roll|foam/, 'roll'], [/force|renfo|charge/, 'force']];
const MAT = [[/roul|foam/, 'rouleau'], [/kettle|^kb|halt|charge/, 'kettlebell'], [/mur|porte/, 'mur'], [/banc|marche|box|chaise|canape/, 'banc'], [/aucun|sans|^$|poids du corps|rien|-/, 'aucun']];

function liste(val, table, sep) {
  const v = sansAccent(val);
  if (!v) return [];
  if (/^(tous|toutes|tout|all)$/.test(v) && table === OBJ) return ['relax', 'mob', 'post'];
  const morceaux = v.split(sep === ',' ? /[/|+&]| et / : /[,/|+&]| et /).map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const m of morceaux) {
    const hit = table.find(([re]) => re.test(m));
    if (hit && !out.includes(hit[1])) out.push(hit[1]);
    else if (!hit) out.push('?' + m);
  }
  return out;
}
function un(val, table) {
  const v = sansAccent(val);
  const hit = table.find(([re]) => re.test(v));
  return hit ? hit[1] : null;
}
function bool(val) {
  const v = sansAccent(val);
  if (!v) return null;
  if (/^(oui|o|x|1|true|vrai|yes|y|d\/g|dg|d-g|les deux|2 cotes|✓|✔)$/.test(v)) return true;
  if (/^(non|n|0|false|faux|no|-)$/.test(v)) return false;
  return null;
}
function activations(val) {
  const v = sansAccent(val);
  const out = [];
  if (/cours|run|footing|les deux|tous|2/.test(v)) out.push('course');
  if (/velo|bike|zwift|cycl|les deux|tous|2/.test(v)) out.push('velo');
  return out;
}

/** Découpe une ligne CSV en gérant les guillemets. */
function decouper(ligne, sep) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < ligne.length; i++) {
    const ch = ligne[i];
    if (q) {
      if (ch === '"' && ligne[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"' && !cur.trim()) q = true;
    else if (ch === sep) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Convertit une ligne brute (objet par nom de colonne) en exercice, avec erreurs et avertissements. */
function versExercice(brut, sep) {
  const erreurs = [], avertissements = [];
  const nom = String(brut.nom ?? brut.n ?? '').trim();
  if (!nom) erreurs.push('nom manquant');

  let z = Array.isArray(brut.z) ? brut.z : liste(brut.zones, ZONES, sep);
  const zInconnues = z.filter((x) => x.startsWith('?'));
  z = z.filter((x) => !x.startsWith('?'));
  if (zInconnues.length) avertissements.push(`zone inconnue : ${zInconnues.map((x) => x.slice(1)).join(', ')}`);
  if (!z.length) erreurs.push('aucune zone reconnue (hanches, dos, thorax, épaules, cou, jambes, chaîne post., bras, ventre, global)');

  let t = brut.t || un(brut.type, TYPES);
  if (!t) { t = 'dyn'; avertissements.push('type absent ou inconnu : dynamique par défaut'); }

  let o = Array.isArray(brut.o) ? brut.o : liste(brut.objectifs, OBJ, sep).filter((x) => !x.startsWith('?'));
  if (!o.length) {
    o = { stat: ['relax', 'post'], roll: ['post'], force: ['mob'], dyn: ['mob'] }[t];
    avertissements.push(`objectif absent : ${o.join(' + ')} d'après le type`);
  }

  let materiel = brut.materiel && /^(aucun|rouleau|kettlebell|mur|banc)$/.test(brut.materiel) ? brut.materiel : un(brut.materiel, MAT);
  if (!materiel) materiel = t === 'roll' ? 'rouleau' : 'aucun';
  const cotes = typeof brut.cotes === 'boolean' ? brut.cotes : bool(brut.cotes) ?? false;
  const actifLu = typeof brut.actif === 'boolean' ? brut.actif : bool(brut.actif);
  const actif = t === 'force' ? true : actifLu ?? false;
  const p = typeof brut.p === 'boolean' ? brut.p : bool(brut.prioritaire ?? brut.p) ?? false;
  const activation = Array.isArray(brut.activation) ? brut.activation : activations(brut.activation);
  const consigne = String(brut.consigne ?? brut.c ?? '').trim();
  if (!consigne) avertissements.push('consigne vide');

  return {
    erreurs, avertissements,
    ex: {
      n: nom, z, o, t, materiel, cotes, actif, p, activation,
      c: consigne || 'Mouvement lent et contrôlé, sans douleur.',
      s: String(brut.source ?? brut.s ?? 'Import en masse').trim() || 'Import en masse',
    },
  };
}

/**
 * Analyse un texte collé ou le contenu d'un fichier.
 * Retourne [{ ligne, ex, erreurs, avertissements }].
 */
export function analyserTexte(texte) {
  const brut = String(texte || '').replace(/^﻿/, '').trim();
  if (!brut) return [];
  if (brut.startsWith('[') || brut.startsWith('{')) {
    let data;
    try { data = JSON.parse(brut); } catch (e) { return [{ ligne: 1, ex: null, erreurs: ['JSON invalide : ' + e.message], avertissements: [] }]; }
    const arr = Array.isArray(data) ? data : data.exercicesPerso || data.bibliotheque || data.exercices || [data];
    return arr.map((o, i) => {
      if (estFicheVideo(o)) { const r = depuisFiche(o); delete r.ex.id; return { ligne: i + 1, ...r }; }
      const norm = {};
      for (const [k, v] of Object.entries(o || {})) norm[colonne(k) || k] = v;
      return { ligne: i + 1, ...versExercice(norm, ',') };
    });
  }
  const lignes = brut.split(/\r?\n/).filter((l) => l.trim());
  const sep = lignes[0].includes('\t') ? '\t' : lignes[0].includes(';') ? ';' : ',';
  const premiere = decouper(lignes[0], sep);
  const entete = premiere.map(colonne);
  const aEntete = entete.includes('nom');
  const ordre = aEntete ? entete : COLONNES;
  return lignes.slice(aEntete ? 1 : 0).map((l, i) => {
    const cells = decouper(l, sep);
    const o = {};
    ordre.forEach((k, j) => { if (k && cells[j] !== undefined) o[k] = cells[j]; });
    return { ligne: i + (aEntete ? 2 : 1), ...versExercice(o, sep) };
  });
}

/**
 * Prépare l'import : les lignes valides deviennent des exercices perso.
 * Même nom qu'un exercice perso existant → mise à jour ; même nom qu'un exercice
 * de la bibliothèque de base → ignoré.
 */
export function planImport(resultats, persoExistants = [], base = []) {
  const cle = (n) => sansAccent(n).replace(/[^a-z0-9]+/g, ' ').trim();
  const nomsBase = new Set(base.flatMap((e) => [e.n, e.vo].filter(Boolean).map(cle)));
  const perso = new Map(persoExistants.map((e) => [cle(e.n), e]));
  const vus = new Map();
  const ignores = [];
  for (const r of resultats) {
    if (!r.ex || r.erreurs.length) continue;
    const k = cle(r.ex.n);
    if (nomsBase.has(k)) { ignores.push({ ligne: r.ligne, nom: r.ex.n, raison: 'déjà dans la bibliothèque' }); continue; }
    vus.set(k, r); // en cas de doublon dans la liste, la dernière ligne gagne
  }
  const ajouts = [], majs = [];
  let n = 0;
  for (const [k, r] of vus) {
    const exist = perso.get(k);
    if (exist) majs.push({ ...exist, ...r.ex, id: exist.id });
    else ajouts.push({ ...r.ex, id: 'perso-' + Date.now().toString(36) + '-' + (n++).toString(36) });
  }
  return { ajouts, majs, ignores, erreurs: resultats.filter((r) => r.erreurs.length) };
}

// ---------- Fiches « vidéo » (format avec nom, zone, type mobilite_active, lateralise, volume…) ----------

export function estFicheVideo(o) {
  return !!o && typeof o === 'object' && ('lateralise' in o || 'position_depart' in o || 'source_url' in o
    || /^(mobilite_|renforcement|excentrique|maintien|etirement)/.test(sansAccent(o.type)));
}

const TYPE_FICHE = {
  mobilite_active: { t: 'dyn', actif: true }, mobilite_dynamique: { t: 'dyn', actif: false },
  mobilite_passive: { t: 'stat', actif: false }, etirement: { t: 'stat', actif: false }, etirement_statique: { t: 'stat', actif: false },
  excentrique: { t: 'force', actif: true }, renforcement: { t: 'force', actif: true }, maintien_charge: { t: 'force', actif: true },
  auto_massage: { t: 'roll', actif: false }, rouleau: { t: 'roll', actif: false },
};
const ZONE_FICHE = { tronc: null, gainage: null, nuque: 'cou', 'chaine-posterieure': 'post', 'chaine posterieure': 'post', ischios: 'post' };
// Matériel de la fiche → matériel de l'appli (profil : rouleau + kettlebell 12 kg).
const MAT_FICHE = [
  [/tapis|brique|coussin|serviette|mini-?elastique|elastique|canape|support|chaise/, 'aucun'],
  [/foam|rouleau/, 'rouleau'], [/kettle|kb|haltere|charge|poids/, 'kettlebell'], [/mur/, 'mur'], [/banc|box|marche/, 'banc'],
];
const CIBLES_MUSCLES = [
  [/adduct/, 'adducteurs'], [/psoas|flechisseur/, 'flechisseurs'], [/fessi|abduct/, 'fessiers'],
  [/ischio/, 'ischios'], [/quadri/, 'quadriceps'], [/mollet|soleaire/, 'mollets'], [/chevil/, 'chevilles'],
  [/dorsa|trapez|rhomb|haut du dos/, 'hautdos'], [/poignet|avant-bras/, 'poignets'],
];

/** Convertit une fiche vidéo en exercice de l'appli. */
export function depuisFiche(f) {
  const erreurs = [], avertissements = [];
  const nom = String(f.nom || f.n || '').trim();
  if (!nom) erreurs.push('nom manquant');
  const ty = TYPE_FICHE[sansAccent(f.type)] || null;
  if (!ty) avertissements.push(`type « ${f.type} » inconnu : dynamique par défaut`);
  const { t, actif } = ty || { t: 'dyn', actif: false };

  const zonesBrutes = [].concat(f.zone || f.zones || []);
  const z = [];
  for (const zb of zonesBrutes) {
    const k = sansAccent(zb);
    const m = k in ZONE_FICHE ? ZONE_FICHE[k] : (ZONES.find(([re]) => re.test(k)) || [])[1];
    if (m && !z.includes(m)) z.push(m);
    else if (!m) avertissements.push(`zone « ${zb} » ignorée`);
  }
  if (!z.length) erreurs.push('aucune zone reconnue');

  const mats = [];
  for (const mb of [].concat(f.materiel || [])) {
    const m = (MAT_FICHE.find(([re]) => re.test(sansAccent(mb))) || [])[1];
    if (m && m !== 'aucun' && !mats.includes(m)) mats.push(m);
  }
  const position = sansAccent(f.position_depart);
  if (/\bmur\b/.test(position) && !mats.includes('mur')) mats.push('mur');
  const muscles = [].concat(f.muscles || []).map(sansAccent).join(' ');
  const cibles = CIBLES_MUSCLES.filter(([re]) => re.test(muscles)).map(([, c]) => c);
  const rotExt = /rotateurs? externes?/.test(muscles);

  // Objectifs : le travail actif et le renforcement servent la mobilité ;
  // le dynamique doux peut aussi servir après le sport.
  const o = t === 'stat' ? ['relax', 'post'] : t === 'roll' ? ['post'] : actif ? ['mob'] : ['mob', 'post'];

  const v = f.volume || {};
  const vol = v.reps ? `${v.series || 1} × ${v.reps}${v.par_cote ? ' par côté' : ''}`
    : v.duree_s ? `${v.series || 1} × ${v.duree_s} s${v.par_cote ? ' par côté' : ''}` : '';
  const facultatif = [].concat(f.materiel || []).some((m) => /elastique/.test(sansAccent(m))) ? ' Élastique facultatif.' : '';
  const c = [f.position_depart, f.consigne].filter(Boolean).map((s) => String(s).trim().replace(/\.?$/, '.')).join(' ')
    + (vol ? ` ${vol}${v.source === 'suggestion' ? ' (volume suggéré)' : ''}.` : '') + facultatif;

  return {
    erreurs, avertissements,
    ex: {
      id: f.id ? 'video-' + String(f.id) : undefined,
      n: nom, z, o, t, actif, cotes: !!f.lateralise, p: false, activation: [], cibles, rotExt,
      materiel: mats[0] || 'aucun', materiels: mats.length > 1 ? mats : undefined,
      c, s: 'Vidéo' + (f.source_url ? ' Instagram' : ''), url: f.source_url || undefined,
      niveau: f.niveau || undefined, muscles: f.muscles || undefined,
    },
  };
}
