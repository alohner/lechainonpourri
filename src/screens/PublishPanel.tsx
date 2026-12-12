// Visible uniquement dans l'appli locale du Mac : publie les données famille vers la tablette.
import { useEffect, useState } from 'react';
import { useStore } from '../game/store';
import { Btn } from '../ui';

type State = { publishedAt: string | null; dirty: boolean; link: string | null };
type Result = { ok: boolean; message: string; link?: string; version?: string };

const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function PublishPanel() {
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [showLink, setShowLink] = useState(false);
  // re-vérifie après chaque modification (l'enregistrement dans le fichier a lieu ~0,4 s après)
  const roster = useStore((s) => s.roster);
  const questions = useStore((s) => s.questions);
  const settings = useStore((s) => s.settings);

  const refresh = () => fetch('/__publier').then((r) => r.json()).then(setState).catch(() => {});
  useEffect(() => {
    const t = setTimeout(refresh, 900);
    return () => clearTimeout(t);
  }, [roster, questions, settings]);

  const link = result?.link ?? state?.link ?? null;
  useEffect(() => {
    if (!link || !showLink) return;
    import('qrcode').then((QR) => QR.toDataURL(link, { margin: 1, width: 360, color: { dark: '#0F1420', light: '#F3F1EC' } })).then(setQr);
  }, [link, showLink]);

  const onPublish = async () => {
    setBusy(true);
    setResult(null);
    try {
      const r: Result = await fetch('/__publier', { method: 'POST' }).then((x) => x.json());
      setResult(r);
      if (r.version) useStore.setState({ familyVersion: r.version });
      if (r.ok && !state?.publishedAt) setShowLink(true); // première publication : on montre tout de suite le QR code
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const status = !state
    ? null
    : !state.publishedAt
      ? 'Jamais publié sur la tablette.'
      : state.dirty
        ? `Des changements ne sont pas encore sur la tablette (dernière publication le ${when(state.publishedAt)}).`
        : `La tablette est à jour (publié le ${when(state.publishedAt)}).`;

  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl border border-line bg-surface p-4 text-left md:p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">Préparation sur le Mac</span>
        {state?.dirty && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-bg">À publier</span>}
      </div>
      {status && <p className="m-0 text-sm text-muted md:text-base">{status}</p>}
      <Btn className="h-14 text-lg" disabled={busy} onClick={onPublish}>
        {busy ? 'Publication…' : 'Publier vers la tablette'}
      </Btn>
      {result && <p className={`m-0 text-sm md:text-base ${result.ok ? 'text-ok' : 'text-ko'}`}>{result.message}</p>}
      {link && (
        <button className="self-start text-sm text-muted underline" onClick={() => setShowLink(!showLink)}>
          {showLink ? 'Masquer le lien de la tablette' : 'Afficher le lien de la tablette (QR code)'}
        </button>
      )}
      {showLink && link && (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-bg p-4 text-center">
          {qr && <img src={qr} alt="QR code du lien pour la tablette" className="size-56 rounded-lg" />}
          <p className="m-0 text-sm text-muted">
            À faire une seule fois : scanne ce code avec l’appareil photo de la tablette, ou envoie-toi le lien. Il contient la clé : ne le partage pas.
          </p>
          <div className="flex w-full gap-2">
            <input readOnly value={link} onFocus={(e) => e.target.select()} className="h-11 min-w-0 flex-1 rounded-xl bg-line px-3 text-sm text-ink" />
            <Btn variant="soft" className="h-11 px-4" onClick={() => navigator.clipboard.writeText(link)}>
              Copier
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
