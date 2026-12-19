import "server-only";
// Armazenamento opcional no Upstash Redis via REST API (sem SDK).
// Ativo apenas se KV_REST_API_URL e KV_REST_API_TOKEN existirem.

const KEY = "emma:progress:v1";

export function redisEnabled(): boolean {
  return !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

async function command<T>(args: (string | number)[]): Promise<T | null> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash respondeu ${res.status}`);
  const data = (await res.json()) as { result?: T; error?: string };
  if (data.error) throw new Error(data.error);
  return data.result ?? null;
}

export async function loadRemote(): Promise<unknown | null> {
  const raw = await command<string>(["GET", KEY]);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function saveRemote(state: unknown): Promise<void> {
  await command(["SET", KEY, JSON.stringify(state)]);
}
