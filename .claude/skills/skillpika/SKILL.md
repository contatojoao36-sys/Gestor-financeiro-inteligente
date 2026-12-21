---
name: skillpika
description: SKILLPIKA — método completo para criar sites editoriais com escultura 3D fatiada animada pela rolagem (Next.js + React Three Fiber + GSAP ScrollTrigger), a partir de uma imagem de referência, e publicar na Vercel. Use quando o usuário pedir "SKILLPIKA", um site no estilo SOMA, uma landing page com objeto 3D em camadas/fatias, ou um site editorial com tipografia grande e motion por rolagem.
---

# SKILLPIKA

Pacote reunido no projeto SOMA — estética autoral. Contém as skills de apoio (em `references/`), o prompt
original (`references/prompt-soma.md`), o gerador de modelo fatiado (`scripts/build-head-model.mjs`) e um
roteiro de testes (`scripts/e2e-template.mjs`). A implementação de referência está em `soma/` neste repositório.

## Skills de apoio (leia antes de começar)

| Arquivo | Quando ler |
| --- | --- |
| `references/frontend-design.md` | Plano de design, tipografia, revisão crítica com capturas |
| `references/gsap-core.md`, `gsap-timeline.md` | Tweens e a sequência de entrada |
| `references/gsap-scrolltrigger.md` | Contador por capítulo, progresso contínuo da rolagem |
| `references/gsap-react.md` | `useGSAP` com `scope`, `contextSafe`, nada de GSAP no SSR |
| `references/gsap-performance.md` | `quickTo` para o ponteiro, só transform/opacity |
| `references/webapp-testing.md` | Verificação com Playwright |

Fontes oficiais: `anthropics/skills` (frontend-design, webapp-testing) e `greensock/gsap-skills`.

## Fluxo

1. **Inspecione o projeto.** Se for um repositório com outra finalidade, crie o site numa pasta própria
   (`<nome>/`) para não mexer no app existente. Em Next.js recente, leia `node_modules/next/dist/docs/`
   (ex.: `app/guides/lazy-loading.md`) antes de codar.
2. **Pilha:** Next.js (App Router) + React + TypeScript + Tailwind 4 (`@theme` no CSS) + three + @react-three/fiber
   + @react-three/drei + gsap + @gsap/react + lucide-react. Fontes por **Fontsource** (`@fontsource-variable/...`),
   que não depende de acesso ao Google Fonts no build. Use TypeScript 5 (não a 7).
3. **Configuração editável** em `src/config/site.ts`; WhatsApp em `NEXT_PUBLIC_WHATSAPP_NUMBER`; campos vazios
   não aparecem. Nunca invente telefone, credenciais, depoimentos ou resultados.
4. **Arquitetura do 3D**
   - Palco `position: fixed` atrás do conteúdo (`pointer-events: none`), carregado com
     `next/dynamic(..., { ssr: false })` dentro de um componente cliente.
   - Imagem estática (`<picture>` desktop/celular) visível até a cena avisar que está pronta; error boundary
     e checagem de WebGL mantêm a imagem se algo falhar; `?static` força o fallback para testes.
   - Ponte DOM → cena: objeto mutável (`sceneState`: `story`, `intro`, `pointerX/Y`, `reducedMotion`) lido no
     `useFrame`, sem re-render do React.
   - `story` contínuo de 0 a 3: um ScrollTrigger com `scrub` por capítulo (de `top bottom` a `top 25%`). O
     contador usa outro ScrollTrigger por seção (`top 55%` → `bottom 55%`, `onToggle`).
   - Uma pose por capítulo para cada fatia (`poseFor(capitulo, f, ...)`) e um giro do conjunto por capítulo;
     interpole com smoothstep. Ex.: 0 = leque aberto, 1 = reconstruída, 2 = explodida em profundidade
     (giro lateral grande para ver os cortes), 3 = meio aberta e menor.
   - Celular: menos abertura do leque (`spread`), escultura no alto, e no resto da página o palco fica com
     opacidade baixa para garantir a leitura.
5. **Modelo fatiado**
   - Sem o modelo esculpido (o Sketchfab exige login), gere um provisório com `scripts/build-head-model.mjs`:
     curva de perfil → 11 extrusões, com nariz e lábios sumindo fora do plano médio.
   - **Fatie só meia cabeça**, com a fatia do plano médio (o perfil) mais perto da câmera. Fatiando a cabeça
     inteira, a fatia externa (só crânio) esconde o perfil na vista lateral.
   - Exporte com `root.updateMatrixWorld(true)` antes do `GLTFExporter` (no Node, precisa de polyfill de
     `FileReader`).
   - Malha com 2 materiais vira um **Group** com 2 malhas ao carregar: anime o nó `slice_XX`, não a malha.
     Identifique os materiais pelo nome e dê os mesmos nomes aos materiais substitutos, senão o StrictMode
     reaplica a cerâmica em tudo.
   - Documente em `docs/ASSETS.md` o asset pendente, os passos no Blender e o crédito CC BY exigido.
6. **Iluminação/material:** HDRI Brown Photostudio 02 e White Plaster 02 (Poly Haven, CC0, 1k).
   Chave quente da direita, preenchimento frontal suave e contraluz terracota; `ContactShadows` sob a peça.
7. **Acessibilidade:** link para pular, `:focus-visible` na cor de destaque, alvos de 44 px ou mais, canvas
   `aria-hidden`, e no `prefers-reduced-motion` nada de entrada nem inclinação (poses por capítulo arredondadas).
8. **Revisão visual.** Capture com Playwright (`--use-angle=swiftshader --enable-unsafe-swiftshader` para WebGL
   sem GPU) no desktop 1536×864 e no celular 390×844, compare com a referência e itere.
9. **Testes:** adapte `scripts/e2e-template.mjs` (modelo 200, âncoras, contador, agendamento, Tab/foco,
   console limpo, movimento reduzido, `?static`, celular sem rolagem horizontal).
10. **Imagens estáticas:** capture só o canvas (esconda o DOM, `omitBackground: true`) e converta para WebP
    com Pillow.
11. **Publicação na Vercel:** faça o deploy da pasta do site e passe o link. Explique como definir
    `NEXT_PUBLIC_WHATSAPP_NUMBER` nas variáveis do projeto e refazer o deploy.

## Direção visual (SOMA)

Areia #E8D6C4 · marrom profundo #2C180E · vermelho queimado #B72D0C · terracota #B8653A.
Bodoni Moda com `opsz` baixo (~14–36) e peso 500 nos títulos (o `opsz` alto fica fino demais), tracking
negativo; Manrope na interface; IBM Plex Mono nos indicadores. Título em três linhas com a última palavra
deslocada e maior, e o ponto final na cor de destaque. Divisórias de 1px, muito respiro e assimetria.
