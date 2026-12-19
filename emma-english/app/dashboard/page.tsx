import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";
import { requireAuth } from "@/lib/auth";

export const metadata: Metadata = { title: "Progresso · Emma" };

export default async function DashboardPage() {
  await requireAuth();
  return <Dashboard />;
}
