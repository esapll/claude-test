// « J'ai mal quelque part » : saisie des douleurs du jour et suivi d'une séance à l'autre.
import { h, chip } from './dom.js';
import { state, sauver } from '../store.js';
import { SEUIL_EVITER, douleursASuivre } from '../engine/douleur.js';
import { ressentiDe } from '../engine/stats.js';
import { iso, labelDate } from '../engine/dates.js';

export const ZONES_DOULEUR = {
  cou: 'Cou, nuque', epaules: 'Épaule', bras: 'Coude, poignet, main', thorax: 'Haut du dos, côtes', dos: 'Bas du dos', tronc: 'Ventre',
  hanches: 'Hanche, fesse, aine', post: 'Arrière de cuisse', jambes: 'Genou, mollet, cheville, avant de cuisse',
};
const SANS_COTE = ['cou', 'dos', 'thorax', 'tronc'];
export const nomDouleur = (d) => ZONES_DOULEUR[d.zone] + (d.cote === 'D' ? ' (droite)' : d.cote === 'G' ? ' (gauche)' : '');

/** Menu 0–10. */
export function choixIntensite(valeur, onchange, vide = 'Non notée') {
  return h('select', { onchange: (e) => onchange(e.target.value === '' ? null : +e.target.value) },
    h('option', { value: '' }, vide),
    Array.from({ length: 11 }, (_, i) => h('option', { value: i, selected: valeur === i }, `${i}${i === 0 ? ' : aucune' : i === 3 ? ' : légère' : i === 5 ? ' : gênante' : i === 8 ? ' : forte' : i === 10 ? ' : insupportable' : ''}`)));
}
const choixCote = (d, maj) => (SANS_COTE.includes(d.zone) ? null : h('div', { class: 'chips' },
  [['D', 'Droite'], ['G', 'Gauche'], [null, 'Les deux']].map(([c, l]) => chip(l, (d.cote || null) === c, () => maj(() => { d.cote = c; }), { sm: true }))));
const choixZone = (d, maj) => h('select', { onchange: (e) => maj(() => { d.zone = e.target.value; if (SANS_COTE.includes(d.zone)) d.cote = null; }) },
  Object.entries(ZONES_DOULEUR).map(([z, l]) => h('option', { value: z, selected: d.zone === z }, l)));

// ---------- Douleurs du jour ----------
export function douleursDuJour() {
  const j = state.reglages.douleursJour;
  return j && j.date === iso() ? j.liste.map((d) => ({ ...d })) : [];
}
export function noterDouleursDuJour(liste) {
  state.reglages.douleursJour = { date: iso(), liste: liste.map((d) => ({ ...d })) };
  sauver('reglages').catch((e) => console.warn(e));
}

/** Carte de saisie. `liste` est modifiée sur place ; `maj(fn)` applique puis redessine. */
export function carteDouleur(liste, maj) {
  const change = (fn) => maj(() => { fn(); noterDouleursDuJour(liste); });
  const ajouter = () => change(() => {
    const prises = liste.map((d) => d.zone);
    liste.push({ zone: ['dos', ...Object.keys(ZONES_DOULEUR)].find((z) => !prises.includes(z)) || 'dos', cote: null, intensite: null, mode: 'eviter' });
  });
  if (!liste.length) return h('button', { class: 'btn block', type: 'button', onclick: ajouter }, 'J\'ai mal quelque part');
  return h('section', { class: 'card stack douleur' },
    h('h2', { style: { fontSize: '20px' } }, 'J\'ai mal'),
    liste.map((d, i) => {
      const force = d.intensite != null && d.intensite >= SEUIL_EVITER;
      const mode = force ? 'eviter' : d.mode;
      return h('div', { class: 'stack zone-mal' },
        h('label', { class: 'field' }, h('span', {}, 'Où ?'), choixZone(d, change)),
        choixCote(d, change),
        h('label', { class: 'field' }, h('span', {}, 'Combien, sur 10 ?'), choixIntensite(d.intensite, (v) => change(() => { d.intensite = v; }))),
        h('div', { class: 'chips' },
          chip('Éviter la zone', mode === 'eviter', () => change(() => { d.mode = 'eviter'; })),
          chip('Soulager', mode === 'soulager', () => change(() => { if (!force) d.mode = 'soulager'; }))),
        h('p', { class: 'small muted' }, force ? 'À 6 sur 10 ou plus, la zone est toujours évitée.'
          : mode === 'eviter' ? 'Douleur vive, récente ou qui augmente : aucun exercice ne sollicite la zone.'
            : 'Raideur ou tension qui cède en bougeant : quelques mouvements doux, sans charge.'),
        h('button', { class: 'btn small ghost', type: 'button', onclick: () => change(() => { liste.splice(i, 1); }) }, 'Retirer'));
    }),
    h('button', { class: 'btn small', type: 'button', onclick: ajouter }, 'Ajouter une autre zone'));
}

/** Rappel des douleurs notées lors des dernières séances, ou null. */
export function rappelDouleur(liste, maj) {
  if (liste.length || state.reglages.douleursJour?.date === iso()) return null;
  const vues = state.reglages.douleursVues || [];
  const s = douleursASuivre(state.journal, iso(), ressentiDe, vues);
  if (!s.liste.length) return null;
  const garder = (mode) => maj(() => {
    liste.push(...s.liste.map((d) => ({ zone: d.zone, cote: d.cote, intensite: d.intensite, mode: mode || d.mode })));
    noterDouleursDuJour(liste);
  });
  return h('section', { class: 'alert stack' },
    h('p', {}, h('strong', {}, 'Toujours mal ? '), `Noté le ${labelDate(s.date, { jour: false })} : ${s.liste.map((d) => nomDouleur(d).toLowerCase() + (d.aggravee ? ', en hausse après la séance' : '')).join(' ; ')}.`),
    h('div', { class: 'chips' },
      chip('Oui, éviter', false, () => garder('eviter')),
      chip('Oui, soulager', false, () => garder('soulager')),
      chip('C\'est passé', false, () => maj(() => {
        state.reglages.douleursVues = [...vues, ...s.ids].slice(-60);
        sauver('reglages').catch((e) => console.warn(e));
      }))));
}

/** Après la séance : douleur 0–10 par zone. `liste` : [{zone, cote, mode, avant, apres}]. */
export function bilanDouleur(liste, redessiner) {
  const maj = (fn) => { fn(); redessiner(); };
  return h('div', { class: 'stack' },
    liste.map((d) => h('div', { class: 'stack zone-mal' },
      d.nouvelle ? h('label', { class: 'field' }, h('span', {}, 'Où ?'), choixZone(d, maj)) : null,
      d.nouvelle ? choixCote(d, maj) : null,
      h('label', { class: 'field' }, h('span', {}, d.nouvelle ? 'Douleur maintenant, sur 10' : `${nomDouleur(d)}, maintenant${d.avant != null ? ` (${d.avant}/10 avant)` : ''}`), choixIntensite(d.apres, (v) => maj(() => { d.apres = v; }))),
      d.apres != null && (d.apres > (d.avant ?? 0) || d.apres > 5) ? h('p', { class: 'small', style: { color: 'var(--terre-text)' } }, 'Noté : l\'appli proposera d\'éviter cette zone la prochaine fois. Si la douleur est encore plus forte demain matin, c\'était trop.') : null)),
    h('button', { class: 'btn small', type: 'button', onclick: () => maj(() => { liste.push({ zone: 'dos', cote: null, avant: 0, apres: null, nouvelle: true }); }) }, liste.length ? 'Une autre douleur' : 'Une douleur est apparue'));
}

export const texteDouleurs = (l) => l.map((d) => `${nomDouleur(d)} ${d.avant != null ? d.avant : '?'} → ${d.apres != null ? d.apres : '?'}/10`).join(' ; ');
