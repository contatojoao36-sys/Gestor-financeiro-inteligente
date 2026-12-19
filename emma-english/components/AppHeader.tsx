"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { applyTheme, loadTheme, type Theme } from "@/lib/clientStore";

const NEXT_THEME: Record<Theme, Theme> = { auto: "dark", dark: "light", light: "auto" };
const THEME_ICON: Record<Theme, string> = { auto: "🌓", dark: "🌙", light: "☀️" };
const THEME_LABEL: Record<Theme, string> = { auto: "Tema automático", dark: "Tema escuro", light: "Tema claro" };

export default function AppHeader({ current, children }: { current: "chat" | "dashboard"; children?: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("auto");

  useEffect(() => {
    const t = loadTheme();
    setTheme(t);
    applyTheme(t);
  }, []);

  const cycleTheme = () => {
    const t = NEXT_THEME[theme];
    setTheme(t);
    applyTheme(t);
  };

  const logout = async () => {
    if (!window.confirm("Sair do app neste aparelho?")) return;
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  };

  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden>
          E
        </span>
        <span className="brand-text">
          <strong>Emma</strong>
          <small>English Mastery 2027</small>
        </span>
      </div>
      <nav className="header-actions">
        <Link href="/" className={`nav-link ${current === "chat" ? "active" : ""}`}>
          Aula
        </Link>
        <Link href="/dashboard" className={`nav-link ${current === "dashboard" ? "active" : ""}`}>
          Progresso
        </Link>
        {children}
        <button className="icon-btn small" onClick={cycleTheme} title={THEME_LABEL[theme]} aria-label={THEME_LABEL[theme]}>
          {THEME_ICON[theme]}
        </button>
        <button className="btn-ghost small" onClick={logout}>
          Sair
        </button>
      </nav>
    </header>
  );
}
