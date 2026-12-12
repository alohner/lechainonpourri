import type { Difficulty, Question } from './game/types';

// Accepte les en-têtes de la Sheet (Question, Réponse, Aussi accepté, Catégorie, Difficulté, ID)
// comme ceux du modèle (question, answer, accepted, category, difficulty, id).
const KEYS: Record<string, keyof Question> = {
  question: 'question',
  reponse: 'answer',
  answer: 'answer',
  'aussi accepte': 'accepted',
  accepted: 'accepted',
  categorie: 'category',
  category: 'category',
  difficulte: 'difficulty',
  difficulty: 'difficulty',
  id: 'id',
  pour: 'forPlayers',
  'pour qui': 'forPlayers',
  forplayers: 'forPlayers',
};

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

function toQuestion(raw: Record<string, unknown>, i: number): Question | null {
  const o: Partial<Record<keyof Question, string>> = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = KEYS[norm(k)];
    if (key && v !== null && v !== undefined && String(v).trim() !== '') {
      o[key] = Array.isArray(v) ? v.join(', ') : String(v).trim();
    }
  }
  if (!o.question || !o.answer) return null;
  const d = Number(o.difficulty);
  return {
    id: o.id || `import-${i + 1}`,
    category: o.category || 'Divers',
    difficulty: (d === 1 || d === 2 || d === 3 ? d : 2) as Difficulty,
    question: o.question,
    answer: o.answer,
    ...(o.accepted ? { accepted: o.accepted } : {}),
    ...(o.forPlayers ? { forPlayers: o.forPlayers.split(/[,;]/).map((n) => n.trim()).filter(Boolean) } : {}),
  };
}

const cell = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV avec les colonnes de la Sheet (+ « Pour »), réimportable tel quel. */
export function questionsToCsv(qs: Question[]): string {
  const header = ['Question', 'Réponse', 'Aussi accepté', 'Catégorie', 'Difficulté', 'ID', 'Pour'];
  const rows = qs.map((q) => [q.question, q.answer, q.accepted, q.category, q.difficulty, q.id, (q.forPlayers ?? []).join(', ')]);
  return '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\n');
}

function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0];
  const delim = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export function parseQuestions(text: string): Question[] {
  const t = text.replace(/^﻿/, '').trim();
  let records: Record<string, unknown>[];
  if (t.startsWith('[') || t.startsWith('{')) {
    const data = JSON.parse(t);
    records = Array.isArray(data) ? data : Array.isArray(data.questions) ? data.questions : [];
  } else {
    const [header, ...rest] = parseCsv(t);
    records = rest.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
  }
  return records.map(toQuestion).filter((q): q is Question => q !== null);
}
