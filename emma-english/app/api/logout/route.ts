import { cookies } from "next/headers";
import { AUTH_COOKIE, apiGuard } from "@/lib/auth";

export async function POST() {
  const denied = await apiGuard();
  if (denied) return denied;
  const store = await cookies();
  store.delete(AUTH_COOKIE);
  return Response.json({ ok: true });
}
