// npm run publier : même chose que le bouton « Publier vers la tablette » de l'appli en local.
import { publish } from './publish-lib.ts';

const r = await publish();
console.log(r.message);
if (r.link) console.log(`\nLien à ouvrir une fois sur la tablette (il contient la clé, ne le partage pas) :\n${r.link}\n`);
process.exit(r.ok ? 0 : 1);
