// Estado de progresso do aluno e regras de mesclagem do bloco <progress>.
// Este arquivo roda tanto no navegador quanto no servidor (sem dependências de Node).

export const TIMEZONE = "America/Sao_Paulo";

export const COMPETENCIES = [
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocabulary",
  "grammar",
  "pronunciation",
  "fluency",
  "spontaneity",
  "communication autonomy",
] as const;

export const COMPETENCY_LABELS: Record<string, string> = {
  listening: "Listening (escuta)",
  speaking: "Speaking (fala)",
  reading: "Reading (leitura)",
  writing: "Writing (escrita)",
  vocabulary: "Vocabulary (vocabulário)",
  grammar: "Grammar (gramática)",
  pronunciation: "Pronunciation (pronúncia)",
  fluency: "Fluency (fluência)",
  spontaneity: "Spontaneity (espontaneidade)",
  "communication autonomy": "Communication autonomy (autonomia)",
};

export const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type Level = (typeof LEVELS)[number];

export const INTERVALS = [1, 3, 7, 14, 30, 60];

export type VocabStatus =
  | "Novo"
  | "Em desenvolvimento"
  | "Em consolidação"
  | "Dominado"
  | "Necessita de revisão";

export const VOCAB_STATUSES: VocabStatus[] = [
  "Novo",
  "Em desenvolvimento",
  "Em consolidação",
  "Dominado",
  "Necessita de revisão",
];

export interface VocabItem {
  term: string;
  meaning: string;
  example: string;
  stage: number;
  status: VocabStatus;
  due: string; // YYYY-MM-DD
  firstSeen: string;
  lastSeen: string;
  correct: number;
  wrong: number;
}

export interface ErrorItem {
  said: string;
  correct: string;
  natural: string;
  note: string;
  count: number;
  firstAt: string;
  lastAt: string;
}

export interface ScoreEntry {
  date: string;
  value: number;
}

export interface SessionLog {
  at: string; // ISO
  date: string; // YYYY-MM-DD (São Paulo)
  time: string; // HH:MM (São Paulo)
  topic: string;
  summary: string;
  next: string;
  minutes: number;
}

export interface ProgressState {
  version: 1;
  startedAt: string | null;
  lastSessionAt: string | null;
  updatedAt: string | null;
  diagnosticDone: boolean;
  level: Level | null;
  levelHistory: { date: string; level: Level }[];
  vocab: Record<string, VocabItem>;
  errors: Record<string, ErrorItem>;
  scores: Record<string, ScoreEntry[]>;
  sessions: SessionLog[];
  totalMinutes: number;
  studyDays: string[];
}

/** Bloco <progress> que a Emma envia (todos os campos opcionais). */
export interface ProgressUpdate {
  vocab?: { term?: string; meaning?: string; example?: string; result?: string }[];
  errors?: { said?: string; correct?: string; natural?: string; note?: string }[];
  level?: string;
  scores?: Record<string, number>;
  diagnosticDone?: boolean;
  session?: { topic?: string; summary?: string; next?: string };
  minutes?: number;
}

export function emptyState(): ProgressState {
  return {
    version: 1,
    startedAt: null,
    lastSessionAt: null,
    updatedAt: null,
    diagnosticDone: false,
    level: null,
    levelHistory: [],
    vocab: {},
    errors: {},
    scores: {},
    sessions: [],
    totalMinutes: 0,
    studyDays: [],
  };
}

/** Garante que um objeto qualquer (localStorage, backup, servidor) vire um estado válido. */
export function normalizeState(raw: unknown): ProgressState {
  const base = emptyState();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<ProgressState>;
  return {
    ...base,
    startedAt: typeof r.startedAt === "string" ? r.startedAt : null,
    lastSessionAt: typeof r.lastSessionAt === "string" ? r.lastSessionAt : null,
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : null,
    diagnosticDone: !!r.diagnosticDone,
    level: LEVELS.includes(r.level as Level) ? (r.level as Level) : null,
    levelHistory: Array.isArray(r.levelHistory) ? r.levelHistory : [],
    vocab: r.vocab && typeof r.vocab === "object" ? r.vocab : {},
    errors: r.errors && typeof r.errors === "object" ? r.errors : {},
    scores: r.scores && typeof r.scores === "object" ? r.scores : {},
    sessions: Array.isArray(r.sessions) ? r.sessions : [],
    totalMinutes: Number.isFinite(r.totalMinutes) ? Number(r.totalMinutes) : 0,
    studyDays: Array.isArray(r.studyDays) ? r.studyDays : [],
  };
}

// ---------- Datas (fuso de São Paulo) ----------

export function dateKey(d: Date = new Date()): string {
  // en-CA produz AAAA-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function timeKey(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function formatDateBR(key: string): string {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

// ---------- Vocabulário (repetição espaçada) ----------

export function statusForStage(stage: number): VocabStatus {
  if (stage <= 0) return "Novo";
  if (stage <= 2) return "Em desenvolvimento";
  if (stage <= 4) return "Em consolidação";
  return "Dominado";
}

function intervalForStage(stage: number): number {
  return INTERVALS[Math.min(Math.max(stage, 0), INTERVALS.length - 1)];
}

function str(v: unknown, max = 500): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function applyVocab(
  state: ProgressState,
  item: NonNullable<ProgressUpdate["vocab"]>[number],
  today: string,
) {
  const term = str(item.term, 120);
  if (!term) return;
  const key = term.toLowerCase();
  const result = str(item.result).toLowerCase();
  const existing = state.vocab[key];
  const v: VocabItem = existing
    ? { ...existing }
    : {
        term,
        meaning: "",
        example: "",
        stage: 0,
        status: "Novo",
        due: addDays(today, 1),
        firstSeen: today,
        lastSeen: today,
        correct: 0,
        wrong: 0,
      };
  if (str(item.meaning)) v.meaning = str(item.meaning);
  if (str(item.example)) v.example = str(item.example);
  v.lastSeen = today;

  if (result === "correct") {
    v.stage = v.stage + 1;
    v.correct += 1;
    v.due = addDays(today, intervalForStage(v.stage));
    v.status = statusForStage(v.stage);
    // Nunca "Dominado" com um único acerto.
    if (v.status === "Dominado" && v.correct < 2) {
      v.stage = 4;
      v.status = "Em consolidação";
    }
  } else if (result === "wrong") {
    v.stage = Math.max(0, v.stage - 2);
    v.wrong += 1;
    v.due = addDays(today, 1);
    v.status = "Necessita de revisão";
  } else if (!existing) {
    // "new" (ou resultado ausente) para um termo inédito.
    v.stage = 0;
    v.due = addDays(today, 1);
    v.status = "Novo";
  }
  // "new" para um termo já existente só atualiza significado/exemplo,
  // para não apagar o histórico de acertos.
  state.vocab[key] = v;
}

function applyError(
  state: ProgressState,
  e: NonNullable<ProgressUpdate["errors"]>[number],
  today: string,
) {
  const correct = str(e.correct, 300);
  if (!correct) return;
  const key = correct.toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
  const existing = state.errors[key];
  state.errors[key] = {
    said: str(e.said, 300) || existing?.said || "",
    correct,
    natural: str(e.natural, 300) || existing?.natural || "",
    note: str(e.note, 300) || existing?.note || "",
    count: (existing?.count ?? 0) + 1,
    firstAt: existing?.firstAt ?? today,
    lastAt: today,
  };
}

/** Mescla um bloco <progress> no estado. Devolve um novo objeto. */
export function mergeProgress(
  prev: ProgressState,
  update: ProgressUpdate,
  now: Date = new Date(),
): ProgressState {
  const state: ProgressState = structuredClone(prev);
  const today = dateKey(now);
  const iso = now.toISOString();

  if (Array.isArray(update.vocab)) {
    for (const item of update.vocab.slice(0, 50)) {
      if (item && typeof item === "object") applyVocab(state, item, today);
    }
  }
  if (Array.isArray(update.errors)) {
    for (const e of update.errors.slice(0, 30)) {
      if (e && typeof e === "object") applyError(state, e, today);
    }
  }
  if (typeof update.level === "string") {
    const lvl = update.level.trim().toUpperCase() as Level;
    if (LEVELS.includes(lvl)) {
      if (state.level !== lvl) state.levelHistory.push({ date: today, level: lvl });
      state.level = lvl;
    }
  }
  if (update.scores && typeof update.scores === "object") {
    for (const [rawKey, rawVal] of Object.entries(update.scores)) {
      const key = rawKey.toLowerCase().replace(/_/g, " ").trim();
      const value = Number(rawVal);
      if (!Number.isFinite(value)) continue;
      const clamped = Math.max(0, Math.min(10, value));
      (state.scores[key] ??= []).push({ date: today, value: clamped });
    }
  }
  if (update.diagnosticDone === true) state.diagnosticDone = true;

  const minutes = Number(update.minutes);
  const validMinutes = Number.isFinite(minutes) && minutes > 0 ? Math.min(minutes, 600) : 0;
  if (validMinutes) state.totalMinutes += validMinutes;

  if (update.session && typeof update.session === "object") {
    state.sessions.push({
      at: iso,
      date: today,
      time: timeKey(now),
      topic: str(update.session.topic, 200),
      summary: str(update.session.summary, 1000),
      next: str(update.session.next, 500),
      minutes: validMinutes,
    });
  }

  return state;
}

/** Marca atividade (cada troca de mensagens conta como dia de estudo). */
export function touchActivity(prev: ProgressState, now: Date = new Date()): ProgressState {
  const state = structuredClone(prev);
  const today = dateKey(now);
  const iso = now.toISOString();
  state.startedAt ??= iso;
  state.lastSessionAt = iso;
  state.updatedAt = iso;
  if (!state.studyDays.includes(today)) state.studyDays.push(today);
  return state;
}

// ---------- Leitura do estado ----------

export function dueVocab(state: ProgressState, today = dateKey()): VocabItem[] {
  return Object.values(state.vocab)
    .filter((v) => v.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due) || a.stage - b.stage);
}

export function topErrors(state: ProgressState, n = 8): ErrorItem[] {
  return Object.values(state.errors)
    .sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt))
    .slice(0, n);
}

export function latestScores(state: ProgressState): Record<string, ScoreEntry> {
  const out: Record<string, ScoreEntry> = {};
  for (const [k, list] of Object.entries(state.scores)) {
    if (list.length) out[k] = list[list.length - 1];
  }
  return out;
}

export function currentStreak(state: ProgressState, today = dateKey()): number {
  const days = new Set(state.studyDays);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

// ---------- Extração do bloco <progress> ----------

const PROGRESS_RE = /<progress>([\s\S]*?)<\/progress>/gi;

/** Remove blocos <progress> completos e qualquer bloco ainda aberto (streaming). */
export function stripProgress(text: string): string {
  let out = text.replace(PROGRESS_RE, "");
  const open = out.toLowerCase().indexOf("<progress");
  if (open !== -1) out = out.slice(0, open);
  // Esconde um "<prog" parcial no fim do streaming.
  const tail = out.lastIndexOf("<");
  if (tail !== -1 && "<progress>".startsWith(out.slice(tail).toLowerCase())) {
    out = out.slice(0, tail);
  }
  return out.trimEnd();
}

export function extractProgress(text: string): ProgressUpdate | null {
  const matches = [...text.matchAll(PROGRESS_RE)];
  if (!matches.length) return null;
  const raw = matches[matches.length - 1][1].trim();
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as ProgressUpdate) : null;
  } catch {
    // Tenta recortar do primeiro "{" ao último "}".
    const s = raw.indexOf("{");
    const e = raw.lastIndexOf("}");
    if (s !== -1 && e > s) {
      try {
        return JSON.parse(raw.slice(s, e + 1)) as ProgressUpdate;
      } catch {
        return null;
      }
    }
    return null;
  }
}
