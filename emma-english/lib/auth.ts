import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const AUTH_COOKIE = "emma_auth";
export const AUTH_MAX_AGE = 60 * 60 * 24 * 30; // 30 dias

function expectedToken(): string | null {
  const password = process.env.APP_PASSWORD;
  const secret = process.env.AUTH_SECRET;
  if (!password || !secret) return null;
  return createHmac("sha256", secret).update(password).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) {
    // Compara mesmo assim para manter o tempo constante.
    timingSafeEqual(bb, bb);
    return false;
  }
  return timingSafeEqual(ba, bb);
}

export function checkPassword(candidate: string): boolean {
  const password = process.env.APP_PASSWORD;
  if (!password || typeof candidate !== "string") return false;
  const h = (s: string) => createHmac("sha256", "pw").update(s).digest();
  return timingSafeEqual(h(candidate), h(password));
}

export function sessionToken(): string | null {
  return expectedToken();
}

export function isValidToken(token: string | undefined | null): boolean {
  const expected = expectedToken();
  if (!expected || !token) return false;
  return safeEqual(token, expected);
}

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return isValidToken(store.get(AUTH_COOKIE)?.value);
}

/** Para páginas: redireciona para /login se não estiver autenticado. */
export async function requireAuth(): Promise<void> {
  if (!(await isAuthenticated())) redirect("/login");
}

/** Para rotas /api: devolve uma resposta 401 ou null se estiver tudo certo. */
export async function apiGuard(): Promise<Response | null> {
  if (await isAuthenticated()) return null;
  return Response.json({ error: "Não autorizado." }, { status: 401 });
}
