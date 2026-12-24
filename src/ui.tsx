import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Player, Question } from './game/types';
import { useStore } from './game/store';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Plein écran, marges des encoches respectées. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx('mx-auto flex h-full w-full max-w-[1400px] flex-col gap-4 p-5 md:gap-5 md:p-8', className)}
      style={{ paddingTop: 'max(1.25rem, env(safe-area-inset-top))', paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
    >
      {children}
    </div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ok' | 'ko' | 'outline' | 'ghost' | 'soft' };

export function Btn({ variant = 'primary', className, ...p }: BtnProps) {
  const v = {
    primary: 'bg-accent text-bg font-bold',
    ok: 'bg-ok text-ok-ink font-bold',
    ko: 'bg-ko text-white font-bold',
    outline: 'border-2 border-accent text-accent font-bold bg-transparent',
    ghost: 'bg-transparent text-muted',
    soft: 'bg-line text-ink font-semibold',
  }[variant];
  return <button {...p} className={cx('flex items-center justify-center rounded-2xl transition active:scale-[0.98]', v, className)} />;
}

export function IconBtn({ label, children, onClick, disabled }: { label: string; children: ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink active:scale-95 md:size-14"
    >
      {children}
    </button>
  );
}

export const UndoIcon = () => (
  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

export const MenuIcon = () => (
  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

export function SoundToggle() {
  const sound = useStore((s) => s.sound);
  const toggle = useStore((s) => s.toggleSound);
  return (
    <IconBtn label={sound ? 'Couper le son' : 'Remettre le son'} onClick={toggle}>
      <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H2v6h4l5 4V5z" />
        {sound ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="m16 9 6 6M22 9l-6 6" />}
      </svg>
    </IconBtn>
  );
}

export function UndoButton({ label = 'Annuler la dernière action' }: { label?: string }) {
  const undo = useStore((s) => s.undo);
  const can = useStore((s) => s.history.length > 0);
  return (
    <IconBtn label={label} onClick={undo} disabled={!can}>
      <UndoIcon />
    </IconBtn>
  );
}

export function Avatar({ player, size = 'md', tone = 'neutral' }: { player: Player; size?: 'sm' | 'md' | 'lg' | 'xl'; tone?: 'neutral' | 'accent' | 'ko' }) {
  const s = { sm: 'size-9 text-lg', md: 'size-12 text-2xl md:size-14 md:text-3xl', lg: 'size-20 text-5xl', xl: 'size-32 text-7xl md:size-40 md:text-8xl' }[size];
  const t = { neutral: 'bg-line', accent: 'bg-accent', ko: 'bg-ko-soft border-[3px] border-ko' }[tone];
  return (
    <div aria-hidden className={cx('flex shrink-0 items-center justify-center rounded-full', s, t)}>
      {player.emoji}
    </div>
  );
}

/** `to` : prénom affiché en tête de question, pour que l'animateur pense à le dire. */
export function QuestionCard({ q, to, label = 'Réponse (toi seul la vois)', className }: { q?: Question; to?: string; label?: string; className?: string }) {
  return (
    <div className={cx('flex min-h-0 flex-1 flex-col gap-4 rounded-2xl border border-line bg-surface p-5 md:gap-5 md:p-7', className)}>
      {q ? (
        <>
          <span className="eyebrow">
            {q.category} · {'★'.repeat(q.difficulty)}
            {q.forPlayers?.length ? <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-accent normal-case">Perso</span> : null}
          </span>
          <p className="m-0 text-2xl leading-snug font-medium md:text-[2rem] wide:text-[2.1rem]">
            {to && <strong className="text-accent">{to}, </strong>}
            {q.question}
          </p>
          <div className="mt-auto flex flex-col gap-1 rounded-xl border border-accent-line bg-accent-soft px-4 py-3 md:px-5 md:py-4">
            <span className="text-xs text-accent-ink md:text-sm">{label}</span>
            <span className="text-2xl font-bold md:text-3xl">{q.answer}</span>
            {q.accepted && <span className="text-sm text-accent-ink md:text-base">Aussi accepté : {q.accepted}</span>}
          </div>
        </>
      ) : (
        <p className="m-auto text-muted">Plus de question disponible : importe une banque plus grande.</p>
      )}
    </div>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-surface p-4 md:p-5">
      <span className="text-sm text-muted">{label}</span>
      <span className={cx('font-display text-4xl font-bold tabular md:text-5xl', accent && 'text-accent')}>{value}</span>
      {sub && <span className="text-sm text-muted">{sub}</span>}
    </div>
  );
}

/** Phrase que l'animateur lit à voix haute. */
export function ReadAloud({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-accent-line bg-accent-soft px-4 py-3 text-base leading-relaxed md:px-5 md:py-4 md:text-lg">
      <span className="mr-2 text-accent-ink">À lire :</span>« {children} »
    </div>
  );
}
