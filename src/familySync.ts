import { decryptFamily, type FamilyData } from './family';
import { useStore } from './game/store';

const KEY_STORAGE = 'chainon-pourri-cle';
export type SyncStatus = { state: 'idle' | 'ok' | 'offline' | 'nokey' | 'badkey' | 'none' | 'saveError'; version?: string };

const UNSAVED = 'chainon-pourri-non-enregistre';

/**
 * En local sur le Mac : famille/famille.json est la source, et chaque modification y est réécrite.
 * Si une écriture échoue (serveur arrêté), on le signale, et au prochain lancement
 * c'est la version du navigateur, plus récente, qui est réécrite dans le fichier.
 */
async function devSync(set: (s: SyncStatus) => void) {
  const body = (): FamilyData => {
    const { roster, settings, questions, familyVersion } = useStore.getState();
    return { version: familyVersion ?? 'local', roster, settings, questions };
  };
  const save = () =>
    fetch('/__famille', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body()) })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        localStorage.removeItem(UNSAVED);
        set({ state: 'ok', version: 'local' });
      })
      .catch(() => {
        localStorage.setItem(UNSAVED, '1');
        set({ state: 'saveError' });
      });

  const res = await fetch('/__famille');
  if (localStorage.getItem(UNSAVED)) {
    await save(); // des modifications n'avaient pas pu être écrites : elles priment sur le fichier
  } else if (res.ok) {
    const data: FamilyData = await res.json();
    useStore.getState().applyFamily(data);
    set({ state: 'ok', version: data.version });
  } else {
    await save(); // premier lancement : on crée le fichier avec l'état actuel
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending = false;
  useStore.subscribe((s, prev) => {
    if (s.roster === prev.roster && s.settings === prev.settings && s.questions === prev.questions) return;
    pending = true;
    localStorage.setItem(UNSAVED, '1'); // effacé dès que l'écriture a réussi
    clearTimeout(timer);
    timer = setTimeout(() => {
      pending = false;
      save();
    }, 400);
  });
  // onglet fermé juste après une modification : on envoie quand même
  window.addEventListener('pagehide', () => {
    if (!pending) return;
    navigator.sendBeacon('/__famille', new Blob([JSON.stringify(body())], { type: 'application/json' }));
  });
  // le serveur revient (Terminal relancé) : on réessaie à chaque retour sur l'onglet
  window.addEventListener('focus', () => localStorage.getItem(UNSAVED) && save());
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
let last: SyncStatus = { state: 'idle' };
const listeners = new Set<(s: SyncStatus) => void>();
const set = (s: SyncStatus) => {
  last = s;
  listeners.forEach((fn) => fn(s));
};

/** S'abonne au statut de synchro ; renvoie de quoi se désabonner. */
export function onSyncStatus(fn: (s: SyncStatus) => void) {
  listeners.add(fn);
  fn(last);
  return () => {
    listeners.delete(fn);
  };
}

export function startFamilySync() {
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
