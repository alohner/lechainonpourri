// Données « famille » préparées sur le Mac (joueurs, profils, réglages, questions).
// En local : lues et écrites dans famille/famille.json (via le serveur de dev).
// En ligne : publiées chiffrées (AES-GCM) dans public/famille.enc, la clé n'est jamais dans le dépôt.
import type { Player, Question, Settings } from './game/types';

export type FamilyData = {
  version: string; // date de publication (ISO)
  roster: Player[];
  settings: Settings;
  questions: Question[];
};

const b64 = {
  enc: (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
};

const importKey = (key: string) => crypto.subtle.importKey('raw', b64.dec(key), 'AES-GCM', false, ['encrypt', 'decrypt']);

export const newKey = () => b64.enc(crypto.getRandomValues(new Uint8Array(32)));

export async function encryptFamily(data: FamilyData, key: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importKey(key), plain));
  // le contenu chiffré peut être gros : encodage par morceaux pour ne pas dépasser la pile
  let bin = '';
  for (let i = 0; i < cipher.length; i += 0x8000) bin += String.fromCharCode(...cipher.subarray(i, i + 0x8000));
  return JSON.stringify({ v: 1, iv: b64.enc(iv), data: btoa(bin) });
}

export async function decryptFamily(text: string, key: string): Promise<FamilyData> {
  const { iv, data } = JSON.parse(text);
  const cipher = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.dec(iv) }, await importKey(key), cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}
