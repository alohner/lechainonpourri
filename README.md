# Le Chaînon Pourri

L'appli de l'animateur pour le jeu de Noël (spec, maquettes et banque de questions dans les artefacts Claude).
PWA React + TypeScript + Zustand + Tailwind, pensée pour la Pixel Tablet en paysage (et utilisable en portrait / téléphone).

```bash
npm install
npm run dev -- --host   # puis ouvrir http://<IP du Mac>:5173 sur la tablette (même Wi-Fi)
npm test                # tests de la logique du jeu
npm run build           # build de prod dans dist/
```

Pour l'installer en appli plein écran hors ligne, il faut une URL HTTPS : déployer `dist/` sur Netlify, Vercel ou GitHub Pages,
l'ouvrir dans Chrome sur la tablette, puis menu ⋮ → « Installer l'application ».

- `src/game/logic.ts` : règles pures (chaîne, banque, stats, vote, face-à-face), testées dans `logic.test.ts`
- `src/game/store.ts` : store persisté (reprise après fermeture) et pile d'annulation (20 actions)
- `src/data/` : questions exportées de la Sheet et phrases de l'animateur
- Import de questions : CSV ou JSON avec les colonnes de la Sheet (Question, Réponse, Aussi accepté, Catégorie, Difficulté, ID)
