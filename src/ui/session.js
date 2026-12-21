// Séance en cours de préparation (partagée entre Accueil, Générer et Minuteur).
import { state, sauver, bibliotheque, prioritesActuelles, hanchesActuelles } from '../store.js';
import { generer, remplacer } from '../engine/generator.js';
import { douleursDuJour } from './douleur.js';
import { iso, momentFromHour } from '../engine/dates.js';

export const courant = { params: null, session: null };

export function paramsParDefaut() {
  const moment = momentFromHour();
  const dp = state.reglages.derniersParams || {};
  return {
    duree: dp.duree || 12,
    objectif: moment === 'soir' ? 'relax' : 'mob',
    moment,
    contraintes: {},
    douleurs: douleursDuJour(),
    cible: null,
    sport: null,
  };
}

export function preparer(params) {
  courant.params = { ...paramsParDefaut(), ...params };
  return regenerer();
}

/** Construit une séance. `autre` : écarte les exercices de la proposition affichée. */
export function regenerer(autre = false) {
  const p = courant.params || (courant.params = paramsParDefaut());
  const eviter = autre && courant.session ? courant.session.blocks.map((b) => b.exId) : [];
  try {
    courant.session = generer({ ...p, date: iso(), priorites: prioritesActuelles(), hanches: hanchesActuelles(), recents: state.recents || [], eviter }, bibliotheque(), state.journal);
  } catch (e) {
    console.error(e);
    courant.session = null;
  }
  return courant.session;
}

export function remplacerBloc(uid) {
  if (!courant.session) return null;
  const s = remplacer(courant.session, uid, bibliotheque());
  if (s) courant.session = s;
  return s;
}

/** Mémorise la séance lancée et la combinaison de paramètres (raccourcis). */
export async function memoriserLancement() {
  const p = courant.params;
  state.derniereSeance = courant.session;
  state.recents = [courant.session.blocks.map((b) => b.exId), ...(state.recents || [])].slice(0, 5);
  if (p.routine) { // une routine fixe ne devient pas un raccourci « séance express »
    try { await sauver('derniereSeance', 'recents'); } catch (e) { console.warn(e); }
    return;
  }
  state.reglages.derniersParams = { duree: p.duree };
  const cle = (x) => `${x.objectif}|${x.duree}|${Object.keys(x.contraintes || {}).filter((k) => x.contraintes[k]).sort().join(',')}`;
  const preset = { objectif: p.objectif, duree: p.duree, contraintes: { ...p.contraintes } };
  state.presets = [preset, ...state.presets.filter((x) => cle(x) !== cle(preset))].slice(0, 4);
  try { await sauver('derniereSeance', 'reglages', 'presets', 'recents'); } catch (e) { console.warn(e); }
}
