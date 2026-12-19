// Gera o bloco dinâmico <contexto_do_aluno> enviado a cada chamada.
import {
  COMPETENCIES,
  TIMEZONE,
  dateKey,
  daysBetween,
  dueVocab,
  formatDateBR,
  latestScores,
  topErrors,
  currentStreak,
  type ProgressState,
} from "./progress";

const THEMES: Record<number, string> = {
  0: "conversa livre e revisão semanal",
  1: "negócios e estratégia",
  2: "vida cotidiana, família e viagens",
  3: "IA e tecnologia",
  4: "vendas, marketing e negociação",
  5: "filosofia, psicologia e desenvolvimento humano",
  6: "liderança, cultura e mentalidade",
};

function phaseFor(year: number, month: number): string {
  if (year < 2027) {
    return "Pré-início: o plano anual começa em janeiro de 2027. Use a Fase 1 (Foundation) como referência.";
  }
  if (year > 2027) return "Plano 2027 concluído: foco em manutenção e superação (C1).";
  if (month <= 3) return "Fase 1, Foundation (jan–mar)";
  if (month <= 6) return "Fase 2, Communication (abr–jun)";
  if (month <= 9) return "Fase 3, Expansion (jul–set)";
  return "Fase 4, Mastery (out–dez)";
}

export function buildContext(state: ProgressState, voiceMode: boolean, now = new Date()): string {
  const today = dateKey(now);
  const [y, m] = today.split("-").map(Number);
  const weekdayName = new Intl.DateTimeFormat("pt-BR", { timeZone: TIMEZONE, weekday: "long" }).format(now);
  const weekdayIdx = new Date(`${today}T12:00:00Z`).getUTCDay();
  const time = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  const lines: string[] = [];
  lines.push("<contexto_do_aluno>");
  lines.push(`Data: ${weekdayName}, ${formatDateBR(today)}, ${time} (horário de Brasília)`);
  lines.push(`Tema do dia: ${THEMES[weekdayIdx]}`);
  lines.push(`Fase do plano: ${phaseFor(y, m)}`);
  lines.push("");
  lines.push(`Nível estimado: ${state.level ?? "ainda não avaliado"}`);
  lines.push(`Diagnóstico: ${state.diagnosticDone ? "concluído" : "NÃO concluído"}`);

  const scores = latestScores(state);
  const scored = COMPETENCIES.filter((c) => scores[c]);
  const extra = Object.keys(scores).filter((k) => !(COMPETENCIES as readonly string[]).includes(k));
  if (scored.length || extra.length) {
    lines.push("Últimas notas (0–10):");
    for (const c of [...scored, ...extra]) {
      const s = scores[c];
      const hist = state.scores[c];
      const prev = hist.length > 1 ? ` (anterior: ${hist[hist.length - 2].value})` : "";
      lines.push(`- ${c}: ${s.value} em ${formatDateBR(s.date)}${prev}`);
    }
  } else {
    lines.push("Últimas notas: nenhuma competência avaliada ainda.");
  }

  const due = dueVocab(state, today).slice(0, 15);
  lines.push("");
  if (due.length) {
    lines.push(`Revisões vencidas (${dueVocab(state, today).length} no total; até 15 abaixo):`);
    for (const v of due) lines.push(`- ${v.term} — ${v.status}${v.meaning ? ` (${v.meaning})` : ""}`);
  } else {
    lines.push("Revisões vencidas: nenhuma.");
  }

  const errs = topErrors(state, 8);
  lines.push("");
  if (errs.length) {
    lines.push("Erros mais recorrentes:");
    for (const e of errs) {
      lines.push(
        `- (${e.count}x, último ${formatDateBR(e.lastAt)}) disse "${e.said}" → correto "${e.correct}"${
          e.natural ? ` → natural "${e.natural}"` : ""
        }${e.note ? ` [${e.note}]` : ""}`,
      );
    }
  } else {
    lines.push("Erros recorrentes: nenhum registrado.");
  }

  const sessions = state.sessions.slice(-5);
  lines.push("");
  if (sessions.length) {
    lines.push("Últimas sessões:");
    for (const s of sessions) {
      lines.push(
        `- ${formatDateBR(s.date)} ${s.time}${s.topic ? ` — ${s.topic}` : ""}: ${s.summary || "(sem resumo)"}${
          s.next ? ` | Próximo passo: ${s.next}` : ""
        }`,
      );
    }
  } else {
    lines.push("Últimas sessões: nenhuma registrada.");
  }

  lines.push("");
  lines.push(`Total de minutos estudados: ${Math.round(state.totalMinutes)}`);
  if (state.startedAt) {
    lines.push(`Dias desde o início: ${daysBetween(dateKey(new Date(state.startedAt)), today)}`);
  } else {
    lines.push("Dias desde o início: primeiro contato.");
  }
  if (state.lastSessionAt) {
    lines.push(`Dias desde a última sessão: ${daysBetween(dateKey(new Date(state.lastSessionAt)), today)}`);
  }
  lines.push(`Dias de estudo: ${state.studyDays.length} | Sequência atual: ${currentStreak(state, today)} dia(s)`);
  lines.push(`Itens de vocabulário registrados: ${Object.keys(state.vocab).length}`);
  lines.push("");
  lines.push(`Modo voz: ${voiceMode ? "LIGADO (respostas serão lidas em voz alta)" : "desligado"}`);
  lines.push("</contexto_do_aluno>");
  return lines.join("\n");
}
