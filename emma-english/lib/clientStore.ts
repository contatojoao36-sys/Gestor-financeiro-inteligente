"use client";
// Persistência no navegador (localStorage) + sincronização opcional com /api/progress.
import { emptyState, normalizeState, type ProgressState } from "./progress";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  at: string;
}

export interface ArchivedChat {
  archivedAt: string;
  messages: ChatMessage[];
}

const K_PROGRESS = "emma.progress.v1";
const K_CHAT = "emma.chat.v1";
const K_ARCHIVE = "emma.archive.v1";
const K_SETTINGS = "emma.settings.v1";
const K_PENDING = "emma.pendingMessage";

export interface Settings {
  voiceMode: boolean;
  rate: number;
  recLang: "en-US" | "pt-BR";
}

const defaultSettings: Settings = { voiceMode: false, rate: 0.9, recLang: "en-US" };

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // armazenamento cheio ou bloqueado: ignora
  }
}

export const loadProgress = (): ProgressState => normalizeState(read(K_PROGRESS, emptyState()));
export const saveProgressLocal = (s: ProgressState) => write(K_PROGRESS, s);

export const loadChat = (): ChatMessage[] => read<ChatMessage[]>(K_CHAT, []);
export const saveChat = (m: ChatMessage[]) => write(K_CHAT, m);

export const loadArchive = (): ArchivedChat[] => read<ArchivedChat[]>(K_ARCHIVE, []);
export function archiveChat(messages: ChatMessage[]) {
  if (!messages.length) return;
  const all = loadArchive();
  all.push({ archivedAt: new Date().toISOString(), messages });
  // Mantém só as 30 conversas mais recentes para não estourar o localStorage.
  write(K_ARCHIVE, all.slice(-30));
}

export const loadSettings = (): Settings => ({ ...defaultSettings, ...read(K_SETTINGS, {}) });
export const saveSettings = (s: Settings) => write(K_SETTINGS, s);

/** Mensagem a ser enviada automaticamente ao abrir o chat (vinda do dashboard). */
export function setPendingMessage(text: string) {
  try {
    window.sessionStorage.setItem(K_PENDING, text);
  } catch {}
}
export function takePendingMessage(): string | null {
  try {
    const v = window.sessionStorage.getItem(K_PENDING);
    if (v) window.sessionStorage.removeItem(K_PENDING);
    return v;
  } catch {
    return null;
  }
}

export type Theme = "auto" | "light" | "dark";
const K_THEME = "emma.theme";
export const loadTheme = (): Theme => read<Theme>(K_THEME, "auto");
export function applyTheme(t: Theme) {
  write(K_THEME, t);
  const el = document.documentElement;
  if (t === "auto") el.removeAttribute("data-theme");
  else el.setAttribute("data-theme", t);
}

// ---------- Sincronização com o servidor ----------

/** Busca o progresso do servidor e fica com o mais recente. */
export async function syncFromServer(local: ProgressState): Promise<ProgressState> {
  try {
    const res = await fetch("/api/progress", { cache: "no-store" });
    if (!res.ok) return local;
    const data = (await res.json()) as { enabled: boolean; state?: unknown };
    if (!data.enabled) return local;
    if (!data.state) {
      if (local.updatedAt) void pushToServer(local);
      return local;
    }
    const remote = normalizeState(data.state);
    if ((remote.updatedAt ?? "") > (local.updatedAt ?? "")) {
      saveProgressLocal(remote);
      return remote;
    }
    if ((local.updatedAt ?? "") > (remote.updatedAt ?? "")) void pushToServer(local);
    return local;
  } catch {
    return local;
  }
}

export async function pushToServer(state: ProgressState): Promise<void> {
  try {
    await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state }),
    });
  } catch {
    // offline: o localStorage continua sendo a fonte de verdade
  }
}

export function persistProgress(state: ProgressState) {
  saveProgressLocal(state);
  void pushToServer(state);
}
