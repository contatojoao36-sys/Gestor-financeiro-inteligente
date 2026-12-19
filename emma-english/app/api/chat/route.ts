import Anthropic from "@anthropic-ai/sdk";
import type { Stream } from "@anthropic-ai/sdk/streaming";
import { apiGuard } from "@/lib/auth";
import { EMMA_PROMPT } from "@/lib/prompt";
import { buildContext } from "@/lib/context";
import { normalizeState, stripProgress } from "@/lib/progress";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const MAX_HISTORY = 40;

// Modelos que aceitam "effort" e o fallback automático do servidor em caso de recusa.
const SUPPORTS_FALLBACK = /^claude-(sonnet-5-5|opus-5-5|opus-5|fable-5)/.test(MODEL);
const SUPPORTS_EFFORT = /^claude-(sonnet|opus|fable|haiku)-5/.test(MODEL);

type IncomingMessage = { role?: unknown; content?: unknown };

function cleanHistory(raw: unknown): Anthropic.Beta.BetaMessageParam[] {
  if (!Array.isArray(raw)) return [];
  const msgs: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of raw as IncomingMessage[]) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
    const content = (m.role === "assistant" ? stripProgress(m.content) : m.content).slice(0, 12000).trim();
    if (!content) continue;
    msgs.push({ role: m.role, content });
  }
  const recent = msgs.slice(-MAX_HISTORY);
  // A conversa precisa começar com o aluno.
  while (recent.length && recent[0].role !== "user") recent.shift();
  return recent;
}

function friendlyError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "A chave da API da Anthropic é inválida ou não foi configurada (ANTHROPIC_API_KEY).";
  }
  if (err instanceof Anthropic.PermissionDeniedError) {
    return "A chave da API não tem permissão para usar este modelo. Confira o console da Anthropic.";
  }
  if (err instanceof Anthropic.NotFoundError) {
    return `O modelo "${MODEL}" não foi encontrado. Confira a variável ANTHROPIC_MODEL.`;
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "Muitas mensagens em pouco tempo (ou limite de gastos atingido). Espere um minuto e tente de novo.";
  }
  if (err instanceof Anthropic.BadRequestError) {
    const msg = String(err.message || "");
    if (/credit|billing|balance/i.test(msg)) {
      return "Os créditos da conta da Anthropic acabaram. Adicione crédito em console.anthropic.com → Billing.";
    }
    return "A Emma não conseguiu processar esta mensagem. Tente reformular ou iniciar uma nova sessão.";
  }
  if (err instanceof Anthropic.InternalServerError || (err instanceof Anthropic.APIError && err.status === 529)) {
    return "Os servidores da Anthropic estão sobrecarregados agora. Tente de novo em instantes.";
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return "Não consegui me conectar à Anthropic. Verifique a internet e tente de novo.";
  }
  return "Algo deu errado ao falar com a Emma. Tente de novo em instantes.";
}

export async function POST(req: Request) {
  const denied = await apiGuard();
  if (denied) return denied;

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "Falta configurar a ANTHROPIC_API_KEY nas variáveis de ambiente." },
      { status: 500 },
    );
  }

  let body: { messages?: unknown; progress?: unknown; voiceMode?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const messages = cleanHistory(body.messages);
  if (!messages.length) {
    return Response.json({ error: "Nenhuma mensagem para enviar." }, { status: 400 });
  }
  const voiceMode = body.voiceMode === true;
  const context = buildContext(normalizeState(body.progress), voiceMode);

  const client = new Anthropic();

  const params: Anthropic.Beta.MessageCreateParamsStreaming = {
    model: MODEL,
    max_tokens: 1500,
    stream: true,
    system: [
      { type: "text", text: EMMA_PROMPT, cache_control: { type: "ephemeral" } },
      { type: "text", text: context },
    ],
    messages,
  };
  if (SUPPORTS_EFFORT) params.output_config = { effort: "low" };
  if (SUPPORTS_FALLBACK) {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }

  let stream: Stream<Anthropic.Beta.BetaRawMessageStreamEvent>;
  try {
    stream = await client.beta.messages.create(params, { signal: req.signal });
  } catch (err) {
    console.error("[chat] erro ao iniciar:", err);
    return Response.json({ error: friendlyError(err) }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      let stopReason: string | null = null;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          } else if (event.type === "message_delta") {
            stopReason = event.delta.stop_reason ?? stopReason;
          }
        }
        if (stopReason === "refusal") {
          controller.enqueue(
            encoder.encode("\n\n_(A Emma não pôde responder a esta mensagem. Tente reformular.)_"),
          );
        } else if (stopReason === "max_tokens") {
          controller.enqueue(encoder.encode("\n\n_(Resposta interrompida por tamanho. Peça: \"continue\".)_"));
        }
      } catch (err) {
        if (!req.signal.aborted) {
          console.error("[chat] erro no streaming:", err);
          controller.enqueue(encoder.encode(`\n\n⚠️ ${friendlyError(err)}`));
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.controller.abort();
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
