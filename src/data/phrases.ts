// Phrases de la spec « Le Chaînon Pourri — Spec de l'appli ».

export const ELIMINATION_PHRASES = [
  'Même le sapin a plus de répartie que vous.',
  'Le Père Noël a vérifié sa liste deux fois : vous n’y êtes plus.',
  'Votre chaîne a rouillé avant même d’avoir servi.',
  'On vous a confié la cagnotte, vous l’avez traitée comme du papier cadeau : déchirée en deux secondes.',
  'Vous étiez la guirlande qui fait sauter les plombs.',
  'Les rennes, eux, savent tirer dans le même sens.',
  'Vous avez la culture générale d’une boule à neige : beaucoup d’agitation, rien dedans.',
  'Ce soir, la seule chose que vous avez banquée, c’est la honte.',
  'Même la dinde a mieux résisté à la pression.',
  'Le chaînon pourri, c’est vous. La porte, c’est par là.',
  'Vous avez transformé un trésor en monnaie de singe.',
  'Votre cerveau est en veille depuis le foie gras.',
  'Vos coéquipiers ont parlé, et pour une fois ils sont tous d’accord.',
  'Rassurez-vous, la bûche, elle, ne vous jugera pas.',
  'Il y a des cadeaux qu’on rapporte le 26. Vous en faites partie.',
  'Vous brillez autant qu’une guirlande débranchée.',
  'Vous avez dit « Banque » moins souvent que « euh ».',
  'Le Père Noël passe par la cheminée ; vous, vous sortez par la porte.',
  'Votre chaîne avait la solidité d’un collier de nouilles.',
  'Allez vous consoler au buffet : c’est le seul endroit où vous êtes performant.',
  'Un chaînon de moins, une part de bûche de plus pour les autres.',
  'On ne vous en veut pas, on vous élimine. Nuance.',
  'Vous avez été aussi utile qu’un sapin en plastique au mois de juillet.',
  'Le jury a délibéré plus vite que vous n’avez répondu.',
  'Même votre cadeau aura plus de succès que vous ce soir.',
  'Vous quittez le jeu, mais vous restez pour la vaisselle.',
  'Votre score ferait pleurer un lutin.',
  'Vous étiez l’étoile du sapin… celle qui penche et que personne n’ose redresser.',
  'Des papillotes, vous n’avez gardé que les blagues, et encore, les moins drôles.',
  'On attendait un chaînon, on a eu une guirlande de nœuds.',
];

export const FAREWELL = 'Vous êtes le chaînon pourri. Au revoir.';

export const lines = {
  opening: 'Bienvenue au Chaînon Pourri. Une seule cagnotte, un seul gagnant. Les autres repartiront avec rien. Ou presque : un reste de bûche.',
  roundEnd: (x: number, max: number, unit: string) =>
    `Dans cette manche, vous avez banqué ${x} ${unit} sur ${max} possibles. Le Père Noël est déçu.`,
  beforeVote: 'Il est temps de désigner le chaînon pourri.',
  afterVote: (name: string) =>
    `Statistiquement, le chaînon pourri de cette manche était ${name}. Mais vous en avez décidé autrement.`,
  afterVoteSame: (name: string) =>
    `Statistiquement, le chaînon pourri de cette manche était ${name}. Et vous êtes d’accord.`,
  voterQuestions: [
    '[Prénom], pourquoi [Prénom] ?',
    'Vous votez contre votre propre mère. Vous dormez où ce soir ?',
    'Vous avez été épargné. Vous l’expliquez comment, à part la pitié ?',
    'Vous êtes le plus fort de la manche. Vous ne trouvez pas ça inquiétant pour les autres ?',
  ],
  headToHead: 'Il n’en reste que deux. L’un repartira avec la cagnotte, l’autre avec le souvenir de sa défaite.',
  victory: (x: number, unit: string) =>
    `Vous êtes le chaînon d’acier. Vous repartez avec ${x} ${unit}. Les autres… joyeux Noël quand même.`,
};

export const EMOJIS = ['🎅', '🤶', '🦌', '⛄', '🎄', '🎁', '🍪', '🧦', '🔔', '⭐', '🕯️', '🍫', '🦊', '🐻', '🐧', '🦉', '🍷', '🧀', '🎺', '🧣'];
