// Fiche d'un exercice : schéma, étapes, où ça se sent, erreur fréquente, version plus facile.
import { h, modal } from './dom.js';
import { schema } from '../data/schemas.js';
import { quandArreter } from '../data/fiches.js';
import { bibliotheque } from '../store.js';

export const exercice = (id) => bibliotheque().find((e) => e.id === id) || null;

export function dessin(id, cls = 'dessin') {
  const s = schema(id, exercice(id)?.pos);
  return s ? h('div', { class: cls, html: s }) : null;
}

export function fiche(ex, { image = true, extra = null } = {}) {
  const ligne = (t, v) => (v ? h('p', { class: 'small' }, h('strong', {}, t + ' '), h('span', { class: 'muted' }, v)) : null);
  return h('div', { class: 'stack fiche' },
    image ? dessin(ex.id, 'dessin grand') : null,
    ex.etapes ? h('ol', { class: 'steps-ol' }, ex.etapes.map((t) => h('li', {}, t))) : h('p', { class: 'small muted' }, ex.c),
    ligne('Tu dois le sentir :', ex.sentir),
    ligne('Erreur fréquente :', ex.erreur),
    ligne('Plus facile :', ex.facile),
    h('p', { class: 'small', style: { color: 'var(--terre-text)' } }, h('strong', {}, 'Arrête si : '), quandArreter(ex) + '.'),
    extra,
    ex.vo && ex.vo !== ex.n ? h('p', { class: 'tiny faint' }, `Aussi appelé « ${ex.vo} ».`) : null,
    ex.url ? h('p', { class: 'small' }, h('a', { href: ex.url, target: '_blank', rel: 'noopener' }, 'Voir la vidéo')) : null);
}

export function ouvrirFiche(id) {
  const ex = exercice(id);
  if (ex) modal((close) => [h('h2', {}, ex.n), fiche(ex), h('button', { class: 'btn', onclick: close }, 'Fermer')]);
}
