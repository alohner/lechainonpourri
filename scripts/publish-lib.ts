// Publication des données famille : chiffre famille/famille.json vers public/famille.enc, commit, push.
// Utilisé par « npm run publier » et par le bouton de l'appli en local (serveur de dev).
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { encryptFamily, newKey, type FamilyData } from '../src/family.ts';

export const SITE = 'https://alohner.github.io/lechainonpourri/';
export const FILE = 'famille/famille.json';
const KEY_FILE = 'famille/cle.txt';
const STATE_FILE = 'famille/publie.json';

export type PublishResult = { ok: boolean; message: string; link?: string; version?: string };
export type PublishState = { publishedAt: string | null; dirty: boolean; link: string | null };

const run = promisify(execFile);

/** Empreinte du contenu, sans la date de version : sert à savoir s'il reste des changements à publier. */
const fingerprint = (data: FamilyData) => createHash('sha256').update(JSON.stringify({ ...data, version: '' })).digest('hex');

const readKey = () => (existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8').trim() : null);

export function publishState(): PublishState {
  const key = readKey();
  const link = key ? `${SITE}#cle=${key}` : null;
  if (!existsSync(FILE)) return { publishedAt: null, dirty: false, link };
  const last = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : null;
  const data: FamilyData = JSON.parse(readFileSync(FILE, 'utf8'));
  return { publishedAt: last?.at ?? null, dirty: last?.fingerprint !== fingerprint(data), link };
}

export async function publish(): Promise<PublishResult> {
  if (!existsSync(FILE)) return { ok: false, message: 'Rien à publier : prépare d’abord les joueurs et les questions dans l’appli.' };
  let key = readKey();
  if (!key) {
    key = newKey();
    writeFileSync(KEY_FILE, key + '\n');
  }
  const link = `${SITE}#cle=${key}`;
  const data: FamilyData = JSON.parse(readFileSync(FILE, 'utf8'));
  data.version = new Date().toISOString();
  writeFileSync(FILE, JSON.stringify(data, null, 2));
  writeFileSync('public/famille.enc', await encryptFamily(data, key));

  const perso = data.questions.filter((q) => q.forPlayers?.length).length;
  const summary = `${data.roster.length} joueurs, ${data.questions.length} questions dont ${perso} perso`;
  if (process.env.PUBLISH_DRY_RUN) {
    // essai : tout sauf l'envoi sur GitHub
  } else try {
    await run('git', ['add', 'public/famille.enc']);
    const { stdout } = await run('git', ['status', '--porcelain', 'public/famille.enc']);
    if (stdout.trim()) {
      await run('git', ['commit', '-q', '-m', `Données famille du ${data.version.slice(0, 16).replace('T', ' ')}`]);
    }
    await run('git', ['push', '-q']);
  } catch (e) {
    return { ok: false, link, message: `Chiffré (${summary}), mais l’envoi sur GitHub a échoué : ${(e as { stderr?: string }).stderr || (e as Error).message}` };
  }
  writeFileSync(STATE_FILE, JSON.stringify({ at: data.version, fingerprint: fingerprint(data) }));
  return { ok: true, link, version: data.version, message: `Publié : ${summary}. La tablette l’aura d’ici 1 à 2 minutes, à la prochaine ouverture de l’appli.` };
}
