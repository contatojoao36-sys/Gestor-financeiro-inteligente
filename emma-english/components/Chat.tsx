"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Markdown from "./Markdown";
import AppHeader from "./AppHeader";
import {
  archiveChat,
  loadChat,
  loadProgress,
  loadSettings,
  persistProgress,
  saveChat,
  saveSettings,
  syncFromServer,
  takePendingMessage,
  type ChatMessage,
  type Settings,
} from "@/lib/clientStore";
import {
  emptyState,
  extractProgress,
  mergeProgress,
  stripProgress,
  touchActivity,
  type ProgressState,
} from "@/lib/progress";
import {
  loadVoices,
  recognitionSupported,
  speak,
  startListening,
  stopSpeaking,
  synthesisSupported,
  type Listener,
} from "@/lib/voice";

const COMMANDS = [
  "START MY LESSON",
  "GOOD MORNING, EMMA",
  "ENGLISH IMMERSION",
  "SPEAKING LAB",
  "LET'S TALK",
  "SURPRISE ME",
  "ROLEPLAY",
  "BUSINESS ENGLISH",
  "PRECISION MODE",
  "FLUENCY MODE",
  "SHADOWING",
  "REVIEW MY MISTAKES",
  "QUICK SESSION",
  "TEST MY ENGLISH",
  "MY PROGRESS",
  "WEEKLY REVIEW",
  "MONTHLY REVIEW",
  "THINK IN ENGLISH",
  "CHALLENGE ME",
];

const START_TEXT = "Olá, Emma! Vamos começar.";
const RATES = [0.8, 0.9, 1];

export default function Chat() {
  const [ready, setReady] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [progress, setProgress] = useState<ProgressState>(emptyState);
  const [settings, setSettings] = useState<Settings>({
    voiceMode: false,
    rate: 0.9,
    recLang: "en-US",
  });
  const [input, setInput] = useState("");
  const [streamText, setStreamText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [liveText, setLiveText] = useState("");
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [canListen, setCanListen] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);

  const listenerRef = useRef<Listener | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  // Refs com o valor mais recente (para callbacks assíncronos).
  const messagesRef = useRef<ChatMessage[]>([]);
  const progressRef = useRef<ProgressState>(emptyState());
  const settingsRef = useRef(settings);
  const busyRef = useRef(false);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const updateSettings = (patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  };

  // ---------- Envio ----------

  const send = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;
    setError(null);
    stopSpeaking();
    setSpeakingIdx(null);

    const userMsg: ChatMessage = { role: "user", content: text, at: new Date().toISOString() };
    const history = [...messagesRef.current, userMsg];
    messagesRef.current = history;
    setMessages(history);
    saveChat(history);
    setInput("");
    setStreamText("");

    const progressBefore = progressRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    let raw = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.slice(-40).map((m) => ({
            role: m.role,
            content: m.role === "assistant" ? stripProgress(m.content) : m.content,
          })),
          progress: progressBefore,
          voiceMode: settingsRef.current.voiceMode,
        }),
        signal: controller.signal,
      });

      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok || !res.body) {
        let msg = "Não foi possível falar com a Emma agora. Tente de novo.";
        try {
          const data = (await res.json()) as { error?: string };
          if (data.error) msg = data.error;
        } catch {}
        throw new Error(msg);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        raw += decoder.decode(value, { stream: true });
        setStreamText(stripProgress(raw));
      }
      raw += decoder.decode();
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(
          err instanceof TypeError
            ? "Sem conexão com a internet. Verifique e tente de novo."
            : (err as Error).message || "Erro inesperado.",
        );
      }
    } finally {
      abortRef.current = null;
      busyRef.current = false;
      setStreamText(null);
    }

    const visible = stripProgress(raw);
    // Atualiza o progresso (mesmo se a resposta tiver sido interrompida).
    let next = progressRef.current;
    const update = extractProgress(raw);
    if (update) next = mergeProgress(next, update);
    if (visible) next = touchActivity(next);
    if (next !== progressRef.current) {
      progressRef.current = next;
      setProgress(next);
      persistProgress(next);
    }

    if (visible) {
      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: visible,
        at: new Date().toISOString(),
      };
      const all = [...messagesRef.current, assistantMsg];
      messagesRef.current = all;
      setMessages(all);
      saveChat(all);
      if (settingsRef.current.voiceMode) {
        const idx = all.length - 1;
        setSpeakingIdx(idx);
        void speak(visible, settingsRef.current.rate, () => setSpeakingIdx(null));
      }
    }
  }, []);

  // ---------- Inicialização ----------

  useEffect(() => {
    const s = loadSettings();
    setSettings(s);
    settingsRef.current = s;
    const chat = loadChat();
    setMessages(chat);
    messagesRef.current = chat;
    const local = loadProgress();
    setProgress(local);
    progressRef.current = local;
    setCanListen(recognitionSupported());
    setCanSpeak(synthesisSupported());
    if (synthesisSupported()) void loadVoices();
    setReady(true);

    let cancelled = false;
    void syncFromServer(local).then((p) => {
      if (cancelled) return;
      setProgress(p);
      progressRef.current = p;
      const pending = takePendingMessage();
      if (pending) void send(pending);
    });
    return () => {
      cancelled = true;
      stopSpeaking();
      listenerRef.current?.cancel();
    };
  }, [send]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, streamText, liveText]);

  // ---------- Ações ----------

  const stopStreaming = () => abortRef.current?.abort();

  const newSession = () => {
    if (busyRef.current) return;
    if (messages.length && !window.confirm("Arquivar esta conversa e começar uma nova sessão? Seu progresso continua salvo.")) {
      return;
    }
    stopSpeaking();
    archiveChat(messagesRef.current);
    messagesRef.current = [];
    setMessages([]);
    saveChat([]);
    setError(null);
  };

  const toggleMic = () => {
    if (listening) {
      const text = listenerRef.current?.finish() ?? "";
      listenerRef.current = null;
      setListening(false);
      setLiveText("");
      const full = [input.trim(), text.trim()].filter(Boolean).join(" ");
      if (full) void send(full);
      return;
    }
    stopSpeaking();
    setSpeakingIdx(null);
    setError(null);
    const l = startListening(
      settings.recLang,
      (t) => setLiveText(t),
      (msg) => {
        setError(msg);
        listenerRef.current?.cancel();
        listenerRef.current = null;
        setListening(false);
      },
    );
    if (l) {
      listenerRef.current = l;
      setListening(true);
      setLiveText("");
    }
  };

  const cancelMic = () => {
    listenerRef.current?.cancel();
    listenerRef.current = null;
    setListening(false);
    setLiveText("");
  };

  const toggleSpeak = (idx: number, text: string) => {
    if (speakingIdx === idx) {
      stopSpeaking();
      setSpeakingIdx(null);
      return;
    }
    setSpeakingIdx(idx);
    void speak(text, settings.rate, () => setSpeakingIdx(null));
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter envia no computador; no celular o Enter quebra linha.
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      void send(input);
    }
  };

  const busy = streamText !== null;
  const showWelcome = ready && !progress.diagnosticDone && messages.length === 0 && !busy;

  return (
    <div className="chat-page">
      <AppHeader current="chat">
        <button className="btn-ghost small" onClick={newSession} disabled={busy} title="Arquivar conversa e começar outra">
          Nova sessão
        </button>
      </AppHeader>

      <div className="chips" role="toolbar" aria-label="Comandos">
        {COMMANDS.map((c) => (
          <button key={c} className="chip" disabled={busy} onClick={() => void send(c)}>
            {c}
          </button>
        ))}
      </div>

      <main className="messages" aria-live="polite">
        {showWelcome && (
          <div className="welcome card">
            <div className="welcome-avatar" aria-hidden>
              E
            </div>
            <h2>Bem-vindo, Edi Carlos!</h2>
            <p>
              Eu sou a <strong>Emma</strong>, sua professora particular de inglês em 2027. Vamos começar com um
              diagnóstico rápido, uma pergunta por vez, para montar seu plano até o B2.
            </p>
            <p className="muted small">
              Dica: ligue o <strong>Modo voz</strong> para ouvir minhas respostas e use o microfone para falar.
            </p>
            <button className="btn-primary" onClick={() => void send(START_TEXT)}>
              Começar
            </button>
          </div>
        )}

        {ready && !showWelcome && messages.length === 0 && !busy && (
          <div className="empty muted">
            <p>Nova sessão pronta. Escolha um comando acima ou diga algo para a Emma.</p>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.role === "assistant" ? (
              <>
                <Markdown text={m.content} />
                {canSpeak && (
                  <button
                    className="speak-btn"
                    onClick={() => toggleSpeak(i, m.content)}
                    aria-label={speakingIdx === i ? "Parar de ouvir" : "Ouvir"}
                    title={speakingIdx === i ? "Parar" : "Ouvir"}
                  >
                    {speakingIdx === i ? "■" : "🔊"}
                  </button>
                )}
              </>
            ) : (
              <p className="user-text">{m.content}</p>
            )}
          </div>
        ))}

        {busy && (
          <div className="msg assistant">
            {streamText ? <Markdown text={streamText} /> : <div className="typing" aria-label="Emma está escrevendo"><span /><span /><span /></div>}
          </div>
        )}

        {listening && (
          <div className="msg user live">
            <p className="user-text">{[input.trim(), liveText].filter(Boolean).join(" ") || "Ouvindo…"}</p>
          </div>
        )}

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      <footer className="composer">
        <div className="voice-bar">
          <label className="toggle">
            <input
              type="checkbox"
              checked={settings.voiceMode}
              disabled={!canSpeak}
              onChange={(e) => {
                if (!e.target.checked) stopSpeaking();
                updateSettings({ voiceMode: e.target.checked });
              }}
            />
            <span className="toggle-track" aria-hidden />
            <span>Modo voz</span>
          </label>

          <div className="seg" role="group" aria-label="Velocidade da fala">
            {RATES.map((r) => (
              <button
                key={r}
                className={settings.rate === r ? "on" : ""}
                onClick={() => updateSettings({ rate: r })}
                disabled={!canSpeak}
              >
                {r === 1 ? "1x" : `${r}x`}
              </button>
            ))}
          </div>

          {canListen && (
            <div className="seg" role="group" aria-label="Idioma do microfone">
              <button
                className={settings.recLang === "en-US" ? "on" : ""}
                onClick={() => updateSettings({ recLang: "en-US" })}
                disabled={listening}
                title="Falar em inglês"
              >
                EN
              </button>
              <button
                className={settings.recLang === "pt-BR" ? "on" : ""}
                onClick={() => updateSettings({ recLang: "pt-BR" })}
                disabled={listening}
                title="Falar em português"
              >
                PT
              </button>
            </div>
          )}
        </div>

        {ready && !canListen && (
          <p className="hint muted small">
            Microfone indisponível neste navegador. Use o Chrome no Android/computador ou o Safari no iPhone.
          </p>
        )}

        <form className="input-row" onSubmit={onSubmit}>
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={listening ? "Ouvindo… toque no microfone para enviar" : "Escreva para a Emma…"}
            rows={1}
            disabled={listening}
            aria-label="Mensagem"
          />
          {listening && (
            <button type="button" className="icon-btn" onClick={cancelMic} aria-label="Cancelar gravação" title="Cancelar">
              ✕
            </button>
          )}
          {canListen && (
            <button
              type="button"
              className={`icon-btn mic ${listening ? "recording" : ""}`}
              onClick={toggleMic}
              disabled={busy}
              aria-label={listening ? "Parar e enviar" : "Falar"}
              title={listening ? "Toque para enviar" : "Toque para falar"}
            >
              {listening ? "➤" : "🎤"}
            </button>
          )}
          {busy ? (
            <button type="button" className="icon-btn send" onClick={stopStreaming} aria-label="Parar resposta" title="Parar">
              ■
            </button>
          ) : (
            !listening && (
              <button type="submit" className="icon-btn send" disabled={!input.trim()} aria-label="Enviar" title="Enviar">
                ↑
              </button>
            )
          )}
        </form>
        <p className="footer-links muted small">
          <Link href="/dashboard">Ver meu progresso →</Link>
        </p>
      </footer>
    </div>
  );
}
