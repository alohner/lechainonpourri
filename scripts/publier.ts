// npm run publier : chiffre famille/famille.json vers public/famille.enc, commit, push.
// La clé reste dans famille/cle.txt (hors dépôt) ; le lien pour la tablette la contient.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { encryptFamily, newKey, type FamilyData } from '../src/family.ts';

const SITE = 'https://alohner.github.io/lechainonpourri/';
const FILE = 'famille/famille.json';
const KEY_FILE = 'famille/cle.txt';

if (!existsSync(FILE)) {
  console.error(`Pas de ${FILE} : lance « npm run dev », ouvre l'appli et prépare les joueurs et les questions.`);
  process.exit(1);
}
if (!existsSync(KEY_FILE)) writeFileSync(KEY_FILE, newKey() + '\n');
const key = readFileSync(KEY_FILE, 'utf8').trim();

const data: FamilyData = JSON.parse(readFileSync(FILE, 'utf8'));
data.version = new Date().toISOString();
writeFileSync(FILE, JSON.stringify(data, null, 2));
writeFileSync('public/famille.enc', await encryptFamily(data, key));

const perso = data.questions.filter((q) => q.forPlayers?.length).length;
console.log(`Chiffré : ${data.roster.length} joueurs, ${data.questions.length} questions dont ${perso} perso.`);

const run = (cmd: string) => execSync(cmd, { stdio: 'inherit' });
run('git add public/famille.enc');
try {
  run(`git commit -q -m "Données famille du ${data.version.slice(0, 16).replace('T', ' ')}"`);
  run('git push -q');
  console.log('Poussé : la tablette aura la nouvelle version dans 1 à 2 minutes, à la prochaine ouverture de l’appli.');
} catch {
  console.log('Rien de nouveau à publier.');
}
console.log(`\nLien à ouvrir une fois sur la tablette (il contient la clé, ne le partage pas) :\n${SITE}#cle=${key}\n`);
