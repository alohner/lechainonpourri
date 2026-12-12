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

Les questions ajoutées dans l'appli sont stockées sur l'appareil (pas dans le dépôt) : « Exporter en CSV » pour les sauvegarder ou les passer d'un appareil à l'autre.

- `src/game/logic.ts` : règles pures (chaîne, banque, stats, vote, face-à-face), testées dans `logic.test.ts`
- `src/game/store.ts` : store persisté (reprise après fermeture) et pile d'annulation (20 actions)
- `src/data/` : questions exportées de la Sheet et phrases de l'animateur
- Import de questions : CSV ou JSON avec les colonnes de la Sheet (Question, Réponse, Aussi accepté, Catégorie, Difficulté, ID) + « Pour » (prénoms séparés par des virgules) pour les questions perso
