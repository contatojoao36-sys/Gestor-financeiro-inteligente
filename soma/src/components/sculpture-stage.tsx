"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode, useCallback, useEffect, useState } from "react";

const SculptureScene = dynamic(() => import("./sculpture-scene"), { ssr: false });

/** Se o modelo ou o WebGL falharem, a imagem estática continua no lugar. */
class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function hasWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Palco fixo da escultura. A imagem estática fica visível até o 3D estar pronto
 * e permanece como alternativa quando não há WebGL ou o modelo falha.
 */
export function SculptureStage({ dim = false }: { dim?: boolean }) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    // Decisão só no cliente; antes disso, a imagem estática já está na página.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWebgl(hasWebGL() && !new URLSearchParams(location.search).has("static"));
  }, []);

  return (
    <div className="stage" aria-hidden data-ready={ready ? "true" : "false"} data-dim={dim ? "true" : "false"}>
      <picture>
        <source media="(max-width: 767px)" srcSet="/images/soma-sculpture-mobile.webp" />
        <img
          className="stage__fallback"
          src="/images/soma-sculpture.webp"
          alt=""
          fetchPriority="high"
          style={{ opacity: ready ? 0 : 1 }}
        />
      </picture>
      {webgl && (
        <div className="stage__canvas" style={{ opacity: ready ? 1 : 0 }}>
          <SceneBoundary onError={() => setReady(false)}>
            <SculptureScene onReady={onReady} />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}
