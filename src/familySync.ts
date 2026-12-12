import { decryptFamily, type FamilyData } from './family';
import { useStore } from './game/store';

const KEY_STORAGE = 'chainon-pourri-cle';
export type SyncStatus = { state: 'idle' | 'ok' | 'offline' | 'nokey' | 'badkey' | 'none'; version?: string };

/** En local sur le Mac : famille/famille.json est la source, et chaque modification y est réécrite. */
async function devSync(set: (s: SyncStatus) => void) {
  const res = await fetch('/__famille');
  if (res.ok) {
    const data: FamilyData = await res.json();
    useStore.getState().applyFamily(data);
    set({ state: 'ok', version: data.version });
  } else {
    set({ state: 'none' });
  }
  const save = () => {
    const { roster, settings, questions, familyVersion } = useStore.getState();
    const body: FamilyData = { version: familyVersion ?? 'local', roster, settings, questions };
    return fetch('/__famille', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(() => set({ state: 'ok', version: body.version }))
      .catch(() => {});
  };
  if (!res.ok) save(); // premier lancement : on crée le fichier avec l'état actuel
  let timer: ReturnType<typeof setTimeout> | undefined;
  useStore.subscribe((s, prev) => {
    if (s.roster === prev.roster && s.settings === prev.settings && s.questions === prev.questions) return;
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  });
}

/** En ligne : on récupère la dernière version publiée, déchiffrée avec la clé de l'appareil. */
async function prodSync(set: (s: SyncStatus) => void) {
  const hash = new URLSearchParams(location.hash.slice(1));
  const fromLink = hash.get('cle');
  if (fromLink) {
    localStorage.setItem(KEY_STORAGE, fromLink);
    history.replaceState(null, '', location.pathname + location.search);
  }
  const key = localStorage.getItem(KEY_STORAGE);
  const current = useStore.getState().familyVersion;
  if (!key) return set({ state: 'nokey', version: current ?? undefined });
  let text: string;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}famille.enc`, { cache: 'no-store' });
    if (res.status === 404) return set({ state: 'none' });
    if (!res.ok) throw new Error(String(res.status));
    text = await res.text();
  } catch {
    return set({ state: 'offline', version: current ?? undefined });
  }
  try {
    const data = await decryptFamily(text, key);
    if (data.version !== current) useStore.getState().applyFamily(data);
    set({ state: 'ok', version: data.version });
  } catch {
    set({ state: 'badkey', version: current ?? undefined });
  }
}

let started = false;

export function startFamilySync(set: (s: SyncStatus) => void) {
  if (started) return; // StrictMode lance les effets deux fois en dev
  started = true;
  const run = () => (import.meta.env.DEV ? devSync(set) : prodSync(set)).catch(() => set({ state: 'offline' }));
  run();
  if (!import.meta.env.DEV) {
    // lien ouvert alors que l'appli l'est déjà, ou retour sur l'appli : on revérifie
    window.addEventListener('hashchange', () => prodSync(set));
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && !useStore.getState().game && prodSync(set));
  }
}
