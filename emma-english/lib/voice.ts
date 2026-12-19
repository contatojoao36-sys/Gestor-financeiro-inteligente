"use client";
// Voz: reconhecimento (Web Speech API) e fala (speechSynthesis).
import { stripProgress } from "./progress";

// ---------- Tipos mínimos da Web Speech API (não fazem parte do lib.dom padrão) ----------

interface SRAlternative {
  transcript: string;
}
interface SRResult {
  isFinal: boolean;
  length: number;
  [index: number]: SRAlternative;
}
interface SRResultList {
  length: number;
  [index: number]: SRResult;
}
interface SREvent {
  resultIndex: number;
  results: SRResultList;
}
interface SRErrorEvent {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SRCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function recognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function synthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

// ---------- Reconhecimento ----------

export interface Listener {
  /** Para de ouvir e devolve o texto completo (finais + parcial). */
  finish(): string;
  /** Cancela sem devolver nada. */
  cancel(): void;
}

/**
 * Começa a ouvir. Fica ouvindo até finish()/cancel(): se o navegador encerrar
 * sozinho por silêncio, reinicia automaticamente sem perder o que já foi dito.
 */
export function startListening(
  lang: "en-US" | "pt-BR",
  onUpdate: (text: string) => void,
  onError: (message: string) => void,
): Listener | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;

  let active = true;
  let committed = ""; // texto de sessões anteriores (após reinícios)
  let finals: string[] = []; // trechos finais da sessão atual
  let interim = "";
  let rec: SpeechRecognitionLike | null = null;
  let restarts = 0;

  const join = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join(" ");
  const current = () => join(committed, ...finals, interim);

  const create = () => {
    const r = new Ctor();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      // Reconstrói a partir de todos os resultados (evita duplicação no Android).
      const segs: string[] = [];
      let inter = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const t = (res[0]?.transcript ?? "").trim();
        if (!t) continue;
        if (res.isFinal) {
          const last = segs[segs.length - 1];
          if (last && t.toLowerCase().startsWith(last.toLowerCase())) segs[segs.length - 1] = t;
          else if (!last || !last.toLowerCase().endsWith(t.toLowerCase())) segs.push(t);
        } else {
          inter = join(inter, t);
        }
      }
      finals = segs;
      interim = inter;
      onUpdate(current());
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        active = false;
        onError("Permita o uso do microfone nas configurações do navegador.");
      } else if (e.error === "audio-capture") {
        active = false;
        onError("Nenhum microfone encontrado.");
      } else if (e.error === "network") {
        onError("O reconhecimento de voz precisa de internet.");
      }
      // "no-speech" e "aborted": ignorados, o onend reinicia.
    };
    r.onend = () => {
      committed = join(committed, ...finals, interim);
      finals = [];
      interim = "";
      if (active && restarts < 200) {
        restarts++;
        try {
          rec = create();
          rec.start();
        } catch {
          /* ignora */
        }
      }
    };
    return r;
  };

  try {
    rec = create();
    rec.start();
  } catch {
    onError("Não foi possível iniciar o microfone.");
    return null;
  }

  return {
    finish() {
      active = false;
      const text = current();
      try {
        rec?.stop();
      } catch {}
      return text;
    },
    cancel() {
      active = false;
      try {
        rec?.abort();
      } catch {}
    },
  };
}

// ---------- Fala ----------

/** Remove markdown, bloco <progress>, emojis e símbolos que soam mal. */
export function cleanForSpeech(text: string): string {
  return stripProgress(text)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/\/[^/\s]{1,30}\//g, " ") // transcrições IPA /.../
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/[|>*_#~]/g, " ")
    .replace(/→|->/g, ", ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\n+/)) {
    const parts = line.match(/[^.!?…]+[.!?…]*["')\]]*\s*/g) ?? [line];
    for (const p of parts) {
      const t = p.trim();
      if (t && /[\p{L}\p{N}]/u.test(t)) out.push(t);
    }
  }
  return out;
}

const PT_WORDS = new Set(
  (
    "você voce não nao é está esta isso isto aqui também tambem muito obrigado obrigada " +
    "vamos agora então entao porque por que para pra com uma umas uns um dos das pelo pela " +
    "quando onde como mas mais sua seu suas seus fala falar dizer diga vou vai tem ter fazer " +
    "faça exemplo frase palavra pergunta resposta hoje amanhã ontem ótimo otimo bom boa " +
    "certo errado correto significa quer dizer tente de novo depois antes sobre nós nos ele ela " +
    "eles elas lembre agora aula professora inglês ingles português portugues em do da no na o os as que"
  ).split(" "),
);

/** Heurística: a frase está em português? */
export function isPortuguese(sentence: string): boolean {
  if (/[ãõçáéíóúâêôà]/i.test(sentence)) return true;
  const words = sentence.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  if (!words.length) return false;
  let pt = 0;
  for (const w of words) if (PT_WORDS.has(w)) pt++;
  // "a", "do" e "no" também existem em inglês, por isso exige proporção.
  return pt / words.length >= 0.3 && pt >= 2;
}

const PREFERRED = ["natural", "neural", "premium", "enhanced", "samantha", "google us english", "google português", "luciana", "francisca", "aria", "jenny", "ava", "allison"];

function voiceScore(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase();
  let score = 0;
  PREFERRED.forEach((p, i) => {
    if (n.includes(p)) score += 100 - i * 3;
  });
  if (v.localService === false) score += 5; // vozes online costumam soar melhor
  return score;
}

let cachedVoices: SpeechSynthesisVoice[] = [];

export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!synthesisSupported()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) {
    cachedVoices = now;
    return Promise.resolve(now);
  }
  return new Promise((resolve) => {
    const done = () => {
      cachedVoices = window.speechSynthesis.getVoices();
      resolve(cachedVoices);
    };
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

function pickVoice(lang: "en-US" | "pt-BR"): SpeechSynthesisVoice | undefined {
  const voices = cachedVoices.length ? cachedVoices : window.speechSynthesis.getVoices();
  const base = lang.slice(0, 2);
  const exact = voices.filter((v) => v.lang.replace("_", "-").toLowerCase() === lang.toLowerCase());
  const loose = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const pool = exact.length ? exact : loose;
  return [...pool].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

let speakToken = 0;

export function stopSpeaking() {
  speakToken++;
  if (synthesisSupported()) window.speechSynthesis.cancel();
}

/** Fala o texto frase a frase, escolhendo voz em inglês ou português. */
export async function speak(text: string, rate: number, onDone?: () => void): Promise<void> {
  if (!synthesisSupported()) return onDone?.();
  stopSpeaking();
  const token = speakToken;
  await loadVoices();
  if (token !== speakToken) return;

  const sentences = splitSentences(cleanForSpeech(text));
  if (!sentences.length) return onDone?.();

  // Agrupa frases consecutivas do mesmo idioma para soar mais natural.
  const chunks: { lang: "en-US" | "pt-BR"; text: string }[] = [];
  for (const s of sentences) {
    const lang = isPortuguese(s) ? "pt-BR" : "en-US";
    const last = chunks[chunks.length - 1];
    if (last && last.lang === lang && last.text.length < 220) last.text += " " + s;
    else chunks.push({ lang, text: s });
  }

  const synth = window.speechSynthesis;
  chunks.forEach((c, i) => {
    const u = new SpeechSynthesisUtterance(c.text);
    u.lang = c.lang;
    const v = pickVoice(c.lang);
    if (v) u.voice = v;
    u.rate = rate;
    if (i === chunks.length - 1) {
      u.onend = () => {
        if (token === speakToken) onDone?.();
      };
      u.onerror = u.onend;
    }
    synth.speak(u);
  });
}
