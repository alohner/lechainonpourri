# Le Chaînon Pourri

L'appli de l'animateur pour le jeu de Noël (spec, maquettes et banque de questions dans les artefacts Claude).
PWA React + TypeScript + Zustand + Tailwind, pensée pour la Pixel Tablet en paysage (et utilisable en portrait / téléphone).

```bash
npm install
npm run dev -- --host   # puis ouvrir http://<IP du Mac>:5173 sur la tablette (même Wi-Fi)
npm test                # tests de la logique du jeu
npm run build           # build de prod dans dist/
```

En ligne : **https://alohner.github.io/lechainonpourri/** (chaque push sur `main` redéploie via GitHub Actions).
Sur la tablette : l'ouvrir dans Chrome, puis menu ⋮ → « Installer l'application ».

## Préparer la partie sur le Mac, jouer sur la tablette

1. Double-cliquer sur **« Préparer la partie.command »** dans le Finder (ou `npm run dev`) : l'appli s'ouvre sur le Mac.
   Joueurs, profils, questions perso, réglages : tout est enregistré automatiquement dans `famille/famille.json` (hors dépôt).
2. Bouton **« Publier vers la tablette »** sur l'accueil (ou `npm run publier`) : chiffre le fichier dans `public/famille.enc`
   (AES-GCM), commit et push. La clé est dans `famille/cle.txt` (hors dépôt, à ne pas perdre).
3. La première fois, scanner le QR code affiché sous le bouton avec la tablette. Ensuite elle récupère seule la dernière version à chaque ouverture.
   Le jour J : « Lancer la partie » directement depuis l'accueil.

- `src/game/logic.ts` : règles pures (chaîne, banque, stats, vote, face-à-face), testées dans `logic.test.ts`
- `src/game/store.ts` : store persisté (reprise après fermeture) et pile d'annulation (20 actions)
- `src/data/` : questions exportées de la Sheet et phrases de l'animateur
- Import de questions : CSV ou JSON avec les colonnes de la Sheet (Question, Réponse, Aussi accepté, Catégorie, Difficulté, ID) + « Pour » (prénoms séparés par des virgules) pour les questions perso
