import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIBLIOTHEQUE, BIBLIOTHEQUE_IMPORTEE } from '../src/data/bibliotheque.js';
import donnees from '../src/data/donnees-initiales.js';
import { generer, remplacer, rng } from '../src/engine/generator.js';
import { deroule, dureeDeroule, resumeSeance } from '../src/engine/timeline.js';
import { dureeTotale, TRANSITION } from '../src/engine/durations.js';
import { objectifKey, tableauDeBord, serieSemaines, bilanMensuel, compteParExercice, seancesForceSemaine, ressentiDe, OUVERTURES } from '../src/engine/stats.js';
import { ECHELLES, niveaux, tropAvances } from '../src/engine/progression.js';
import { changementsPosition } from '../src/engine/ordre.js';
import { scoresTest, coteHanches } from '../src/engine/scoring.js';
import { TESTS } from '../src/data/tests.js';

const OBJ = ['relax', 'mob', 'post', 'course', 'velo', 'gainage'];
const MOMENTS = ['matin', 'soir'];
const journal = donnees.seances.map((s, i) => ({ id: 'i' + i, ...s, objectif: objectifKey(s.objectif) }));
const byId = new Map(BIBLIOTHEQUE.map((e) => [e.id, e]));
const exOf = (b) => b.steps.map((s) => byId.get(s.exId || b.exId));

test('données : 73 exercices, 20 séances, 2 tests GOWOD, ids uniques', () => {
  assert.equal(BIBLIOTHEQUE_IMPORTEE.length, 73);
  assert.equal(donnees.seances.length, 20);
  assert.equal(donnees.testsGowod.length, 2);
  assert.equal(new Set(BIBLIOTHEQUE.map((e) => e.id)).size, BIBLIOTHEQUE.length);
  for (const e of BIBLIOTHEQUE) {
    assert.ok(['aucun', 'rouleau', 'kettlebell', 'mur', 'banc', 'deux-charges'].includes(e.materiel), e.n);
    assert.equal(typeof e.cotes, 'boolean');
    assert.equal(typeof e.actif, 'boolean');
  }
  assert.equal(TESTS.length, 12);
});

test('durée exacte pour toutes les combinaisons objectif × durée × moment', () => {
  for (const objectif of OBJ) for (const moment of MOMENTS) for (let duree = 5; duree <= 30; duree++) {
    for (const seed of [1, 2, 3]) {
      const s = generer({ objectif, moment, duree, date: '2026-11-19' }, BIBLIOTHEQUE, journal, { seed });
      assert.equal(dureeTotale(s.blocks), duree * 60, `${objectif}/${moment}/${duree}`);
      assert.equal(dureeDeroule(deroule(s)), duree * 60);
      for (const b of s.blocks) for (const st of b.steps) {
        assert.equal(st.sec % 5, 0);
        assert.ok(st.sec >= 15, `${b.nom} ${st.sec}s`);
      }
    }
  }
});

test('durée exacte avec contraintes, douleur et sport aléatoires', () => {
  const r = rng(42);
  const zones = ['hanches', 'dos', 'epaules', 'jambes', 'cou', 'thorax'];
  const sports = [null, { type: 'course' }, { type: 'velo' }, { type: 'natation' }, { type: 'crossfit', wod: '21-15-9 thrusters, pull-ups' }, { type: 'crossfit', wod: 'back squat 5x5, step-ups', quand: 'veille' }];
  for (let i = 0; i < 1500; i++) {
    const contraintes = {
      sansRouleau: r() < 0.4, sansMateriel: r() < 0.3, sansMur: r() < 0.3, sansFlexion: r() < 0.3,
      maxExercices: r() < 0.3 ? 3 + Math.floor(r() * 8) : undefined,
    };
    const input = {
      objectif: OBJ[Math.floor(r() * OBJ.length)], moment: MOMENTS[Math.floor(r() * 2)], duree: 5 + Math.floor(r() * 26), date: '2026-11-19',
      contraintes,
      douleur: r() < 0.3 ? { zone: zones[Math.floor(r() * zones.length)], cote: r() < 0.5 ? 'G' : 'D' } : null,
      sport: sports[Math.floor(r() * sports.length)],
      priorites: r() < 0.3 ? [{ zone: 'hanches', cote: 'G' }, { zone: 'chevilles', cote: null }] : [],
    };
    const s = generer(input, BIBLIOTHEQUE, journal, { seed: i });
    const ctx = JSON.stringify(input);
    assert.equal(dureeTotale(s.blocks), input.duree * 60, ctx);
    if (contraintes.maxExercices) assert.ok(s.blocks.length <= Math.max(2, contraintes.maxExercices), ctx);
    for (const b of s.blocks) for (const ex of exOf(b)) {
      if (contraintes.sansRouleau) assert.notEqual(ex.materiel, 'rouleau', ctx);
      if (contraintes.sansMateriel) assert.ok(ex.materiel === 'aucun' || (ex.materiel === 'mur' && false), `${ex.n} ${ctx}`);
      if (contraintes.sansMur) assert.notEqual(ex.materiel, 'mur', ctx);
      if (contraintes.sansFlexion) assert.ok(!ex.flexion, `${ex.n} ${ctx}`);
      if (input.douleur && ex.z.includes(input.douleur.zone)) assert.ok(!ex.actif && ex.t !== 'force', `${ex.n} ${ctx}`);
    }
    if (input.douleur) assert.ok(s.alertes.some((a) => a.includes('fourmillements')));
    // remplacement : le total reste exact
    const cible = s.blocks.find((b) => b.kind !== 'protocole');
    const s2 = remplacer(s, cible.uid, BIBLIOTHEQUE);
    if (s2) assert.equal(dureeTotale(s2.blocks), input.duree * 60, 'remplacer ' + ctx);
  }
});

test('aucun exercice actif le soir (hors activation avant sport), ouverture et clôture imposées', () => {
  for (const objectif of ['relax', 'mob', 'post']) for (let duree = 5; duree <= 30; duree++) {
    const s = generer({ objectif, moment: 'soir', duree }, BIBLIOTHEQUE, journal, { seed: duree });
    for (const b of s.blocks) for (const ex of exOf(b)) {
      assert.ok(!ex.actif, `${ex.n} actif le soir (${objectif} ${duree})`);
      assert.notEqual(ex.t, 'force');
      assert.notEqual(ex.materiel, 'kettlebell');
    }
    assert.equal(s.blocks[0].role, 'ouverture');
    assert.ok(OUVERTURES.includes(s.blocks[0].exId), s.blocks[0].exId);
    assert.ok(['jambes-au-mur', 'respiration-jambes-surelevees'].includes(s.blocks.at(-1).exId));
  }
});

test('matin mobilité : protocole 90/90 enchaîné, asymétrie D passif / G actif', () => {
  const s = generer({ objectif: 'mob', moment: 'matin', duree: 20 }, BIBLIOTHEQUE, [], { seed: 7 });
  const p = s.blocks.find((b) => b.kind === 'protocole');
  assert.ok(p);
  const [dP, dPa, dR, gP, gPa, gR] = p.steps;
  assert.deepEqual([dPa.sec, dR.sec, gPa.sec, gR.sec], [20, 15, 20, 15]);
  assert.ok(gP.sec >= 45 && gP.sec <= 90);
  assert.ok(dP.sec - gP.sec >= 15 && dP.sec - gP.sec <= 30, `${dP.sec} / ${gP.sec}`);
  assert.ok(dPa.chain && dR.chain && gPa.chain && gR.chain && !dP.chain && !gP.chain);
  const lift = s.blocks.find((b) => b.role === 'liftoff');
  assert.ok(lift && lift.steps[1].sec > lift.steps[0].sec);
  const forces = s.blocks.filter((b) => b.role === 'force');
  assert.equal(forces.length, 2);
  // journal vide : premier palier, sans charge
  for (const b of forces) assert.ok(ECHELLES.some((e) => e.paliers[0].includes(b.exId)), b.exId);
});

test('force poids du corps après une séance de jambes lourde', () => {
  const s = generer({ objectif: 'mob', moment: 'matin', duree: 20, sport: { type: 'crossfit', wod: 'Back squat 5x5 + step-ups', quand: 'veille' } }, BIBLIOTHEQUE, [], { seed: 3 });
  for (const b of s.blocks) assert.notEqual(byId.get(b.exId).materiel, 'kettlebell');
  assert.ok(s.blocks.some((b) => b.role === 'force' && b.poidsDuCorps));
});

test('rouleau limité à 45 s, activation : dynamique uniquement', () => {
  for (let d = 5; d <= 30; d++) {
    const s = generer({ objectif: 'post', moment: 'matin', duree: d }, BIBLIOTHEQUE, journal, { seed: d });
    for (const b of s.blocks) if (b.t === 'roll') for (const st of b.steps) assert.ok(st.sec <= 45 && st.sec >= 30);
    for (const o of ['course', 'velo']) {
      const a = generer({ objectif: o, moment: 'matin', duree: d }, BIBLIOTHEQUE, journal, { seed: d });
      for (const b of a.blocks) assert.ok(['dyn', 'force'].includes(b.t), b.nom);
    }
  }
});

test('les étapes chain ne reçoivent pas de transition', () => {
  const s = generer({ objectif: 'mob', moment: 'matin', duree: 15 }, BIBLIOTHEQUE, [], { seed: 11 });
  const d = deroule(s);
  assert.ok(d.some((e) => e.chain));
  d.forEach((e, i) => {
    if (e.kind === 'exercice' && e.chain) assert.equal(d[i - 1].kind, 'exercice');
    if (e.kind === 'exercice' && !e.chain) assert.equal(d[i - 1].kind, 'transition');
    if (e.kind === 'transition') assert.equal(e.sec, TRANSITION);
  });
  const r = resumeSeance(s);
  assert.ok(r.contenu.length > 10 && r.exercices.length > 2);
});

test('tableau de bord, série et bilan', () => {
  const db = tableauDeBord(journal, '2026-11-19');
  assert.equal(db.total, 20);
  assert.equal(db.minutesMois, 40);
  assert.equal(db.resteMinutes, 80);
  assert.equal(db.semainesRestantes, 3); // 16–22, 23–29, 30 nov.
  assert.equal(db.resteParSemaine, 27);
  const j = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-16'].map((date) => ({ date, duree: 10 }));
  assert.equal(serieSemaines(j, '2026-11-19'), 2);
  const b = bilanMensuel(journal, BIBLIOTHEQUE, '2026-10');
  assert.equal(b.seances, 11);
  assert.ok(b.ressentis.length >= 1);
  assert.ok(b.reco.length >= 2);
  const c = compteParExercice(journal, BIBLIOTHEQUE);
  assert.ok(c.get('pigeon-stretch') >= 5);
});

test('scores du test 1–5 et asymétries', () => {
  const notes = Object.fromEntries(TESTS.map((t) => [t.id, t.bilateral ? { D: 3, G: 3 } : { v: 4 }]));
  notes['hanche-9090'] = { D: 2, G: 4 };
  notes['epaule-re'] = { D: 4, G: 3 };
  const r = scoresTest(notes);
  assert.equal(r.asymetries.length, 2);
  assert.equal(r.asymetries[0].niveau, 'prioritaire');
  assert.equal(r.asymetries[1].niveau, 'à surveiller');
  assert.deepEqual(r.priorites, [{ zone: 'hanches', cote: 'D', testId: 'hanche-9090' }]);
  assert.ok(r.global > 3 && r.global < 4);
});

test('le service worker met en cache tous les fichiers de l\'app', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
  const root = new URL('..', import.meta.url).pathname;
  for (const dir of ['src', 'assets']) for (const f of walk(root + dir)) {
    const rel = f.slice(root.length);
    assert.ok(sw.includes(`"${rel}"`), `${rel} absent de sw.js`);
  }
});

test('fusion entre appareils : union, version la plus récente, suppressions', async () => {
  const { fusionner } = await import('../src/engine/fusion.js');
  const base = [{ id: 'imp0', date: '2026-09-20', duree: 9 }];
  const a = { journal: [...base, { id: 'a1', date: '2026-11-18', duree: 10, maj: 100 }, { id: 'x', date: '2026-11-10', duree: 5, maj: 50 }], supprimes: {}, reglages: { minutesParMois: 150, maj: 300 } };
  const b = { journal: [...base, { id: 'b1', date: '2026-11-19', duree: 12, maj: 200 }, { id: 'x', date: '2026-11-10', duree: 8, maj: 80 }], supprimes: { imp0: 150 }, reglages: { minutesParMois: 120, maj: 100 } };
  const f = fusionner(a, b);
  assert.deepEqual(f.journal.map((e) => e.id), ['x', 'a1', 'b1']);
  assert.equal(f.journal.find((e) => e.id === 'x').duree, 8);
  assert.equal(f.reglages.minutesParMois, 150);
  // une entrée modifiée après sa suppression est conservée
  const g = fusionner({ journal: [{ id: 'y', date: '2026-11-01', maj: 500 }] }, { journal: [], supprimes: { y: 400 } });
  assert.equal(g.journal.length, 1);
  // fusion idempotente
  assert.deepEqual(fusionner(f, f).journal, f.journal);
});

test('import d\'exercices en masse : texte tableur, en-tête libre, JSON', async () => {
  const { analyserTexte, planImport, MODELE_CSV } = await import('../src/engine/importExercices.js');
  const r = analyserTexte(MODELE_CSV);
  assert.equal(r.length, 3);
  assert.ok(r.every((x) => !x.erreurs.length), JSON.stringify(r.map((x) => x.erreurs)));
  assert.deepEqual(r[0].ex.z, ['hanches']);
  assert.deepEqual(r[0].ex.o, ['relax', 'post']);
  assert.equal(r[0].ex.t, 'stat');
  assert.equal(r[0].ex.cotes, true);
  assert.equal(r[1].ex.materiel, 'kettlebell');
  assert.equal(r[1].ex.actif, true);
  assert.deepEqual(r[1].ex.activation, ['course']);
  assert.equal(r[2].ex.p, true);

  // collé depuis Numbers / Excel (tabulations), sans en-tête, valeurs approximatives
  const tsv = analyserTexte('Cercles de nuque\tCou\tdétente\tDynamique\t\tnon\nSans zone\t\tmob\tdyn\n');
  assert.deepEqual(tsv[0].ex.z, ['cou']);
  assert.deepEqual(tsv[0].ex.o, ['relax']);
  assert.ok(tsv[1].erreurs.length);

  // JSON au format de la bibliothèque
  const js = analyserTexte(JSON.stringify([{ n: 'Test JSON', z: ['dos'], o: ['relax'], t: 'stat', c: 'x' }]));
  assert.equal(js[0].ex.n, 'Test JSON');

  // plan : doublon de la base ignoré, mise à jour d'un perso existant, ajout
  const plan = planImport([
    ...analyserTexte('Nom;Zones;Objectifs;Type\nPigeon stretch;hanches;relax;statique\nMon exo;dos;relax;statique\nNouveau;dos;tous;dyn'),
  ], [{ id: 'perso-a', n: 'Mon exo', z: ['dos'], o: ['mob'], t: 'dyn' }], BIBLIOTHEQUE);
  assert.equal(plan.ignores.length, 1);
  assert.equal(plan.majs.length, 1);
  assert.equal(plan.majs[0].id, 'perso-a');
  assert.deepEqual(plan.majs[0].o, ['relax']);
  assert.equal(plan.ajouts.length, 1);
  assert.deepEqual(plan.ajouts[0].o, ['relax', 'mob', 'post']);
});

test('les exercices importés sont utilisés par le générateur', async () => {
  const { analyserTexte, planImport } = await import('../src/engine/importExercices.js');
  const { exercicePerso } = await import('../src/data/bibliotheque.js');
  const lignes = Array.from({ length: 30 }, (_, i) => `Exo importé ${i};hanches;relax, mob, post;${i % 2 ? 'statique' : 'dynamique'};aucun;oui;non;Consigne ${i};course, vélo;oui`).join('\n');
  const plan = planImport(analyserTexte(lignes), [], BIBLIOTHEQUE);
  assert.equal(plan.ajouts.length, 30);
  const lib = [...BIBLIOTHEQUE, ...plan.ajouts.map(exercicePerso)];
  let vus = 0;
  for (const objectif of ['relax', 'mob', 'post', 'course']) for (let seed = 0; seed < 5; seed++) {
    const s = generer({ objectif, moment: 'matin', duree: 20 }, lib, [], { seed });
    assert.equal(dureeTotale(s.blocks), 1200);
    vus += s.blocks.filter((b) => b.exId.startsWith('perso-')).length;
  }
  assert.ok(vus > 10, `exercices importés retenus : ${vus}`);
});

test('fiches vidéo (exercices-complementaires.json) intégrées et respectées par le générateur', async () => {
  const { BIBLIOTHEQUE_VIDEO } = await import('../src/data/bibliotheque.js');
  const { analyserTexte } = await import('../src/engine/importExercices.js');
  const { readFileSync } = await import('node:fs');
  assert.equal(BIBLIOTHEQUE_VIDEO.length, 14);
  const v = (id) => BIBLIOTHEQUE_VIDEO.find((e) => e.id === 'video-' + id);
  assert.deepEqual(v('fente-mur-charge').materiels, ['kettlebell', 'mur']);
  assert.equal(v('hip-cars-foam-roller').materiel, 'rouleau');
  assert.equal(v('rotations-tete-ventre').actif, false);
  assert.deepEqual(v('rotations-tete-ventre').z, ['cou']);
  assert.ok(!v('rotation-90-90-decollement').rotExt && v('rotation-90-90-decollement').cotes); // jambe arrière : rotation interne
  assert.ok(v('pont-sureleve-psoas-elastique').z.includes('post'));
  assert.ok(v('flexion-active-allonge').c.includes('2 × 10 par côté'));
  assert.equal(new Set(BIBLIOTHEQUE.map((e) => e.n.toLowerCase())).size, BIBLIOTHEQUE.length, 'noms en double');

  // le même fichier collé dans « Importer » est lu sans erreur
  const r = analyserTexte(readFileSync(new URL('../exercices-complementaires.json', import.meta.url), 'utf8'));
  assert.equal(r.length, 14);
  assert.ok(r.every((x) => !x.erreurs.length));

  // contraintes : sans mur → jamais la fente au mur ; sans rouleau → jamais les hip CARs au rouleau
  let vus = 0;
  for (let seed = 0; seed < 300; seed++) {
    const s = generer({ objectif: 'mob', moment: 'matin', duree: 5 + (seed % 26), contraintes: { sansMur: true, sansRouleau: true } }, BIBLIOTHEQUE, [], { seed });
    assert.equal(dureeTotale(s.blocks), (5 + (seed % 26)) * 60);
    for (const b of s.blocks) assert.ok(!['video-fente-mur-charge', 'video-hip-cars-foam-roller'].includes(b.exId), b.nom);
    vus += s.blocks.filter((b) => b.exId.startsWith('video-')).length;
    const soir = generer({ objectif: 'relax', moment: 'soir', duree: 15 }, BIBLIOTHEQUE, [], { seed });
    for (const b of soir.blocks) assert.ok(!b.exId.startsWith('video-') || ['video-rotations-tete-ventre', 'video-grenouille-dynamique'].includes(b.exId), b.nom);
  }
  assert.ok(vus > 100, `fiches vidéo retenues : ${vus}`);
});

test('variété : séances enchaînées et bouton « Autre »', () => {
  for (const [objectif, moment, duree] of [['mob', 'matin', 12], ['mob', 'matin', 20], ['relax', 'soir', 12], ['post', 'matin', 15], ['mob', 'soir', 15]]) {
    const recents = [];
    const vus = new Map();
    let precedent = null;
    for (let i = 0; i < 8; i++) {
      const s = generer({ objectif, moment, duree, date: '2026-12-07', recents }, BIBLIOTHEQUE, [], { seed: 500 + i });
      const ids = s.blocks.map((b) => b.exId).filter((id) => !['respiration-ventrale', 'jambes-au-mur'].includes(id));
      for (const id of ids) vus.set(id, (vus.get(id) || 0) + 1);
      if (precedent) {
        const communs = ids.filter((id) => precedent.includes(id) && id !== '9090-passif').length;
        assert.ok(communs <= Math.ceil(ids.length / 3), `${objectif} ${duree} : ${communs} exercices repris sur ${ids.length}`);
      }
      precedent = ids;
      recents.unshift(ids);
    }
    // hors protocole 90/90, aucun exercice dans plus de la moitié des séances
    for (const [id, n] of vus) if (id !== '9090-passif') assert.ok(n <= 4, `${objectif} ${duree} : ${id} ${n}/8`);
  }
  // « Autre » écarte la proposition affichée
  const a = generer({ objectif: 'post', moment: 'matin', duree: 12 }, BIBLIOTHEQUE, [], { seed: 1 });
  const ida = a.blocks.map((b) => b.exId);
  const b = generer({ objectif: 'post', moment: 'matin', duree: 12, eviter: ida }, BIBLIOTHEQUE, [], { seed: 1 });
  assert.ok(b.blocks.filter((x) => ida.includes(x.exId)).length <= 1);
});

test('ouverture du soir : variée et remplaçable', () => {
  const vues = new Set();
  for (let i = 0; i < 30; i++) vues.add(generer({ objectif: 'relax', moment: 'soir', duree: 10 }, BIBLIOTHEQUE, [], { seed: i }).blocks[0].exId);
  assert.ok(vues.size >= 3, [...vues].join());
  const s = generer({ objectif: 'relax', moment: 'soir', duree: 10 }, BIBLIOTHEQUE, [], { seed: 2 });
  const r = remplacer(s, s.blocks[0].uid, BIBLIOTHEQUE);
  assert.ok(r && r.blocks[0].exId !== s.blocks[0].exId && OUVERTURES.includes(r.blocks[0].exId));
  assert.equal(r.blocks[0].role, 'ouverture');
  assert.equal(dureeTotale(r.blocks), 600);
  // l'ouverture garde ses bornes (45 s à 3 min) quel que soit l'exercice
  for (const st of r.blocks[0].steps) assert.ok(st.sec >= 45 && st.sec <= 180, st.sec);
});

test('routine Réveil 6 min : exercices et ordre fixes, durée exacte', async () => {
  const { ROUTINES } = await import('../src/data/bibliotheque.js');
  const r = ROUTINES.find((x) => x.id === 'reveil-6');
  for (const id of r.exercices) assert.ok(byId.get(id), id);
  for (const duree of [5, 6, 8, 10, 15]) {
    const s = generer({ objectif: r.objectif, moment: 'matin', duree, routine: r.exercices }, BIBLIOTHEQUE, [], { seed: duree });
    assert.deepEqual(s.blocks.map((b) => b.exId), r.exercices);
    assert.equal(dureeTotale(s.blocks), duree * 60);
    assert.equal(dureeDeroule(deroule(s)), duree * 60);
  }
  // à 6 min, chaque exercice dure environ 1 min
  const s6 = generer({ objectif: r.objectif, moment: 'matin', duree: 6, routine: r.exercices }, BIBLIOTHEQUE, [], { seed: 1 });
  for (const b of s6.blocks) assert.ok(b.steps[0].sec >= 55 && b.steps[0].sec <= 70, `${b.nom} ${b.steps[0].sec}`);
});

test('activation matinale : mouvements doux et variés, sans tenue ni charge', () => {
  const vus = new Map();
  for (let i = 0; i < 60; i++) {
    for (const duree of [5, 8, 12, 20]) {
      const s = generer({ objectif: 'reveil', moment: 'matin', duree }, BIBLIOTHEQUE, [], { seed: i * 31 + duree });
      assert.equal(dureeTotale(s.blocks), duree * 60);
      for (const b of s.blocks) {
        assert.equal(b.t, 'dyn', b.nom);
        assert.ok(byId.get(b.exId).o.includes('reveil'), b.nom);
        vus.set(b.exId, (vus.get(b.exId) || 0) + 1);
      }
      assert.ok(!s.notes.some((n) => n.startsWith('Rotation externe')));
    }
  }
  assert.ok(vus.size >= 18, `${vus.size} exercices`);
  // les 5 exercices de la vidéo y apparaissent tous
  for (const id of ['marche-genoux-hauts', 'cercles-epaules-arriere', 'squat-rotation-t', 'ecart-assis-pieds', 'spiderman-climbers']) assert.ok(vus.get(id) > 5, `${id} ${vus.get(id) || 0}`);
});

const ZONES_MAL = ['hanches', 'dos', 'thorax', 'epaules', 'cou', 'jambes', 'post', 'bras', 'tronc'];
test('douleur « éviter » : rien ne sollicite la zone ; « soulager » : doux, sans charge, dose limitée', async () => {
  const { sollicite, maxSoulager } = await import('../src/engine/douleur.js');
  for (const zone of ZONES_MAL) for (const objectif of [...OBJ, 'reveil']) for (const moment of MOMENTS) for (const duree of [5, 12, 25]) for (let seed = 0; seed < 3; seed++) {
    const base = { objectif, moment, duree, date: '2026-11-19' };
    const ctx = `${zone} ${objectif} ${moment} ${duree} ${seed}`;
    const a = generer({ ...base, douleurs: [{ zone, mode: 'eviter' }] }, BIBLIOTHEQUE, journal, { seed });
    assert.equal(dureeTotale(a.blocks), duree * 60, ctx);
    for (const b of a.blocks) for (const ex of exOf(b)) assert.ok(!sollicite(ex).has(zone), `${ex.n} (${ctx})`);
    const s = generer({ ...base, douleurs: [{ zone, mode: 'soulager', intensite: 3 }] }, BIBLIOTHEQUE, journal, { seed });
    assert.equal(dureeTotale(s.blocks), duree * 60, ctx);
    for (const b of s.blocks) for (const ex of exOf(b)) if (sollicite(ex).has(zone)) assert.ok(!ex.actif && ex.t !== 'force' && ex.materiel !== 'kettlebell', `${ex.n} (${ctx})`);
    if (objectif !== 'relax' && objectif !== 'post' && objectif !== 'gainage') assert.ok(s.blocks.filter((b) => b.z.includes(zone)).length <= maxSoulager(duree) + (moment === 'soir' ? 2 : 0), ctx);
  }
});

test('douleur : à 6/10 ou plus la zone est évitée, ancien format accepté, routine filtrée', async () => {
  const { normaliserDouleurs, sollicite } = await import('../src/engine/douleur.js');
  const { ROUTINES } = await import('../src/data/bibliotheque.js');
  assert.equal(normaliserDouleurs({ douleurs: [{ zone: 'dos', mode: 'soulager', intensite: 6 }] })[0].mode, 'eviter');
  assert.equal(normaliserDouleurs({ douleurs: [{ zone: 'dos', mode: 'soulager', intensite: 5 }] })[0].mode, 'soulager');
  assert.equal(normaliserDouleurs({ douleur: { zone: 'cou' } })[0].mode, 'soulager');
  for (const zone of ZONES_MAL) {
    const s = generer({ objectif: 'reveil', moment: 'matin', duree: 6, routine: ROUTINES[0].exercices, douleurs: [{ zone, mode: 'eviter' }] }, BIBLIOTHEQUE, [], { seed: 1 });
    assert.equal(dureeTotale(s.blocks), 360);
    for (const b of s.blocks) assert.ok(!sollicite(byId.get(b.exId)).has(zone), `${zone} ${b.nom}`);
  }
});

test('suivi de la douleur : texte libre, note après séance, « c\'est passé »', async () => {
  const { lireRessenti, douleursASuivre } = await import('../src/engine/douleur.js');
  assert.deepEqual(lireRessenti('douleur au mollet et à la fesse gauches').map((d) => d.zone + d.cote).sort(), ['hanchesG', 'jambesG']);
  assert.deepEqual(lireRessenti('plus de douleur au dos'), []);
  const j = [
    { id: 'a', date: '2026-12-10', douleurs: [{ zone: 'dos', cote: null, avant: 2, apres: 4 }] },
    { id: 'b', date: '2026-12-01', ressenti: 'raideur cheville droite' },
    { id: 'c', date: '2026-10-01', ressenti: 'douleur au cou' },
  ];
  const s = douleursASuivre(j, '2026-12-12', ressentiDe);
  assert.deepEqual(s.liste.map((d) => d.zone), ['dos', 'jambes']);
  assert.ok(s.liste[0].aggravee && s.liste[0].mode === 'eviter');
  assert.equal(douleursASuivre(j, '2026-12-12', ressentiDe, s.ids).liste.length, 0);
  const regle = [{ id: 'd', date: '2026-12-11', douleurs: [{ zone: 'dos', cote: null, avant: 1, apres: 0 }] }, ...j];
  assert.ok(!douleursASuivre(regle, '2026-12-12', ressentiDe).liste.some((d) => d.zone === 'dos'));
});

test('côté de hanche : suit le dernier test', () => {
  assert.deepEqual(coteHanches({ 'hanche-9090': { D: 4, G: 2 }, 'hanche-9090-inv': { D: 3, G: 3 } }), { passif: 'G', actif: null });
  const s = generer({ objectif: 'mob', moment: 'matin', duree: 12, hanches: { passif: 'G', actif: null } }, BIBLIOTHEQUE, [], { seed: 4 });
  const p = s.blocks.find((b) => b.kind === 'protocole');
  assert.ok(p.steps[3].sec > p.steps[0].sec);
});

test('fiches complètes : étapes, sensation, erreur, version facile, sans dosage caché', async () => {
  const { POSITIONS } = await import('../src/data/fiches.js');
  const { SCHEMAS } = await import('../src/data/schemas.js');
  for (const e of BIBLIOTHEQUE) {
    assert.ok(POSITIONS[e.pos], e.id);
    assert.ok(e.etapes?.length >= 3 && e.sentir && e.erreur && e.facile, e.id);
    if (!e.id.startsWith('respiration')) assert.ok(!/\d+ ?(×|s\b|min|fois|répét|kg)/.test(e.c), `${e.id} : ${e.c}`);
    if (e.cotes) assert.ok(!/change de (jambe|côté|bras)/i.test(e.c), `${e.id} : le minuteur gère déjà les côtés`);
  }
  for (const id of Object.keys(SCHEMAS)) assert.ok(byId.get(id), id);
  assert.ok(BIBLIOTHEQUE.filter((e) => !SCHEMAS[e.id]).length <= 10);
});

test('mobilité : épaules et haut du dos présents, hanches limitées, positions regroupées', () => {
  let hanches = 0, total = 0, changements = 0;
  for (let seed = 0; seed < 100; seed++) {
    const s = generer({ objectif: 'mob', moment: 'matin', duree: 15 }, BIBLIOTHEQUE, [], { seed });
    for (const z of ['epaules', 'thorax']) assert.ok(s.blocks.some((b) => b.z.includes(z)), `${z} ${seed}`);
    for (const b of s.blocks) { const t = b.steps.reduce((a, x) => a + x.sec, 0); total += t; if (b.z.includes('hanches')) hanches += t / b.z.length; }
    const r = generer({ objectif: 'reveil', moment: 'matin', duree: 8 }, BIBLIOTHEQUE, [], { seed });
    changements += changementsPosition(r.blocks);
  }
  assert.ok(hanches / total < 0.52, `hanches ${hanches / total}`);
  assert.ok(changements / 100 <= 1.5, `réveil ${changements / 100}`);
});

test('progression : monte après 3 séances, redescend si dur ou après une pause', () => {
  const j = (dates, id, x = {}) => dates.map((date, i) => ({ id: date + i, date, duree: 12, exercices: [{ id, sec: 45 }], ...x }));
  const niv = (l, date) => niveaux(l, BIBLIOTHEQUE, date).squat.palier;
  const trois = j(['2026-12-01', '2026-12-04', '2026-12-08'], 'yogi-squat');
  assert.equal(niv(trois.slice(0, 2), '2026-12-09'), 0);
  assert.equal(niv(trois, '2026-12-09'), 1);
  assert.equal(niv(j(['2026-12-01', '2026-12-04', '2026-12-08'], 'yogi-squat', { effort: 'dur' }), '2026-12-09'), 0);
  assert.equal(niv([...trois, ...j(['2026-12-10', '2026-12-12'], 'goblet-squat-tenu', { effort: 'dur' })], '2026-12-13'), 0);
  assert.equal(niv(trois, '2027-02-01'), 0);
  // un exercice trop avancé n'est jamais proposé
  for (const objectif of ['mob', 'gainage']) for (let seed = 0; seed < 60; seed++) {
    const s = generer({ objectif, moment: 'matin', duree: 20, date: '2026-12-09' }, BIBLIOTHEQUE, trois, { seed });
    const trop = tropAvances(niveaux(trois, BIBLIOTHEQUE, '2026-12-09'));
    for (const b of s.blocks) assert.ok(!trop.includes(b.exId), b.nom);
  }
});

test('gainage : mobiliser, renforcer plusieurs axes, relâcher ; compte comme renforcement', () => {
  const vus = new Set();
  for (let seed = 0; seed < 80; seed++) {
    const s = generer({ objectif: 'gainage', moment: 'matin', duree: 15 }, BIBLIOTHEQUE, [], { seed });
    assert.equal(s.blocks[0].role, 'debut');
    assert.equal(s.blocks.at(-1).role, 'fin');
    const axes = new Set(s.blocks.map((b) => ECHELLES.find((e) => e.gainage && e.paliers.flat().includes(b.exId))?.id).filter(Boolean));
    assert.ok(axes.size >= 3, [...axes].join());
    for (const b of s.blocks) { vus.add(b.exId); if (byId.get(b.exId).max) for (const st of b.steps) assert.ok(st.sec <= 50, `${b.nom} ${st.sec}`); }
    const m = generer({ objectif: 'mob', moment: 'matin', duree: 12 }, BIBLIOTHEQUE, [], { seed });
    assert.equal(m.blocks.filter((b) => b.role === 'gainage').length, 1);
  }
  assert.ok(vus.size >= 20, `${vus.size}`);
  const s = generer({ objectif: 'mob', moment: 'matin', duree: 15 }, BIBLIOTHEQUE, [], { seed: 1 });
  assert.equal(seancesForceSemaine([{ id: 'x', date: '2026-12-08', duree: 15, exercices: resumeSeance(s).exercices }], BIBLIOTHEQUE, '2026-12-09'), 1);
});
