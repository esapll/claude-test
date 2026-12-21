// Gainage profond et force par résistance, inspirés du Pilates au sol.
// Sans machine ni banc : poids du corps ou une seule kettlebell.
const e = (id, n, vo, z, t, x = {}) => ({ id: 'pil-' + id, n, vo, z, o: ['gainage'], t, actif: true, k: n.toLowerCase(), ...x });

export const PILATES = [
  // Ventre : résister à la cambrure
  e('toe-taps', 'Poser un pied puis l\'autre, sur le dos', 'Toe taps', ['tronc'], 'dyn', { cibles: ['ventre'] }),
  e('dead-bug', 'Bras et jambe opposés qui s\'éloignent, sur le dos', 'Dead bug', ['tronc'], 'dyn', { cibles: ['ventre'] }),
  e('dead-bug-kb', 'Tendre une jambe, kettlebell tenue à bout de bras, sur le dos', 'Dead bug avec kettlebell', ['tronc', 'epaules'], 'force', { materiel: 'kettlebell', cibles: ['ventre'] }),
  e('single-leg-stretch', 'Changer de jambe, tête et épaules décollées', 'Single leg stretch', ['tronc'], 'force', { flexion: true, max: 45, cibles: ['ventre'] }),
  e('hundred', 'Petits battements de bras, jambes en l\'air', 'The hundred', ['tronc'], 'force', { flexion: true, max: 45, cibles: ['ventre'] }),
  e('roll-back', 'Dérouler le dos vers l\'arrière, assis', 'Half roll back', ['tronc', 'dos'], 'dyn', { flexion: true, cibles: ['ventre'] }),
  // Planches
  e('planche-genoux', 'Planche sur les avant-bras, genoux au sol', 'Planche, genoux au sol', ['tronc', 'epaules'], 'force', { max: 45, cibles: ['ventre'] }),
  e('planche', 'Planche sur les avant-bras, jambes tendues', 'Planche', ['tronc', 'epaules'], 'force', { max: 45, cibles: ['ventre'] }),
  e('leg-pull', 'Planche sur les mains, lever une jambe', 'Leg pull front', ['tronc', 'epaules'], 'force', { max: 45, cibles: ['ventre', 'fessiers'] }),
  e('bear', 'À 4 pattes, genoux décollés du sol', 'Bear hover', ['tronc', 'epaules'], 'force', { max: 45, cibles: ['ventre'] }),
  // Côtés
  e('side-plank-genoux', 'Gainage sur le côté, genoux au sol', 'Side plank, genoux au sol', ['tronc'], 'force', { cotes: true, max: 45, cibles: ['cotes'] }),
  e('side-plank', 'Gainage sur le côté, jambes tendues', 'Side plank', ['tronc', 'epaules'], 'force', { cotes: true, max: 45, cibles: ['cotes'] }),
  // Dos et arrière du corps
  e('bird-dog', 'Bras et jambe opposés tendus, à 4 pattes', 'Bird dog', ['tronc', 'dos'], 'dyn', { cibles: ['dosprofond'] }),
  e('dart', 'Décoller le buste, bras le long du corps, à plat ventre', 'Dart', ['dos', 'thorax'], 'force', { max: 45, cibles: ['dosprofond', 'hautdos'] }),
  e('swimming', 'Battements bras et jambes, à plat ventre', 'Swimming', ['dos', 'epaules'], 'force', { max: 45, cibles: ['dosprofond', 'hautdos'] }),
  // Hanches et fessiers
  e('pont-une-jambe', 'Pont fessier sur une jambe', 'Single leg bridge', ['post', 'tronc'], 'force', { cotes: true, cibles: ['fessiers', 'ischios'] }),
  e('pont-kb', 'Pont fessier, kettlebell sur le bassin', 'Pont avec kettlebell', ['post'], 'force', { materiel: 'kettlebell', cibles: ['fessiers', 'ischios'] }),
  e('side-leg-lift', 'Lever la jambe du dessus, allongé sur le côté', 'Side leg lift', ['hanches'], 'force', { cotes: true, cibles: ['fessiers'] }),
  e('inner-thigh', 'Lever la jambe du dessous, allongé sur le côté', 'Inner thigh lift', ['hanches'], 'force', { cotes: true, cibles: ['adducteurs'] }),
  // Résistance, haut du corps
  e('pompe-genoux', 'Pompes coudes serrés, genoux au sol', 'Pilates push-up, genoux au sol', ['epaules', 'bras'], 'force', { max: 45, cibles: ['pousser'] }),
  e('pompe', 'Pompes coudes serrés, jambes tendues', 'Pilates push-up', ['epaules', 'bras', 'tronc'], 'force', { max: 45, cibles: ['pousser'] }),
  e('tirage-kb', 'Tirer la kettlebell vers la hanche, buste penché', 'Rowing un bras', ['epaules', 'thorax'], 'force', { materiel: 'kettlebell', cotes: true, cibles: ['hautdos', 'tirer'] }),
  e('valise-kb', 'Marcher sur place, kettlebell dans une main', 'Suitcase march', ['tronc', 'hanches'], 'force', { materiel: 'kettlebell', cotes: true, cibles: ['cotes'] }),
];

export const FICHES_PILATES = {
  'pil-toe-taps': ['dos', ["Sur le dos, genoux au-dessus des hanches, tibias à l'horizontale.", "Expire, serre doucement le bas du ventre et pose la pointe d'un pied au sol.", "Remonte et change de jambe, sans que le bas du dos bouge."],
    "Le bas du ventre se serre, comme pour fermer un pantalon juste.", "Laisser le bas du dos se cambrer quand le pied descend.", "Descends le pied à mi-chemin."],
  'pil-dead-bug': ['dos', ["Sur le dos, bras vers le plafond, genoux au-dessus des hanches.", "Expire en éloignant un bras derrière la tête et la jambe opposée devant toi.", "Reviens et change de côté, bas du dos immobile."],
    "Tout le ventre travaille pour empêcher le dos de se cambrer.", "Bloquer le souffle ou descendre la jambe trop bas.", "Bouge seulement la jambe, ou seulement le bras."],
  'pil-dead-bug-kb': ['dos', ["Sur le dos, kettlebell tenue à deux mains au-dessus de la poitrine, bras tendus.", "Genoux au-dessus des hanches, tends une jambe devant toi en expirant.", "Reviens et change de jambe. La kettlebell ne bouge pas."],
    "Le ventre et l'avant des épaules.", "Laisser la charge partir vers la tête.", "Sans kettlebell, mains jointes vers le plafond."],
  'pil-single-leg-stretch': ['dos', ["Sur le dos, décolle la tête et les épaules, un genou vers la poitrine.", "Tends l'autre jambe devant toi.", "Change de jambe en expirant, bassin immobile."],
    "Le ventre, pas la nuque.", "Tirer sur le cou ou descendre la jambe trop bas.", "Tête posée au sol, jambe tendue plus haut."],
  'pil-hundred': ['dos', ["Sur le dos, genoux au-dessus des hanches, tête et épaules décollées.", "Tends les bras le long du corps et fais de petits battements.", "Inspire puis expire longuement, sans t'arrêter de battre."],
    "Le haut et le bas du ventre.", "Rentrer le menton fort et contracter la nuque.", "Tête posée au sol, pieds au sol."],
  'pil-roll-back': ['assis', ["Assis, genoux pliés, bras tendus devant toi.", "Expire en arrondissant le bas du dos et pars en arrière, sans te poser.", "Marque un arrêt, puis reviens en te grandissant."],
    "Le ventre freine la descente.", "Partir d'un bloc, dos plat.", "Tiens l'arrière de tes cuisses."],
  'pil-planche-genoux': ['ventre', ["Avant-bras au sol, coudes sous les épaules, genoux au sol.", "Avance le bassin pour aligner épaules, hanches et genoux.", "Serre le ventre et les fessiers, et continue de respirer."],
    "Le ventre et les fessiers, jamais le bas du dos.", "Laisser le bassin s'affaisser ou les fesses monter.", "Avant-bras sur une chaise stable contre un mur."],
  'pil-planche': ['ventre', ["Avant-bras au sol, coudes sous les épaules, jambes tendues.", "Aligne tête, épaules, hanches et talons.", "Repousse le sol, serre les fessiers et respire."],
    "Tout l'avant du corps. Si le bas du dos fatigue, arrête.", "Creuser le dos quand la fatigue arrive.", "Pose les genoux."],
  'pil-leg-pull': ['ventre', ["En planche sur les mains, épaules au-dessus des poignets.", "Lève une jambe tendue de quelques centimètres.", "Repose et change, bassin immobile."],
    "Le ventre et la fesse de la jambe levée.", "Tourner le bassin en levant la jambe.", "Avant-bras au sol, ou planche sans lever la jambe."],
  'pil-bear': ['genoux', ["À 4 pattes, mains sous les épaules, orteils au sol.", "Repousse le sol et décolle les genoux de quelques centimètres.", "Dos plat, respire calmement."],
    "Le ventre et l'avant des cuisses.", "Monter les fesses ou bloquer le souffle.", "Décolle un seul genou, puis repose."],
  'pil-side-plank-genoux': ['cote', ["Sur le côté, avant-bras au sol, coude sous l'épaule, genoux pliés.", "Monte le bassin : épaules, hanches et genoux alignés.", "Repousse le sol avec l'avant-bras et respire."],
    "Le côté du ventre et la hanche du dessous.", "S'affaisser dans l'épaule.", "Bassin moins haut, la main du dessus au sol."],
  'pil-side-plank': ['cote', ["Sur le côté, avant-bras au sol, jambes tendues, un pied devant l'autre.", "Monte le bassin pour aligner tout le corps.", "Bras du dessus vers le plafond, respire."],
    "Le côté du ventre, la hanche et l'épaule du dessous.", "Laisser le bassin descendre ou partir en arrière.", "Genou du dessous au sol."],
  'pil-bird-dog': ['genoux', ["À 4 pattes, dos plat, ventre légèrement serré.", "Tends un bras devant et la jambe opposée derrière, sans dépasser l'horizontale.", "Reviens et change de côté, bassin immobile."],
    "Le ventre, le dos et la fesse de la jambe tendue.", "Cambrer pour lever la jambe plus haut.", "Lève seulement la jambe, ou seulement le bras."],
  'pil-dart': ['ventre', ["À plat ventre, front au sol, bras le long du corps.", "Tire les épaules vers les pieds et décolle légèrement la poitrine.", "Regarde le sol, nuque longue, puis redescends."],
    "Entre les omoplates et le long de la colonne.", "Lever le menton ou monter trop haut.", "Laisse les mains au sol pour aider."],
  'pil-swimming': ['ventre', ["À plat ventre, bras tendus devant toi.", "Décolle un peu les bras, la poitrine et les jambes.", "Alterne bras et jambe opposés, en petits battements réguliers."],
    "Tout l'arrière du corps, des épaules aux fessiers.", "Cambrer fort ou lever la tête.", "Jambes au sol, seuls les bras alternent."],
  'pil-pont-une-jambe': ['dos', ["Sur le dos, un pied au sol, l'autre jambe tendue.", "Pousse dans le talon et monte le bassin.", "Redescends lentement, bassin de niveau."],
    "La fesse et l'arrière de la cuisse d'appui.", "Laisser un côté du bassin descendre.", "Les deux pieds au sol, une jambe pousse plus que l'autre."],
  'pil-pont-kb': ['dos', ["Sur le dos, genoux pliés, kettlebell posée sur le bassin et tenue à deux mains.", "Monte le bassin en serrant les fessiers.", "Redescends lentement."],
    "Les fessiers.", "Cambrer en haut.", "Sans kettlebell. Une serviette pliée protège le bassin."],
  'pil-side-leg-lift': ['cote', ["Sur le côté, jambe du dessous pliée, celle du dessus tendue.", "Lève la jambe du dessus, pointe du pied vers l'avant.", "Freine la descente, bassin immobile."],
    "Le côté de la fesse du dessus.", "Rouler le bassin vers l'arrière pour monter plus haut.", "Plie un peu la jambe du dessus."],
  'pil-inner-thigh': ['cote', ["Sur le côté, pied du dessus posé devant toi, jambe du dessous tendue.", "Lève la jambe du dessous de quelques centimètres.", "Freine la descente."],
    "L'intérieur de la cuisse du dessous.", "Rouler le bassin vers l'avant.", "Plie un peu la jambe du dessous."],
  'pil-pompe-genoux': ['ventre', ["Mains sous les épaules, genoux au sol, corps aligné jusqu'aux genoux.", "Descends la poitrine, coudes serrés contre les côtes.", "Repousse le sol en expirant."],
    "L'arrière des bras, la poitrine et le ventre.", "Écarter les coudes ou laisser tomber le bassin.", "Debout, mains contre un mur."],
  'pil-pompe': ['ventre', ["En planche sur les mains, corps aligné.", "Descends la poitrine, coudes serrés contre les côtes.", "Repousse le sol en expirant."],
    "L'arrière des bras, la poitrine et le ventre.", "Creuser le dos en remontant.", "Genoux au sol."],
  'pil-tirage-kb': ['debout', ["Une main sur une chaise stable, buste penché, dos plat.", "Tire la kettlebell vers la hanche, coude près du corps.", "Freine la descente, sans tourner le buste."],
    "Entre l'omoplate et l'aisselle.", "Hausser l'épaule ou arrondir le dos.", "Sans charge, en serrant l'omoplate."],
  'pil-valise-kb': ['debout', ["Debout, kettlebell dans une main, bras le long du corps.", "Grandis-toi, épaules de niveau.", "Marche sur place lentement, sans pencher."],
    "Le côté du ventre, à l'opposé de la charge.", "Se pencher vers la charge ou à l'opposé.", "Reste immobile, pieds au sol."],
};

export const TOUS_PILATES = PILATES.map((x) => x.id);
// Départ et fin d'une séance de gainage : mobiliser la colonne, puis relâcher.
export const DEBUT_GAINAGE = ['chat-vache-lent', 'bascule-du-bassin-allonge', 'cobra-to-prayer', 'cercles-de-hanches-a-4-pattes'];
export const FIN_GAINAGE = ['posture-de-l-enfant-bras-allonges', 'genoux-poitrine-berce', 'torsion-allongee', 'posture-de-l-enfant-un-bras-tendu-sur-le-cote'];
// Exercices existants qui conviennent aussi à une séance de gainage et de force.
export const AUSSI_GAINAGE = ['glute-bridge-on-heels', 'the-clamshell', 'table-inversee', 'table-reach-crab-reach', 'prone-shoulder-external-rotations',
  'goblet-squat-tenu', 'cossack-squat', 'cossack-leste', 'single-leg-rdl', 'hip-airplane', 'deep-split-squat', 'fente-en-extension', 'sumo-squat',
  'goddess-squat', 'diagonal-lunge', 'video-side-kick'];
