// Progression : des échelles d'exercices, du plus simple au plus exigeant.
// On monte d'un palier après 3 séances réussies, on redescend si c'est dur deux
// fois de suite ou après 4 semaines sans pratique.
import { exercicesDeEntree } from './stats.js';
import { addDays } from './dates.js';

export const SEANCES_PAR_PALIER = 3;
const PAUSE = 28; // jours

export const ECHELLES = [
  { id: 'squat', nom: 'Squat profond', force: true, paliers: [['yogi-squat'], ['goblet-squat-tenu']] },
  { id: 'lateral', nom: 'Squat sur le côté', force: true, paliers: [['cossack-squat'], ['cossack-leste']] },
  { id: 'fente', nom: 'Fente', force: true, paliers: [['fente-en-extension'], ['deep-split-squat'], ['video-fente-mur-charge']] },
  { id: 'appui', nom: 'Fessiers, une jambe', force: true, paliers: [['glute-bridge-on-heels'], ['pil-pont-une-jambe'], ['single-leg-rdl'], ['hip-airplane']] },
  { id: 'pigeon', nom: 'Pigeon', force: true, premier: 1, paliers: [['pigeon-dynamique-avec-respiration', 'pigeon-stretch'], ['loaded-pigeon']] },
  { id: 'epaules', nom: 'Épaules', paliers: [['prone-shoulder-external-rotations'], ['table-inversee'], ['table-reach-crab-reach']] },
  { id: 'ventre', nom: 'Ventre, sur le dos', gainage: true, paliers: [['pil-toe-taps'], ['pil-dead-bug'], ['pil-dead-bug-kb', 'pil-single-leg-stretch', 'pil-hundred']] },
  { id: 'planche', nom: 'Planche', gainage: true, paliers: [['pil-planche-genoux'], ['pil-planche', 'pil-bear'], ['pil-leg-pull']] },
  { id: 'cote', nom: 'Gainage sur le côté', gainage: true, paliers: [['pil-side-plank-genoux'], ['pil-side-plank']] },
  { id: 'dos', nom: 'Dos profond', gainage: true, paliers: [['pil-bird-dog', 'pil-dart'], ['pil-swimming']] },
  { id: 'pompes', nom: 'Pompes', gainage: true, paliers: [['pil-pompe-genoux'], ['pil-pompe']] },
];

/** Palier atteint et séances réussies, pour chaque échelle. */
export function niveaux(journal, library, date) {
  const etat = Object.fromEntries(ECHELLES.map((e) => [e.id, { palier: 0, reussies: 0, dures: 0, derniere: null }]));
  const pause = (n, d) => {
    if (n.derniere && n.palier && addDays(n.derniere, PAUSE) < d) { n.palier--; n.reussies = 0; n.dures = 0; }
  };
  const entrees = journal.filter((e) => e.date <= date).sort((a, b) => a.date.localeCompare(b.date));
  for (const e of entrees) {
    const ids = new Set(exercicesDeEntree(e, library).map((x) => x.id));
    const difficile = e.effort === 'dur' || (e.douleurs || []).some((d) => d.apres != null && d.apres > (d.avant ?? 0));
    for (const ech of ECHELLES) {
      const r = ech.paliers.findLastIndex((p) => p.some((id) => ids.has(id)));
      if (r < 0) continue;
      const n = etat[ech.id];
      pause(n, e.date);
      n.derniere = e.date;
      if (r > n.palier) { n.palier = r; n.reussies = 0; n.dures = 0; } // déjà pratiqué : on part de là
      if (r < n.palier) continue;
      if (difficile) {
        n.reussies = 0;
        if (++n.dures >= 2) { n.palier = Math.max(0, n.palier - 1); n.dures = 0; }
      } else {
        n.dures = 0;
        n.reussies += e.effort === 'facile' ? 2 : 1;
        if (n.reussies >= SEANCES_PAR_PALIER && n.palier < ech.paliers.length - 1) { n.palier++; n.reussies = 0; }
      }
    }
  }
  for (const n of Object.values(etat)) pause(n, date);
  return etat;
}

/** Exercices trop avancés pour l'instant. */
export const tropAvances = (niv) => ECHELLES.flatMap((e) => e.paliers.slice(niv[e.id].palier + 1).flat());

/** Pour chaque échelle de force, les exercices du palier actuel au plus simple. */
export const choixForce = (niv) => ECHELLES.filter((e) => e.force).map((e) => ({
  echelle: e.id, ids: e.paliers.slice(e.premier || 0, niv[e.id].palier + 1).reverse().map((p) => p[0]),
})).filter((x) => x.ids.length);

/** Gainage : tous les exercices des paliers atteints, une échelle = un axe de travail. */
export const choixGainage = (niv) => ECHELLES.filter((e) => e.gainage).map((e) => ({
  echelle: e.id, ids: e.paliers.slice(0, niv[e.id].palier + 1).reverse().flat(),
}));

/** Phrase de progression pour un exercice (« palier 1 sur 2… »), ou null. */
export function progressionDe(exId, niv, nomDe = (id) => id) {
  const ech = ECHELLES.find((e) => e.paliers.some((p) => p.includes(exId)));
  if (!ech || !niv) return null;
  const r = ech.paliers.findIndex((p) => p.includes(exId)), n = niv[ech.id];
  const t = `${ech.nom} : palier ${r + 1} sur ${ech.paliers.length}`;
  if (r !== n.palier || r === ech.paliers.length - 1) return t + '.';
  const reste = Math.max(1, SEANCES_PAR_PALIER - n.reussies);
  return `${t}. Encore ${reste} séance${reste > 1 ? 's' : ''} réussie${reste > 1 ? 's' : ''} avant : ${nomDe(ech.paliers[r + 1][0]).toLowerCase()}.`;
}
