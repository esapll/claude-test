import { fill, h, icon, chip, modal, toast, confirmer, telecharger } from './dom.js';
import { state, sauver, bibliotheque } from '../store.js';
import { ZONES, OBJ_BIBLIO, TYPES, MATERIELS, BIBLIOTHEQUE } from '../data/bibliotheque.js';
import { analyserTexte, planImport, MODELE_CSV } from '../engine/importExercices.js';
import { POSITIONS } from '../data/fiches.js';
import { fiche, dessin } from './fiche.js';
import { compteParExercice } from '../engine/stats.js';

const filtres = { z: new Set(), o: new Set(), t: new Set(), q: '', perso: false, video: false };
const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const estVideo = (e) => /vidéo/i.test(e.s || '');
const estPerso = (e) => e.id.startsWith('perso-');

export function render(root) {
  const ecran = h('div', { class: 'screen' });
  const liste = h('div', { class: 'list' });
  const compteur = h('p', { class: 'small muted' });
  root.append(ecran);

  const groupe = (titre, key, dict) => h('div', { class: 'stack', style: { gap: '6px' } },
    h('span', { class: 'label' }, titre),
    h('div', { class: 'chips scroll' }, Object.entries(dict).map(([k, l]) => chip(l, filtres[key].has(k), (e) => {
      filtres[key].has(k) ? filtres[key].delete(k) : filtres[key].add(k);
      e.currentTarget.setAttribute('aria-pressed', filtres[key].has(k));
      dessinerListe();
    }, { sm: true }))));

  function dessinerListe() {
    const comptes = compteParExercice(state.journal, bibliotheque());
    const q = sansAccent(filtres.q.trim());
    const items = bibliotheque().filter((e) => !e.interne
      && (!filtres.z.size || e.z.some((z) => filtres.z.has(z)))
      && (!filtres.o.size || e.o.some((o) => filtres.o.has(o)))
      && (!filtres.t.size || filtres.t.has(e.t))
      && (!filtres.perso || estPerso(e))
      && (!filtres.video || estVideo(e))
      && (!q || sansAccent(`${e.n} ${e.vo || ''}`).includes(q)))
      .sort((a, b) => (b.p - a.p) || a.n.localeCompare(b.n, 'fr'));
    fill(compteur, `${items.length} exercice${items.length > 1 ? 's' : ''}`,
      filtres.perso && items.length ? h('button', { class: 'btn small ghost danger', style: { marginLeft: '8px' }, onclick: supprimerTous }, 'Supprimer mes ajouts') : null);
    fill(liste, ...items.map((e) => carte(e, comptes.get(e.id) || 0)));
  }

  function carte(e, n) {
    const detail = h('div', { class: 'stack', hidden: true, style: { gap: '6px' } },
      h('div', { class: 'corps' }),
      e.niveau ? h('p', { class: 'tiny' }, e.niveau ? h('span', { class: 'tag', style: { marginRight: '8px' } }, { debutant: 'débutant', intermediaire: 'intermédiaire', avance: 'avancé' }[e.niveau] || e.niveau) : null) : null,
      h('p', { class: 'tiny faint' }, [POSITIONS[e.pos], `Source : ${e.s}`, e.cotes ? 'droite / gauche' : null, e.actif ? 'actif (jamais le soir)' : 'passif possible le soir',
        e.activation?.length ? 'activation ' + e.activation.map((a) => (a === 'velo' ? 'vélo' : a)).join(' et ') : null].filter(Boolean).join(' · ')),
      estPerso(e) ? h('button', { class: 'btn small ghost danger', style: { alignSelf: 'flex-start' }, onclick: async () => {
        if (!(await confirmer(`Supprimer « ${e.n} » ?`, { ok: 'Supprimer', danger: true }))) return;
        await retirer([e.id]); toast('Exercice supprimé');
      } }, icon('trash'), 'Supprimer') : null);
    return h('article', { class: 'ex-card' },
      h('button', { class: 'head', 'aria-expanded': 'false', onclick: (ev) => { detail.hidden = !detail.hidden; const c = detail.firstChild; if (!c.firstChild) c.append(fiche(e)); ev.currentTarget.setAttribute('aria-expanded', String(!detail.hidden)); } },
        h('div', { class: 'stack', style: { gap: '6px' } },
          h('h3', {}, e.p ? h('span', { style: { color: 'var(--accent-strong)' }, title: 'Prioritaire', 'aria-label': 'Prioritaire' }, '★ ') : null, e.n),
          h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '6px' } },
            h('span', { class: 'tag acc' }, TYPES[e.t]),
            e.z.map((z) => h('span', { class: 'tag' }, ZONES[z])),
            (e.materiels || [e.materiel]).filter((m) => m && m !== 'aucun').map((m) => h('span', { class: 'tag terre' }, MATERIELS[m])))),
        h('div', { style: { textAlign: 'right' } }, dessin(e.id), h('span', { class: 'tiny ' + (n ? '' : 'faint'), style: { whiteSpace: 'nowrap' } }, `Fait ${n}×`))),
      detail);
  }

  ecran.append(
    h('div', { class: 'between' }, h('h1', {}, 'Exercices'),
      h('div', { class: 'row', style: { gap: '8px' } },
        h('button', { class: 'btn small', onclick: importerEnMasse }, 'Importer'),
        h('button', { class: 'btn small', onclick: ajouter }, icon('plus'), 'Ajouter'))),
    h('input', { type: 'text', placeholder: 'Rechercher…', value: filtres.q, 'aria-label': 'Rechercher', oninput: (e) => { filtres.q = e.target.value; dessinerListe(); } }),
    groupe('Zone', 'z', ZONES),
    groupe('Objectif', 'o', OBJ_BIBLIO),
    groupe('Type', 't', TYPES),
    h('div', { class: 'chips' }, chip(`Mes ajouts (${state.exercicesPerso.length})`, filtres.perso, (e) => {
      filtres.perso = !filtres.perso; e.currentTarget.setAttribute('aria-pressed', filtres.perso); dessinerListe();
    }, { sm: true }), chip(`Vidéos (${bibliotheque().filter(estVideo).length})`, filtres.video, (e) => {
      filtres.video = !filtres.video; e.currentTarget.setAttribute('aria-pressed', filtres.video); dessinerListe();
    }, { sm: true })),
    compteur, liste,
  );
  dessinerListe();

  async function retirer(ids) {
    const now = Date.now();
    const set = new Set(ids);
    state.exercicesPerso = state.exercicesPerso.filter((x) => !set.has(x.id));
    for (const id of ids) state.supprimes[id] = now; // propage la suppression aux autres appareils
    try { await sauver('exercicesPerso', 'supprimes'); } catch (err) { toast(err.message); }
    rafraichir();
  }
  async function supprimerTous() {
    const n = state.exercicesPerso.length;
    if (!(await confirmer(`Supprimer tes ${n} exercices ajoutés ? Ceux de la bibliothèque de base ne bougent pas.`, { ok: 'Tout supprimer', danger: true }))) return;
    await retirer(state.exercicesPerso.map((x) => x.id));
    toast(`${n} exercices supprimés`);
  }
  // Redessine tout l'écran (le compteur « Mes ajouts » change).
  function rafraichir() { fill(root); render(root); }

  function importerEnMasse() {
    modal((close) => {
      const zone = h('textarea', { rows: 8, placeholder: 'Colle ici ta liste : une ligne par exercice.', style: { fontSize: '14px' }, spellcheck: 'false' });
      const fichier = h('input', { type: 'file', accept: '.csv,.txt,.json,.tsv,text/csv,text/plain,application/json', hidden: true, onchange: async (e) => {
        const f = e.target.files[0];
        if (f) { zone.value = await f.text(); analyser(); }
        e.target.value = '';
      } });
      const apercu = h('div', { class: 'stack' });
      const bouton = h('button', { class: 'btn primary', disabled: true, onclick: valider }, 'Importer');
      let plan = null;

      function analyser() {
        const res = analyserTexte(zone.value);
        plan = planImport(res, state.exercicesPerso, BIBLIOTHEQUE);
        const nb = plan.ajouts.length + plan.majs.length;
        const avert = res.filter((r) => !r.erreurs.length && r.avertissements.length);
        bouton.disabled = !nb;
        fill(bouton, nb ? `Importer ${nb} exercice${nb > 1 ? 's' : ''}` : 'Importer');
        fill(apercu,
          !res.length ? h('p', { class: 'small muted' }, 'Rien à analyser.') : null,
          nb ? h('div', { class: 'note' }, `${plan.ajouts.length} nouveau${plan.ajouts.length > 1 ? 'x' : ''}`,
            plan.majs.length ? ` · ${plan.majs.length} mis à jour (même nom)` : '',
            plan.ignores.length ? ` · ${plan.ignores.length} déjà dans la bibliothèque` : '') : null,
          [...plan.ajouts, ...plan.majs].slice(0, 30).map((x) => h('div', { class: 'small', style: { borderBottom: '1px solid var(--line)', paddingBottom: '6px' } },
            h('strong', {}, x.n), h('span', { class: 'muted' }, ` · ${TYPES[x.t]} · ${x.z.map((z) => ZONES[z]).join(', ')} · ${x.o.map((o) => OBJ_BIBLIO[o]).join(', ')}${x.materiel !== 'aucun' ? ' · ' + MATERIELS[x.materiel] : ''}${x.cotes ? ' · D/G' : ''}`))),
          nb > 30 ? h('p', { class: 'tiny faint' }, `… et ${nb - 30} autres.`) : null,
          plan.erreurs.length ? h('div', { class: 'alert' }, h('strong', {}, `${plan.erreurs.length} ligne${plan.erreurs.length > 1 ? 's' : ''} non importée${plan.erreurs.length > 1 ? 's' : ''} :`),
            plan.erreurs.slice(0, 10).map((r) => h('div', { class: 'small' }, `ligne ${r.ligne} : ${r.erreurs.join(', ')}`))) : null,
          avert.length ? h('details', { class: 'opts' }, h('summary', { class: 'small' }, `${avert.length} remarque${avert.length > 1 ? 's' : ''} (valeurs complétées automatiquement)`, icon('chevron', 'width="18" height="18"')),
            avert.slice(0, 20).map((r) => h('p', { class: 'tiny muted' }, `ligne ${r.ligne} (${r.ex.n}) : ${r.avertissements.join(', ')}`))) : null,
        );
      }

      async function valider() {
        if (!plan) return;
        const majIds = new Map(plan.majs.map((x) => [x.id, x]));
        state.exercicesPerso = [...state.exercicesPerso.map((x) => (majIds.has(x.id) ? { ...majIds.get(x.id), maj: undefined } : x)), ...plan.ajouts];
        for (const x of state.exercicesPerso) if (majIds.has(x.id)) delete x.maj; // re-horodaté à l'enregistrement
        try { await sauver('exercicesPerso'); } catch (e) { toast(e.message); return; }
        const nb = plan.ajouts.length + plan.majs.length;
        close();
        toast(`${nb} exercice${nb > 1 ? 's' : ''} importé${nb > 1 ? 's' : ''}`);
        filtres.perso = true;
        rafraichir();
      }

      zone.addEventListener('input', () => { clearTimeout(zone._t); zone._t = setTimeout(analyser, 300); });
      const exporterAjouts = () => {
        const esc = (v) => (/[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
        const lignes = state.exercicesPerso.map((x) => [x.n, x.z.join(', '), x.o.join(', '), x.t, x.materiel || 'aucun', x.cotes ? 'oui' : 'non', x.actif ? 'oui' : 'non', x.c || '', (x.activation || []).join(', '), x.p ? 'oui' : 'non'].map((v) => esc(String(v))).join(';'));
        telecharger('mes-exercices.csv', '\uFEFF' + [MODELE_CSV.split('\n')[0], ...lignes].join('\n'), 'text/csv');
      };

      return [
        h('h2', {}, 'Importer des exercices'),
        h('p', { class: 'small muted' }, 'Une ligne par exercice, colonnes séparées par « ; » (ou copiées depuis Numbers / Excel) dans cet ordre :'),
        h('p', { class: 'small', style: { fontFamily: 'ui-monospace, monospace', background: 'var(--bg)', padding: '10px', borderRadius: '10px', overflowX: 'auto' } },
          'Nom ; Zones ; Objectifs ; Type ; Matériel ; Côtés ; Actif ; Consigne ; Activation ; Prioritaire'),
        h('details', { class: 'opts' }, h('summary', { class: 'small' }, 'Valeurs acceptées et exemple', icon('chevron', 'width="18" height="18"')),
          h('ul', { class: 'stack tiny muted', style: { margin: '6px 0', paddingLeft: '18px' } },
            h('li', {}, 'Seuls le nom et la zone sont obligatoires. Le reste est complété automatiquement.'),
            h('li', {}, 'Zones : hanches, dos, thorax, épaules, cou, jambes, chaîne post., bras, ventre, global (plusieurs : séparées par des virgules).'),
            h('li', {}, 'Objectifs : relax, mob, post, gainage, ou « tous ».'),
            h('li', {}, 'Type : dynamique, statique, rouleau, force.'),
            h('li', {}, 'Matériel : aucun, rouleau, kettlebell, mur, banc.'),
            h('li', {}, 'Côtés, Actif, Prioritaire : oui / non. Actif = interdit le soir.'),
            h('li', {}, 'Activation : course, vélo ou les deux, pour les séances d\'activation avant sport.'),
            h('li', {}, 'Une ligne d\'en-tête est acceptée, dans n\'importe quel ordre. Un nom déjà importé met l\'exercice à jour.')),
          h('p', { class: 'tiny', style: { fontFamily: 'ui-monospace, monospace', whiteSpace: 'pre-wrap', color: 'var(--muted)' } }, MODELE_CSV)),
        zone,
        h('div', { class: 'chips' },
          h('button', { class: 'btn small', onclick: () => fichier.click() }, 'Choisir un fichier'),
          h('button', { class: 'btn small', onclick: () => { zone.value = MODELE_CSV; analyser(); } }, 'Essayer l\'exemple'),
          h('button', { class: 'btn small', onclick: () => telecharger('modele-exercices.csv', '\uFEFF' + MODELE_CSV, 'text/csv') }, 'Modèle CSV'),
          state.exercicesPerso.length ? h('button', { class: 'btn small', onclick: exporterAjouts }, 'Exporter mes ajouts') : null),
        fichier,
        apercu,
        h('div', { class: 'grid2' }, h('button', { class: 'btn', onclick: close }, 'Annuler'), bouton),
      ];
    });
  }

  function ajouter() {
    const v = { z: new Set(), o: new Set(), t: 'dyn', materiel: 'aucun' };
    modal((close) => {
      const nom = h('input', { type: 'text', placeholder: 'Nom de l\'exercice' });
      const consigne = h('textarea', { placeholder: 'Consigne en 2 à 3 lignes' });
      const cotes = h('input', { type: 'checkbox' });
      const actif = h('input', { type: 'checkbox' });
      const multi = (dict, set) => h('div', { class: 'chips' }, Object.entries(dict).map(([k, l]) => chip(l, false, (ev) => {
        set.has(k) ? set.delete(k) : set.add(k); ev.currentTarget.setAttribute('aria-pressed', set.has(k));
      }, { sm: true })));
      const un = (dict, key) => {
        const wrap = h('div', { class: 'chips' });
        const draw = () => fill(wrap, ...Object.entries(dict).map(([k, l]) => chip(l, v[key] === k, () => { v[key] = k; draw(); }, { sm: true })));
        draw();
        return wrap;
      };
      return [
        h('h2', {}, 'Nouvel exercice'),
        h('label', { class: 'field' }, h('span', {}, 'Nom'), nom),
        h('div', { class: 'field' }, h('span', {}, 'Zones'), multi(ZONES, v.z)),
        h('div', { class: 'field' }, h('span', {}, 'Objectifs'), multi(OBJ_BIBLIO, v.o)),
        h('div', { class: 'field' }, h('span', {}, 'Type'), un(TYPES, 't')),
        h('div', { class: 'field' }, h('span', {}, 'Matériel'), un(MATERIELS, 'materiel')),
        h('label', { class: 'check' }, cotes, h('span', {}, 'Se fait côté droit puis gauche')),
        h('label', { class: 'check' }, actif, h('span', {}, 'Actif (contraction, charge) : jamais le soir')),
        h('label', { class: 'field' }, h('span', {}, 'Consigne'), consigne),
        h('div', { class: 'grid2' }, h('button', { class: 'btn', onclick: close }, 'Annuler'),
          h('button', { class: 'btn primary', onclick: async () => {
            if (!nom.value.trim() || !v.z.size || !v.o.size) { toast('Nom, zone et objectif sont requis'); return; }
            state.exercicesPerso.push({
              id: 'perso-' + Date.now().toString(36), n: nom.value.trim(), z: [...v.z], o: [...v.o], t: v.t, materiel: v.materiel,
              cotes: cotes.checked, actif: actif.checked || v.t === 'force', c: consigne.value.trim() || 'Mouvement lent et contrôlé.', p: false,
            });
            try { await sauver('exercicesPerso'); } catch (e) { toast(e.message); return; }
            close(); toast('Exercice ajouté'); dessinerListe();
          } }, 'Ajouter')),
      ];
    });
  }
}
