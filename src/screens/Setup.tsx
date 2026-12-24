import { useState } from 'react';
import { computePlan, DEFAULT_SETTINGS, isFor, MAX_PLAYERS, MIN_PLAYERS } from '../game/logic';
import { useStore } from '../game/store';
import type { Difficulty } from '../game/types';
import { formatTime } from '../hooks';
import { Btn, cx, Screen } from '../ui';

function Stepper({ label, value, onChange, step, min, max, format }: { label: string; value: number; onChange: (v: number) => void; step: number; min: number; max: number; format: (v: number) => string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-base md:text-lg">
      <span>{label}</span>
      <div className="flex items-center gap-2">
        <button aria-label={`${label} : moins`} className="size-11 rounded-xl bg-line text-xl" onClick={() => onChange(Math.max(min, value - step))}>
          −
        </button>
        <strong className="w-16 text-center tabular">{format(value)}</strong>
        <button aria-label={`${label} : plus`} className="size-11 rounded-xl bg-line text-xl" onClick={() => onChange(Math.min(max, value + step))}>
          +
        </button>
      </div>
    </div>
  );
}

export function Setup() {
  const { roster, settings, questions, addPlayer, removePlayer, movePlayer, cycleEmoji, setSettings, go, updatePlayer, openQuestions } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [chainText, setChainText] = useState(settings.chain.join(', '));
  const plan = roster.length >= MIN_PLAYERS ? computePlan(roster.length, settings) : [];
  const elimRounds = plan.length - 1;
  const totalSec = plan.reduce((s, p) => s + p.durationSec, 0);
  const categories = [...new Set(questions.map((q) => q.category))];
  const pool = questions.filter((q) => settings.difficulties.includes(q.difficulty) && !settings.excludedCategories.includes(q.category)).length;

  const submit = () => {
    addPlayer(name);
    setName('');
  };

  const applyChain = (text: string) => {
    setChainText(text);
    const nums = text.split(/[,;\s]+/).filter(Boolean).map(Number).filter((n) => n >= 0);
    if (nums.length >= 3 && nums.every((n, i) => i === 0 || n > nums[i - 1])) setSettings({ chain: nums });
  };

  const toggleDiff = (d: Difficulty) => {
    const ds = settings.difficulties.includes(d) ? settings.difficulties.filter((x) => x !== d) : [...settings.difficulties, d];
    if (ds.length) setSettings({ difficulties: ds });
  };
  const toggleCat = (c: string) => {
    const ex = settings.excludedCategories;
    setSettings({ excludedCategories: ex.includes(c) ? ex.filter((x) => x !== c) : [...ex, c] });
  };

  return (
    <Screen>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="eyebrow text-accent!">Nouvelle partie</span>
          <h1 className="m-0 font-display text-3xl font-bold md:text-4xl">Les candidats</h1>
          <span className="text-sm text-muted md:text-base">
            {roster.length} joueurs
            {plan.length > 0 && ` · ${elimRounds} manche${elimRounds > 1 ? 's' : ''} éliminatoire${elimRounds > 1 ? 's' : ''}, la manche à deux puis le face-à-face · ~${Math.round(totalSec / 60 + elimRounds * 2.5 + 4)} min`}
          </span>
        </div>
        <Btn variant="ghost" className="h-12 px-3" onClick={() => go('home')}>
          Retour
        </Btn>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto wide:grid wide:grid-cols-[1fr_440px] wide:gap-6 wide:overflow-hidden">
        {/* Joueurs */}
        <div className="flex shrink-0 flex-col gap-2 wide:min-h-0 wide:shrink wide:overflow-y-auto wide:pr-1">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <input
              aria-label="Prénom du joueur"
              placeholder={roster.length >= MAX_PLAYERS ? `${MAX_PLAYERS} joueurs maximum` : 'Prénom du joueur'}
              disabled={roster.length >= MAX_PLAYERS}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-14 min-w-0 flex-1 rounded-2xl border border-dashed border-line-strong bg-transparent px-4 text-lg text-ink outline-none focus:border-accent"
            />
            <Btn variant="soft" className="h-14 px-6 text-lg" disabled={!name.trim() || roster.length >= MAX_PLAYERS}>
              Ajouter
            </Btn>
          </form>
          <div className="grid gap-2 md:grid-cols-2">
            {roster.map((p, i) => {
              const open = openId === p.id;
              const perso = questions.filter((q) => isFor(q, p.name)).length;
              const diffs = p.difficulties ?? [];
              const ex = p.excludedCategories ?? [];
              const summary = [diffs.length ? diffs.map((d) => '★'.repeat(d)).join(' ') : null, ex.length ? `${ex.length} catég. exclue${ex.length > 1 ? 's' : ''}` : null, perso ? `${perso} perso` : null].filter(Boolean).join(' · ');
              return (
                <div key={p.id} className={cx('flex flex-col rounded-2xl border bg-surface', open ? 'border-accent md:col-span-2' : 'border-line')}>
                  <div className="flex items-center gap-2 py-1.5 pr-1 pl-2">
                    <button aria-label={`Changer l’avatar de ${p.name}`} onClick={() => cycleEmoji(p.id)} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-line text-2xl">
                      {p.emoji}
                    </button>
                    <button onClick={() => setOpenId(open ? null : p.id)} className="flex min-w-0 flex-1 flex-col items-start text-left" aria-expanded={open}>
                      <span className="max-w-full truncate text-lg font-medium">{p.name}</span>
                      <span className="max-w-full truncate text-xs text-muted">{summary || 'Profil : touche pour personnaliser'}</span>
                    </button>
                    <button aria-label={`Monter ${p.name}`} disabled={i === 0} onClick={() => movePlayer(p.id, -1)} className="size-10 shrink-0 text-muted">
                      ▲
                    </button>
                    <button aria-label={`Descendre ${p.name}`} disabled={i === roster.length - 1} onClick={() => movePlayer(p.id, 1)} className="size-10 shrink-0 text-muted">
                      ▼
                    </button>
                    <button aria-label={`Retirer ${p.name}`} onClick={() => removePlayer(p.id)} className="size-10 shrink-0 text-xl text-muted">
                      ✕
                    </button>
                  </div>
                  {open && (
                    <div className="flex flex-col gap-3 border-t border-line p-3 md:p-4">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-sm text-muted">Difficulté de ses questions générales</span>
                        <div className="flex gap-2">
                          <button onClick={() => updatePlayer(p.id, { difficulties: undefined })} className={cx('h-11 flex-[1.4] rounded-xl border text-sm', !diffs.length ? 'border-accent bg-accent-soft text-accent' : 'border-line text-dim')}>
                            Comme tout le monde
                          </button>
                          {([1, 2, 3] as Difficulty[]).map((d) => (
                            <button
                              key={d}
                              onClick={() => {
                                const next = diffs.includes(d) ? diffs.filter((x) => x !== d) : [...diffs, d].sort();
                                updatePlayer(p.id, { difficulties: next.length ? next : undefined });
                              }}
                              className={cx('h-11 flex-1 rounded-xl border', diffs.includes(d) ? 'border-accent bg-accent-soft text-accent' : 'border-line text-dim')}
                            >
                              {'★'.repeat(d)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-sm text-muted">Catégories à lui éviter</span>
                        <div className="flex flex-wrap gap-1.5">
                          {categories.map((c) => (
                            <button
                              key={c}
                              onClick={() => updatePlayer(p.id, { excludedCategories: ex.includes(c) ? ex.filter((x) => x !== c) : [...ex, c] })}
                              className={cx('rounded-full border px-3 py-1.5 text-sm', ex.includes(c) ? 'border-line text-dim line-through' : 'border-accent-line bg-accent-soft text-ink')}
                            >
                              {c}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3 rounded-xl bg-bg px-3 py-2">
                        <span className="text-sm text-muted">
                          <strong className="text-ink">{perso}</strong> question{perso > 1 ? 's' : ''} écrite{perso > 1 ? 's' : ''} pour {p.name}, posée{perso > 1 ? 's' : ''} en priorité
                        </span>
                        <Btn variant="soft" className="h-11 shrink-0 px-4" onClick={() => openQuestions(p.name)}>
                          Écrire ses questions
                        </Btn>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {roster.length < MIN_PLAYERS && <p className="m-0 text-muted">Ajoute au moins {MIN_PLAYERS} joueurs. L’ordre de la liste est l’ordre de passage de la 1re manche.</p>}
        </div>

        {/* Réglages */}
        <div className="flex shrink-0 flex-col gap-4 wide:min-h-0 wide:shrink wide:overflow-y-auto">
          <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 md:p-5">
            <span className="eyebrow">Chrono</span>
            <Stepper label="1re manche" value={settings.firstDurationSec} onChange={(v) => setSettings({ firstDurationSec: v })} step={15} min={30} max={300} format={(v) => formatTime(v * 1000)} />
            <Stepper label="Puis à chaque manche" value={settings.stepSec} onChange={(v) => setSettings({ stepSec: v })} step={5} min={0} max={60} format={(v) => `−${v} s`} />
            <Stepper label="Manche à deux" value={settings.duelDurationSec} onChange={(v) => setSettings({ duelDurationSec: v })} step={15} min={30} max={300} format={(v) => formatTime(v * 1000)} />
            {plan.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 text-sm text-muted">
                {plan.map((p, i) => (
                  <span key={i} className={cx('rounded-lg px-2 py-1', p.multiplier === 3 ? 'bg-accent-soft text-accent-ink' : 'bg-line')}>
                    M{i + 1} {formatTime(p.durationSec * 1000)} {p.multiplier === 3 ? '×3' : `−${p.eliminate}`}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 md:p-5">
            <span className="eyebrow">Chaîne</span>
            <label className="flex items-center justify-between gap-3">
              <span>Unité</span>
              <input value={settings.unit} onChange={(e) => setSettings({ unit: e.target.value })} className="h-11 w-40 rounded-xl bg-line px-3 text-right font-bold text-ink outline-none" />
            </label>
            <label className="flex flex-col gap-1">
              <span>Paliers</span>
              <input value={chainText} onChange={(e) => applyChain(e.target.value)} className="h-11 rounded-xl bg-line px-3 font-bold text-ink outline-none tabular" />
            </label>
            <button className="self-start text-sm text-muted underline" onClick={() => { setSettings({ chain: DEFAULT_SETTINGS.chain }); setChainText(DEFAULT_SETTINGS.chain.join(', ')); }}>
              Paliers par défaut
            </button>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 md:p-5">
            <span className="eyebrow">Questions · {pool} disponibles</span>
            <div className="flex gap-2">
              {([1, 2, 3] as Difficulty[]).map((d) => (
                <button key={d} onClick={() => toggleDiff(d)} className={cx('h-11 flex-1 rounded-xl border text-base', settings.difficulties.includes(d) ? 'border-accent bg-accent-soft text-accent' : 'border-line text-dim')}>
                  {'★'.repeat(d)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button key={c} onClick={() => toggleCat(c)} className={cx('rounded-full border px-3 py-2 text-sm', settings.excludedCategories.includes(c) ? 'border-line text-dim line-through' : 'border-accent-line bg-accent-soft text-ink')}>
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Btn className="h-16 shrink-0 text-xl md:h-20 md:text-2xl" disabled={roster.length < MIN_PLAYERS} onClick={() => go('seating')}>
        Lancer la partie
      </Btn>
    </Screen>
  );
}

