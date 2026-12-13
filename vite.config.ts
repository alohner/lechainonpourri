import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { publish, publishState } from './scripts/publish-lib.ts';

const FAMILY_FILE = 'famille/famille.json';

/** En dev uniquement : l'appli lit et écrit famille/famille.json (joueurs, réglages, questions). */
const familyFile = (): Plugin => ({
  name: 'famille-json',
  configureServer(server) {
    const json = (res: import('node:http').ServerResponse, data: unknown) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
    };
    server.middlewares.use('/__publier', (req, res) => {
      if (req.method === 'POST') {
        publish().then((r) => json(res, r), (e) => json(res, { ok: false, message: String(e) }));
      } else json(res, publishState());
    });
    server.middlewares.use('/__famille', (req, res) => {
      if (req.method === 'GET') {
        if (!existsSync(FAMILY_FILE)) {
          res.statusCode = 404;
          return res.end();
        }
        res.setHeader('Content-Type', 'application/json');
        return res.end(readFileSync(FAMILY_FILE));
      }
      if (req.method === 'PUT' || req.method === 'POST') {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          mkdirSync('famille', { recursive: true });
          writeFileSync(FAMILY_FILE, JSON.stringify(JSON.parse(body), null, 2));
          res.end('ok');
        });
        return;
      }
      res.statusCode = 405;
      res.end();
    });
  },
});

export default defineConfig({
  base: './',
  plugins: [
    react(),
    familyFile(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Le Chaînon Pourri',
        short_name: 'Chaînon',
        description: "L'appli de l'animateur du Chaînon Pourri",
        lang: 'fr',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0F1420',
        theme_color: '#0F1420',
        start_url: './',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
  test: { environment: 'node' },
});
