import { apiGuard } from "@/lib/auth";
import { loadRemote, redisEnabled, saveRemote } from "@/lib/store";
import { normalizeState } from "@/lib/progress";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await apiGuard();
  if (denied) return denied;
  if (!redisEnabled()) return Response.json({ enabled: false });
  try {
    const state = await loadRemote();
    return Response.json({ enabled: true, state });
  } catch {
    return Response.json({ enabled: true, error: "Falha ao ler o progresso salvo." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const denied = await apiGuard();
  if (denied) return denied;
  if (!redisEnabled()) return Response.json({ enabled: false });
  try {
    const body = (await req.json()) as { state?: unknown };
    const state = normalizeState(body.state);
    const text = JSON.stringify(state);
    if (text.length > 900_000) {
      return Response.json({ error: "Progresso grande demais." }, { status: 413 });
    }
    await saveRemote(state);
    return Response.json({ enabled: true, ok: true });
  } catch {
    return Response.json({ enabled: true, error: "Falha ao salvar o progresso." }, { status: 502 });
  }
}
