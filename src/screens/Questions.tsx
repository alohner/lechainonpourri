import { useMemo, useRef, useState } from 'react';
import { DEFAULT_QUESTIONS } from '../data/questions';
import { isFor } from '../game/logic';
import { useStore } from '../game/store';
import type { Difficulty, Question } from '../game/types';
import { parseQuestions, questionsToCsv } from '../importQuestions';
import { Btn, cx, Screen } from '../ui';

type Filter = { kind: 'all' } | { kind: 'general' } | { kind: 'player'; name: string };

const blank = (forName?: string): Question => ({
  id: '',
  category: forName ? 'Famille' : '',
  difficulty: 2,
  question: '',
  answer: '',
  ...(forName ? { forPlayers: [forName] } : {}),
});

const input = 'w-full rounded-xl border border-line bg-bg px-4 text-lg text-ink outline-none focus:border-accent';

function Editor({ initial, onClose }: { initial: Question; onClose: () => void }) {
  const { questions, roster, upsertQuestion, deleteQuestion } = useStore();
  const [q, setQ] = useState<Question>(initial);
  const [extraName, setExtraName] = useState('');
  const categories = useMemo(() => [...new Set(questions.map((x) => x.category))].sort((a, b) => a.localeCompare(b, 'fr')), [questions]);
  const names = [...new Set([...roster.map((p) => p.name), ...(q.forPlayers ?? [])])];
  const isNew = !initial.id;
  const valid = q.question.trim() && q.answer.trim();

  const toggleName = (n: string) => {
    const cur = q.forPlayers ?? [];
    const next = cur.some((x) => x.toLowerCase() === n.toLowerCase()) ? cur.filter((x) => x.toLowerCase() !== n.toLowerCase()) : [...cur, n];
    setQ({ ...q, forPlayers: next.length ? next : undefined });
  };

  const save = () => {
    const clean: Question = {
      id: q.id || `perso-${Date.now().toString(36)}`,
      question: q.question.trim(),
      answer: q.answer.trim(),
      category: q.category.trim() || 'Divers',
      difficulty: q.difficulty,
      ...(q.accepted?.trim() ? { accepted: q.accepted.trim() } : {}),
      ...(q.forPlayers?.length ? { forPlayers: q.forPlayers } : {}),
    };
    upsertQuestion(clean);
    onClose();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto rounded-2xl bg-surface p-4 md:p-5">
      <div className="flex items-center justify-between">
        <span className="eyebrow">{isNew ? 'Nouvelle question' : 'Modifier la question'}</span>
        <Btn variant="ghost" className="h-10 px-2" onClick={onClose}>
          Fermer
        </Btn>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-muted">Question</span>
        <textarea autoFocus rows={3} value={q.question} onChange={(e) => setQ({ ...q, question: e.target.value })} className={cx(input, 'py-3 leading-snug')} placeholder="Ex. : Dans quelle ville Mamie Jo a-t-elle rencontré Papy Gé ?" />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-muted">Réponse</span>
          <input value={q.answer} onChange={(e) => setQ({ ...q, answer: e.target.value })} className={cx(input, 'h-12')} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-muted">Aussi accepté (facultatif)</span>
          <input value={q.accepted ?? ''} onChange={(e) => setQ({ ...q, accepted: e.target.value })} className={cx(input, 'h-12')} />
        </label>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-muted">Catégorie</span>
        <input list="cats" value={q.category} onChange={(e) => setQ({ ...q, category: e.target.value })} className={cx(input, 'h-12')} placeholder="Famille, Noël…" />
        <datalist id="cats">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-muted">Difficulté</span>
        <div className="flex gap-2">
          {([1, 2, 3] as Difficulty[]).map((d) => (
            <button key={d} onClick={() => setQ({ ...q, difficulty: d })} className={cx('h-12 flex-1 rounded-xl border text-lg', q.difficulty === d ? 'border-accent bg-accent-soft text-accent' : 'border-line text-dim')}>
              {'★'.repeat(d)}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-muted">Pour qui ?</span>
        <span className="text-sm text-dim">Sans prénom, la question peut tomber sur n’importe qui. Avec un ou des prénoms, elle n’est posée qu’à eux, et en priorité.</span>
        <div className="flex flex-wrap gap-2">
          {names.map((n) => {
            const on = (q.forPlayers ?? []).some((x) => x.toLowerCase() === n.toLowerCase());
            return (
              <button key={n} onClick={() => toggleName(n)} className={cx('h-11 rounded-full border px-4 text-base', on ? 'border-accent bg-accent text-bg font-semibold' : 'border-line text-ink')}>
                {n}
              </button>
            );
          })}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (extraName.trim()) toggleName(extraName.trim());
              setExtraName('');
            }}
          >
            <input value={extraName} onChange={(e) => setExtraName(e.target.value)} placeholder="Autre prénom" className="h-11 w-36 rounded-full border border-dashed border-line-strong bg-transparent px-4 text-base text-ink outline-none" />
          </form>
        </div>
      </div>
      <div className="mt-auto flex gap-3 pt-2">
        {!isNew && (
          <Btn
            variant="ghost"
            className="h-14 px-4 text-ko"
            onClick={() => {
              if (confirm('Supprimer cette question ?')) {
                deleteQuestion(q.id);
                onClose();
              }
            }}
          >
            Supprimer
          </Btn>
        )}
        <Btn className="h-14 flex-1 text-xl" disabled={!valid} onClick={save}>
          Enregistrer
        </Btn>
      </div>
    </div>
  );
}

export function Questions() {
  const { questions, roster, questionsFor, questionsBack, go, setQuestions } = useStore();
  const [filter, setFilter] = useState<Filter>(questionsFor ? { kind: 'player', name: questionsFor } : { kind: 'all' });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState<Question | null>(questionsFor ? blank(questionsFor) : null);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const categories = [...new Set(questions.map((q) => q.category))].sort((a, b) => a.localeCompare(b, 'fr'));
  const names = [...new Set([...roster.map((p) => p.name), ...questions.flatMap((q) => q.forPlayers ?? [])])];
  const needle = search.trim().toLocaleLowerCase('fr');
  const shown = questions.filter(
    (q) =>
      (filter.kind === 'all' || (filter.kind === 'general' ? !q.forPlayers?.length : isFor(q, filter.name))) &&
      (!category || q.category === category) &&
      (!needle || `${q.question} ${q.answer} ${q.accepted ?? ''}`.toLocaleLowerCase('fr').includes(needle)),
  );

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const qs = parseQuestions(await f.text());
      if (qs.length === 0) throw new Error('aucune question reconnue');
      const ids = new Set(qs.map((q) => q.id));
      const merged = [...questions.filter((q) => !ids.has(q.id)), ...qs];
      setQuestions(merged);
      setMsg(`${qs.length} questions importées (les ID existants sont remplacés). Total : ${merged.length}.`);
    } catch (e) {
      setMsg(`Import impossible : ${(e as Error).message}. Colonnes attendues : Question, Réponse, Aussi accepté, Catégorie, Difficulté, ID, Pour.`);
    }
    if (file.current) file.current.value = '';
  };

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([questionsToCsv(questions)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `chainon-pourri-questions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const chip = (active: boolean) => cx('h-10 shrink-0 rounded-full border px-4 text-sm md:text-base', active ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink');
  const countFor = (n: string) => questions.filter((q) => isFor(q, n)).length;

  const list = (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une question ou une réponse" className={cx(input, 'h-12 flex-1')} />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-12 max-w-48 rounded-xl border border-line bg-bg px-3 text-ink">
          <option value="">Toutes catégories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button className={chip(filter.kind === 'all')} onClick={() => setFilter({ kind: 'all' })}>
          Toutes · {questions.length}
        </button>
        <button className={chip(filter.kind === 'general')} onClick={() => setFilter({ kind: 'general' })}>
          Générales
        </button>
        {names.map((n) => (
          <button key={n} className={chip(filter.kind === 'player' && filter.name === n)} onClick={() => setFilter({ kind: 'player', name: n })}>
            {n} · {countFor(n)}
          </button>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {shown.length === 0 && <p className="m-0 p-4 text-muted">Aucune question ici pour l’instant.</p>}
        {shown.slice(0, 300).map((q) => (
          <button key={q.id} onClick={() => setEditing(q)} className={cx('flex flex-col gap-1 rounded-2xl border bg-surface px-4 py-3 text-left', editing?.id === q.id ? 'border-accent' : 'border-line')}>
            <span className="text-base leading-snug md:text-lg">{q.question}</span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <strong className="text-accent-ink">{q.answer}</strong>
              <span>
                {q.category} · {'★'.repeat(q.difficulty)}
              </span>
              {q.forPlayers?.length ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">Pour {q.forPlayers.join(', ')}</span> : null}
            </span>
          </button>
        ))}
        {shown.length > 300 && <p className="m-0 p-2 text-sm text-muted">{shown.length - 300} autres : affine la recherche.</p>}
      </div>
    </div>
  );

  return (
    <Screen>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="eyebrow text-accent!">Banque</span>
          <h1 className="m-0 font-display text-3xl font-bold md:text-4xl">Les questions</h1>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Btn variant="soft" className="h-12 px-4" onClick={() => setEditing(blank(filter.kind === 'player' ? filter.name : undefined))}>
            + Ajouter
          </Btn>
          <Btn variant="ghost" className="h-12 px-3" onClick={() => go(questionsBack)}>
            Retour
          </Btn>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-6">
        <div className={cx('min-h-0 flex-1 flex-col', editing ? 'hidden wide:flex' : 'flex')}>{list}</div>
        {editing && (
          <div className="flex min-h-0 flex-1 flex-col wide:max-w-[560px]">
            <Editor key={editing.id || 'new'} initial={editing} onClose={() => setEditing(null)} />
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 text-sm">
        <Btn variant="ghost" className="h-10 px-3" onClick={() => file.current?.click()}>
          Importer CSV / JSON
        </Btn>
        <Btn variant="ghost" className="h-10 px-3" onClick={exportCsv}>
          Exporter en CSV
        </Btn>
        <Btn
          variant="ghost"
          className="h-10 px-3"
          onClick={() => {
            const perso = questions.filter((q) => !DEFAULT_QUESTIONS.some((d) => d.id === q.id));
            if (confirm(`Remettre les 202 questions d’origine ? Tes ${perso.length} questions ajoutées sont gardées.`)) {
              setQuestions([...perso, ...DEFAULT_QUESTIONS]);
              setMsg('Questions d’origine rétablies.');
            }
          }}
        >
          Rétablir les questions d’origine
        </Btn>
        <input ref={file} type="file" accept=".csv,.json,.tsv,.txt,text/csv,application/json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        {msg && <span className="text-muted">{msg}</span>}
      </div>
    </Screen>
  );
}
