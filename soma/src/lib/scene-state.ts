/**
 * Estado compartilhado entre o DOM (GSAP/ScrollTrigger) e a cena 3D.
 * Mutável e fora do React de propósito: a cena lê a cada frame sem re-render.
 */
export const sceneState = {
  /** Progresso contínuo pelos capítulos: 0 = Apresentação … 3 = Contato. */
  story: 0,
  /** 0 → 1: chegada das peças na entrada. */
  intro: 0,
  /** Ponteiro normalizado (-1 … 1). */
  pointerX: 0,
  pointerY: 0,
  reducedMotion: false,
};
