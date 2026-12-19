import { cookies } from "next/headers";
import { AUTH_COOKIE, AUTH_MAX_AGE, checkPassword, sessionToken } from "@/lib/auth";

export async function POST(req: Request) {
  let password = "";
  try {
    const body = (await req.json()) as { password?: unknown };
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const token = sessionToken();
  if (!token) {
    return Response.json(
      { error: "O app ainda não foi configurado (faltam APP_PASSWORD e AUTH_SECRET)." },
      { status: 500 },
    );
  }
  if (!checkPassword(password)) {
    // Pequeno atraso para dificultar tentativas em sequência.
    await new Promise((r) => setTimeout(r, 600));
    return Response.json({ error: "Senha incorreta." }, { status: 401 });
  }

  const store = await cookies();
  store.set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_MAX_AGE,
  });
  return Response.json({ ok: true });
}
