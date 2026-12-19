import Chat from "@/components/Chat";
import { requireAuth } from "@/lib/auth";

export default async function Home() {
  await requireAuth();
  return <Chat />;
}
