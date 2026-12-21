// Douleur : pour chaque zone, « soulager » (mouvements doux, dose limitée) ou
// « éviter » (rien qui sollicite la zone, même indirectement).
import { addDays } from './dates.js';

export const SEUIL_EVITER = 6; // au-delà de 5/10, on évite toujours la zone
export const ALERTE_DOULEUR = "Arrête et consulte si la douleur irradie, s'accompagne de fourmillements, d'engourdissement ou d'une perte de force. Mollet gonflé, chaud ou rouge : avis médical en urgence.";

// Appui sur les mains ou les avant-bras : charge épaules et poignets.
const APPUI_BRAS = new Set(['chat-vache-lent', 'thread-the-needle', 'rotation-thoracique-a-4-pattes-main-derriere-la-tete', 'cobra-to-prayer',
  'table-inversee', 'table-reach-crab-reach', 'assis-mains-derriere-travail-du-bassin', 'the-hip-axle', 'grenouille-dynamique',
  'cercles-de-hanches-a-4-pattes', 'full-t-hip-opener', 'worlds-greatest-stretch', 'forearms-active-stretch', 'poignets-4-pattes',
  'down-dog-to-up-dog', 'pigeon-dynamique-avec-respiration', 'hip-internal-rotation-lean', 'rotation-de-hanche-couche-demi-grenouille',
  '90-90-incline-sur-coussin-posture-yin', 'copenhagen-adductor-plank', 'rouleau-quadriceps', 'rouleau-flechisseurs', 'rouleau-mollets',
  'sphinx', 'squat-rotation-t', 'spiderman-climbers', 'video-grenouille-dynamique', 'video-side-kick', 'video-hip-cars-foam-roller']);
// Extension, torsion ou charnière du bas du dos, sans que « dos » soit la zone visée.
const TOUCHE_DOS = new Set(['full-t-hip-opener', 'worlds-greatest-stretch', 'torso-twist-debout', 'glute-bridge-on-heels', 'single-leg-rdl',
  'hip-airplane', 'overhead-squat', 'yogi-squat', 'air-front-rack', 'cossack-squat', 'squat-rotation-t', 'spiderman-climbers', 'pigeon-dynamique-avec-respiration',
  'etirement-lateral-assis', 'open-book', 'thread-the-needle', 'rotation-thoracique-a-4-pattes-main-derriere-la-tete', 'table-reach-crab-reach',
  'the-hip-axle', 'hip-internal-rotation-lean', '90-90-incline-sur-coussin-posture-yin', 'seated-leg-raises', '0-to-90', 'leg-swings',
  'rouleau-grands-dorsaux', 'rouleau-quadriceps', 'rouleau-flechisseurs', 'copenhagen-adductor-plank']);
const TOUCHE_COU = new Set(['prone-shoulder-external-rotations', 'thread-the-needle', 'rouleau-haut-dos', 'full-t-hip-opener', 'worlds-greatest-stretch',
  'squat-rotation-t', 'open-book', 'rotation-thoracique-a-4-pattes-main-derriere-la-tete', 'cobra-to-prayer', 'down-dog-to-up-dog', 'overhead-squat', 'epaule-bras-croise']);
// Appui, étirement ou flexion marquée du genou, du mollet ou de la cheville.
const TOUCHE_JAMBES = new Set(['pigeon-stretch', 'pigeon-dynamique-avec-respiration', 'loaded-pigeon', 'posture-de-l-enfant-bras-allonges',
  'posture-de-l-enfant-un-bras-tendu-sur-le-cote', 'cobra-to-prayer', 'full-t-hip-opener', 'worlds-greatest-stretch', 'hip-airplane', 'hip-cars',
  'leg-swings', 'single-leg-rdl', 'alternating-high-shin-pull', 'alternating-high-knee', 'down-dog-to-up-dog', 'spiderman-climbers', 'torso-twist-debout',
  'flexion-avant-assise-jambes-tendues', 'flexion-avant-jambes-ecartees-mains-au-sol', 'ecart-assis-pieds', 'etirement-des-ischios-allonge',
  '90-90-hip-switches', '9090-passif', '9090-pails', '9090-rails', 'hip-internal-rotation-lean', 'grenouille-dynamique', 'video-grenouille-dynamique',
  'video-fente-laterale-genoux', 'video-fente-mur-charge', 'video-enjambement-chevalier', 'video-pont-sureleve-psoas-elastique', 'glute-bridge-on-heels', 'the-hip-axle']);
// Bassin et arrière de cuisse : la fesse relie les deux, on les traite ensemble.
const TOUCHE_POST = new Set(['pigeon-stretch', 'pigeon-dynamique-avec-respiration', 'loaded-pigeon', 'figure-4-allonge', 'leg-swings', 'hip-airplane',
  'full-t-hip-opener', 'worlds-greatest-stretch', 'down-dog-to-up-dog', 'seated-leg-raises', '0-to-90', 'spiderman-climbers', 'rouleau-fessier',
  'video-jambe-tendue-obstacle-assis', 'the-hip-axle']);

/** Zones réellement sollicitées par un exercice (au-delà des zones visées). */
export function sollicite(ex) {
  const s = new Set(ex.z);
  const mat = ex.materiels && ex.materiels.length ? ex.materiels : [ex.materiel];
  const jambes = ex.z.some((z) => ['hanches', 'jambes', 'post'].includes(z));
  if (APPUI_BRAS.has(ex.id)) { s.add('epaules'); s.add('bras'); }
  if (TOUCHE_DOS.has(ex.id) || ex.flexion) s.add('dos');
  if (TOUCHE_COU.has(ex.id)) s.add('cou');
  if (TOUCHE_JAMBES.has(ex.id)) s.add('jambes');
  if (TOUCHE_POST.has(ex.id)) { s.add('post'); s.add('hanches'); }
  if (ex.t === 'force' && jambes) for (const z of ['hanches', 'jambes', 'post', 'dos']) s.add(z);
  if (mat.includes('kettlebell') || mat.includes('deux-charges')) for (const z of ['dos', 'epaules', 'cou', 'bras']) s.add(z);
  if (ex.actif && ex.z.includes('jambes')) s.add('post');
  if (ex.z.includes('tronc') || /^pil-/.test(ex.id)) { // gainage : le dos et souvent les épaules ou la nuque
    s.add('dos'); s.add('tronc');
    if (['ventre', 'genoux'].includes(ex.pos) || /side-plank/.test(ex.id)) { s.add('epaules'); s.add('bras'); s.add('cou'); }
    if (/single-leg-stretch|hundred|roll-back/.test(ex.id)) { s.add('cou'); s.add('hanches'); }
    if (/toe-taps|dead-bug|valise|leg-pull|bird-dog|bear|swimming/.test(ex.id)) s.add('hanches');
  }
  return s;
}

/** Accepte `douleurs: [...]` ou l'ancien `douleur: {...}`. */
export function normaliserDouleurs(input) {
  const l = input.douleurs || (input.douleur ? [input.douleur] : []);
  return l.filter((d) => d && d.zone).map((d) => {
    const intensite = d.intensite == null || d.intensite === '' ? null : Number(d.intensite);
    const force = intensite != null && intensite >= SEUIL_EVITER && d.mode !== 'eviter';
    return { zone: d.zone, cote: d.cote || null, intensite, mode: force || d.mode === 'eviter' ? 'eviter' : 'soulager', force };
  });
}

/** Un exercice est-il compatible avec les douleurs déclarées ? */
export function compatibleDouleur(ex, douleurs = []) {
  if (!douleurs.length) return true;
  const s = sollicite(ex);
  const doux = !ex.actif && ex.t !== 'force';
  return douleurs.every((d) => {
    if (!s.has(d.zone)) return true;
    if (d.mode === 'eviter') return false;
    if (d.zone === 'jambes' && ex.pos === 'genoux' && ex.z.includes('hanches')) return false; // appui ou forte flexion du genou
    return doux && !(d.zone === 'dos' && ex.id === 'rouleau-bas-du-dos-bascule-douce');
  });
}

/** Nombre maximum d'exercices ciblant une zone à soulager. */
export const maxSoulager = (duree) => (duree >= 20 ? 3 : duree >= 10 ? 2 : 1);

// ---------- Suivi d'une séance à l'autre ----------
const MOTS = [
  [/ventre|abdo/, 'tronc'], [/bas du dos|lomba|\bdos\b/, 'dos'], [/fess|hanche|\baine\b|psoas/, 'hanches'], [/ischio|arriere de (la )?cuisse/, 'post'],
  [/mollet|cheville|genou|tibia|quadri|\bpieds?\b|jambe|achille/, 'jambes'], [/epaule|omoplate/, 'epaules'],
  [/\bcou\b|nuque|cervic/, 'cou'], [/poignet|coude|\bbras\b/, 'bras'], [/thora|\bcotes\b/, 'thorax'],
];
/** Lit un ressenti libre : « douleur au mollet et à la fesse gauches ». */
export function lireRessenti(texte) {
  const t = String(texte || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const out = [];
  for (const ph of t.split(/[.;!\n]+/)) {
    if (!/douleur|douloureu|\bmal\b|gene|raideur|raide|tendinite/.test(ph)) continue;
    if (/(pas|plus|sans|aucune?|ni)( de| d')? ?(douleur|mal\b|gene|raideur)/.test(ph)) continue;
    const cote = /gauche/.test(ph) === /droit/.test(ph) ? null : /gauche/.test(ph) ? 'G' : 'D';
    for (const [re, zone] of MOTS) if (re.test(ph) && !out.some((d) => d.zone === zone)) out.push({ zone, cote });
  }
  return out;
}

/**
 * Douleurs notées récemment et pas encore réglées. La note la plus récente d'une
 * zone gagne ; `vues` contient les séances déjà traitées (« c'est passé »).
 */
export function douleursASuivre(journal, date, ressentiDe, vues = [], jours = 14) {
  const recentes = journal.filter((e) => e.date <= date && e.date >= addDays(date, -jours))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.maj || 0) - (a.maj || 0));
  const zones = new Set(), liste = [], ids = [];
  let derniere = null;
  for (const e of recentes) {
    if (vues.includes(e.id)) continue;
    const l = e.douleurs && e.douleurs.length ? e.douleurs : lireRessenti(ressentiDe(e));
    if (l.length) ids.push(e.id);
    for (const d of l) {
      const cle = d.zone + (d.cote || '');
      if (zones.has(cle)) continue;
      zones.add(cle);
      const niveau = d.apres ?? d.avant ?? null;
      if (niveau === 0) continue;
      const aggravee = d.apres != null && d.avant != null && d.apres > d.avant;
      liste.push({ zone: d.zone, cote: d.cote || null, intensite: niveau, aggravee,
        mode: aggravee || niveau == null || niveau > 3 ? 'eviter' : 'soulager' });
      derniere = derniere || e.date;
    }
  }
  return { liste, ids, date: derniere };
}
