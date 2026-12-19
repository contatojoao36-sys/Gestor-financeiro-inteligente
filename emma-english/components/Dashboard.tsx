"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import AppHeader from "./AppHeader";
import {
  loadArchive,
  loadChat,
  loadProgress,
  persistProgress,
  saveChat,
  setPendingMessage,
  syncFromServer,
} from "@/lib/clientStore";
import {
  COMPETENCIES,
  COMPETENCY_LABELS,
  VOCAB_STATUSES,
  currentStreak,
  dateKey,
  dueVocab,
  emptyState,
  formatDateBR,
  latestScores,
  normalizeState,
  topErrors,
  type ProgressState,
  type VocabStatus,
} from "@/lib/progress";

// ---------- Exportação ----------

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows: unknown[][]): string {
  // ";" e BOM UTF-8: abre corretamente no Excel em português e no Google Planilhas.
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STATUS_CLASS: Record<VocabStatus, string> = {
  Novo: "st-new",
  "Em desenvolvimento": "st-dev",
  "Em consolidação": "st-cons",
  Dominado: "st-done",
  "Necessita de revisão": "st-review",
};

export default function Dashboard() {
  const router = useRouter();
  const [state, setState] = useState<ProgressState>(emptyState);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<VocabStatus | "Todos">("Todos");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const local = loadProgress();
    setState(local);
    setReady(true);
    void syncFromServer(local).then(setState);
  }, []);

  const today = dateKey();
  const due = useMemo(() => dueVocab(state, today), [state, today]);
  const scores = useMemo(() => latestScores(state), [state]);
  const errors = useMemo(() => topErrors(state, 50), [state]);
  const streak = currentStreak(state, today);
  const vocabList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(state.vocab)
      .filter((v) => filter === "Todos" || v.status === filter)
      .filter((v) => !q || v.term.toLowerCase().includes(q) || v.meaning.toLowerCase().includes(q))
      .sort((a, b) => a.term.localeCompare(b.term));
  }, [state, filter, query]);
  const statusCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const v of Object.values(state.vocab)) c[v.status] = (c[v.status] ?? 0) + 1;
    return c;
  }, [state]);

  const reviewNow = () => {
    const list = due.map((v) => `- ${v.term}${v.meaning ? ` (${v.meaning})` : ""}`).join("\n");
    setPendingMessage(list ? `REVIEW MY MISTAKES\n\nRevisões de hoje:\n${list}` : "REVIEW MY MISTAKES");
    router.push("/");
  };

  // ---------- Exportar / importar ----------

  const stamp = today;

  const exportVocabCsv = () => {
    const rows: unknown[][] = [
      ["Termo", "Significado", "Exemplo", "Status", "Estágio", "Próxima revisão", "Acertos", "Erros", "Visto pela 1ª vez", "Última vez"],
      ...Object.values(state.vocab)
        .sort((a, b) => a.term.localeCompare(b.term))
        .map((v) => [v.term, v.meaning, v.example, v.status, v.stage, formatDateBR(v.due), v.correct, v.wrong, formatDateBR(v.firstSeen), formatDateBR(v.lastSeen)]),
    ];
    download(`emma-vocabulario-${stamp}.csv`, toCsv(rows), "text/csv;charset=utf-8");
  };

  const exportErrorsCsv = () => {
    const rows: unknown[][] = [
      ["O que disse", "Forma correta", "Mais natural", "Nota", "Ocorrências", "Primeira vez", "Última vez"],
      ...topErrors(state, 10000).map((e) => [e.said, e.correct, e.natural, e.note, e.count, formatDateBR(e.firstAt), formatDateBR(e.lastAt)]),
    ];
    download(`emma-erros-${stamp}.csv`, toCsv(rows), "text/csv;charset=utf-8");
  };

  const exportSessionsCsv = () => {
    const rows: unknown[][] = [
      ["Data", "Hora", "Tema", "Resumo", "Próximo passo", "Minutos"],
      ...state.sessions.map((s) => [formatDateBR(s.date), s.time, s.topic, s.summary, s.next, s.minutes || ""]),
    ];
    download(`emma-sessoes-${stamp}.csv`, toCsv(rows), "text/csv;charset=utf-8");
  };

  const exportJson = () => {
    const backup = {
      app: "emma-english-mastery-2027",
      exportedAt: new Date().toISOString(),
      progress: state,
      chat: loadChat(),
      archive: loadArchive(),
    };
    download(`emma-backup-${stamp}.json`, JSON.stringify(backup, null, 2), "application/json");
  };

  const importJson = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as { progress?: unknown; chat?: unknown };
      const source = data.progress ?? data;
      const imported = normalizeState(source);
      if (!imported.startedAt && !Object.keys(imported.vocab).length && !imported.sessions.length) {
        throw new Error("vazio");
      }
      if (!window.confirm("Substituir o progresso atual por este backup? Esta ação não pode ser desfeita.")) return;
      imported.updatedAt = new Date().toISOString();
      persistProgress(imported);
      if (Array.isArray(data.chat)) saveChat(data.chat);
      setState(imported);
      setNotice("Backup importado com sucesso.");
    } catch {
      setNotice("Não consegui ler este arquivo. Use um backup JSON exportado pelo app.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const assessed = COMPETENCIES.filter((c) => scores[c]);
  const notAssessed = COMPETENCIES.filter((c) => !scores[c]);
  const lastLevel = state.levelHistory[state.levelHistory.length - 1];

  return (
    <div className="dash-page">
      <AppHeader current="dashboard" />

      <main className="dash">
        {notice && (
          <div className="notice" role="status" onClick={() => setNotice(null)}>
            {notice}
          </div>
        )}

        <section className="stats">
          <div className="card level-card">
            <span className="label">Nível atual</span>
            <span className="level">{state.level ?? "—"}</span>
            <span className="muted small">
              {state.level
                ? lastLevel
                  ? `estimado em ${formatDateBR(lastLevel.date)}`
                  : "estimativa da Emma"
                : state.diagnosticDone
                  ? "diagnóstico concluído"
                  : "faça o diagnóstico"}
            </span>
          </div>
          <div className="card stat">
            <span className="num">{state.studyDays.length}</span>
            <span className="label">dias de estudo</span>
          </div>
          <div className="card stat">
            <span className="num">{Math.round(state.totalMinutes)}</span>
            <span className="label">minutos totais</span>
          </div>
          <div className="card stat">
            <span className="num">{streak}</span>
            <span className="label">dias seguidos</span>
          </div>
        </section>

        <section className="card">
          <h2>Competências</h2>
          {!ready ? null : (
            <div className="bars">
              {assessed.map((c) => {
                const s = scores[c];
                const hist = state.scores[c];
                const prev = hist.length > 1 ? hist[hist.length - 2].value : null;
                const delta = prev === null ? null : s.value - prev;
                return (
                  <div className="bar-row" key={c}>
                    <div className="bar-head">
                      <span>{COMPETENCY_LABELS[c]}</span>
                      <span className="bar-val">
                        {s.value}/10
                        {delta !== null && delta !== 0 && (
                          <em className={delta > 0 ? "up" : "down"}>
                            {delta > 0 ? " ▲" : " ▼"}
                            {Math.abs(delta)}
                          </em>
                        )}
                      </span>
                    </div>
                    <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={10} aria-valuenow={s.value} aria-label={c}>
                      <div className="bar-fill" style={{ width: `${s.value * 10}%` }} />
                    </div>
                  </div>
                );
              })}
              {notAssessed.map((c) => (
                <div className="bar-row pending" key={c}>
                  <div className="bar-head">
                    <span>{COMPETENCY_LABELS[c]}</span>
                    <span className="muted small">ainda não avaliada</span>
                  </div>
                  <div className="bar bar-empty" />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="section-head">
            <h2>Revisões de hoje</h2>
            <button className="btn-primary small" onClick={reviewNow}>
              Revisar agora
            </button>
          </div>
          {due.length ? (
            <ul className="due-list">
              {due.map((v) => (
                <li key={v.term}>
                  <strong>{v.term}</strong>
                  {v.meaning && <span className="muted"> — {v.meaning}</span>}
                  <span className={`badge ${STATUS_CLASS[v.status]}`}>{v.status}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nenhuma revisão vencida hoje. 🎉</p>
          )}
        </section>

        <section className="card">
          <h2>Vocabulário ({Object.keys(state.vocab).length})</h2>
          <div className="filters">
            {(["Todos", ...VOCAB_STATUSES] as const).map((s) => (
              <button key={s} className={`chip ${filter === s ? "on" : ""}`} onClick={() => setFilter(s)}>
                {s}
                <span className="count">{s === "Todos" ? Object.keys(state.vocab).length : statusCounts[s] ?? 0}</span>
              </button>
            ))}
          </div>
          <input
            className="search"
            type="search"
            placeholder="Buscar termo ou significado…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {vocabList.length ? (
            <ul className="vocab-list">
              {vocabList.map((v) => (
                <li key={v.term}>
                  <div className="vocab-top">
                    <strong>{v.term}</strong>
                    <span className={`badge ${STATUS_CLASS[v.status]}`}>{v.status}</span>
                  </div>
                  {v.meaning && <div>{v.meaning}</div>}
                  {v.example && <div className="muted small example">“{v.example}”</div>}
                  <div className="muted tiny">
                    Próxima revisão: {formatDateBR(v.due)} · {v.correct} acerto(s) · {v.wrong} erro(s)
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nada por aqui ainda.</p>
          )}
        </section>

        <section className="card">
          <h2>Erros recorrentes</h2>
          {errors.length ? (
            <ul className="error-list">
              {errors.map((e) => (
                <li key={e.correct}>
                  <div className="err-flow">
                    <span className="said">{e.said || "—"}</span>
                    <span className="arrow">→</span>
                    <span className="correct">{e.correct}</span>
                    {e.natural && (
                      <>
                        <span className="arrow">→</span>
                        <span className="natural">{e.natural}</span>
                      </>
                    )}
                  </div>
                  <div className="muted tiny">
                    {e.count}x · última em {formatDateBR(e.lastAt)}
                    {e.note && ` · ${e.note}`}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nenhum erro registrado ainda.</p>
          )}
        </section>

        <section className="card">
          <h2>Sessões</h2>
          {state.sessions.length ? (
            <ul className="session-list">
              {[...state.sessions].reverse().map((s, i) => (
                <li key={`${s.at}-${i}`}>
                  <div className="session-top">
                    <strong>{s.topic || "Sessão"}</strong>
                    <span className="muted tiny">
                      {formatDateBR(s.date)} {s.time}
                      {s.minutes ? ` · ${s.minutes} min` : ""}
                    </span>
                  </div>
                  {s.summary && <p>{s.summary}</p>}
                  {s.next && <p className="muted small">Próximo passo: {s.next}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nenhuma sessão registrada ainda.</p>
          )}
        </section>

        <section className="card">
          <h2>Exportar e backup</h2>
          <p className="muted small">CSV abre direto no Excel ou no Google Planilhas. O backup JSON guarda tudo (progresso e conversas).</p>
          <div className="btn-group">
            <button className="btn-ghost" onClick={exportVocabCsv}>CSV · Vocabulário</button>
            <button className="btn-ghost" onClick={exportErrorsCsv}>CSV · Erros</button>
            <button className="btn-ghost" onClick={exportSessionsCsv}>CSV · Sessões</button>
          </div>
          <div className="btn-group">
            <button className="btn-ghost" onClick={exportJson}>Exportar backup JSON</button>
            <button className="btn-ghost" onClick={() => fileRef.current?.click()}>Importar backup JSON</button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importJson(f);
              }}
            />
          </div>
          {state.startedAt && (
            <p className="muted tiny">
              Início: {formatDateBR(dateKey(new Date(state.startedAt)))}
              {state.lastSessionAt && ` · Última atividade: ${formatDateBR(dateKey(new Date(state.lastSessionAt)))}`}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
