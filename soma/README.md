# SOMA — estética autoral

Site de uma página em quatro capítulos (Apresentação, Abordagem, Cuidados, Sua experiência e contato) com
escultura 3D fatiada que se abre, se reconstrói e revela os cortes conforme a rolagem.

**Tecnologia:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Three.js, React Three Fiber,
Drei, GSAP + ScrollTrigger (`@gsap/react`), Lucide.

## Rodar

```bash
npm install
cp .env.example .env.local   # defina o WhatsApp
npm run dev                  # http://localhost:3000
npm run build && npm start   # produção
```

## Editar conteúdo

Tudo fica em **`src/config/site.ts`**: nome da profissional, telefone, horários, endereço, Instagram, e-mail
e a lista de serviços faciais e corporais. Campos vazios não aparecem no site.

> Os serviços que estão lá são **categorias genéricas de exemplo**. Troque pelos procedimentos reais antes
> de divulgar.

## WhatsApp

O número vem da variável de ambiente `NEXT_PUBLIC_WHATSAPP_NUMBER` (só dígitos: 55 + DDD + número).

- **Local:** em `.env.local`, `NEXT_PUBLIC_WHATSAPP_NUMBER=5511999998888`.
- **Vercel:** Project → Settings → Environment Variables → adicione a variável e faça um novo deploy
  (o valor entra no build).

Sem número, os botões "Agendar avaliação" levam à seção de contato.

## Estrutura

```
src/app/                  layout, estilos globais (tokens de cor e tipografia)
src/components/soma-site.tsx        página, capítulos, GSAP/ScrollTrigger
src/components/sculpture-stage.tsx  palco fixo, fallback estático, detecção de WebGL
src/components/sculpture-scene.tsx  cena R3F, materiais, poses por capítulo
src/config/site.ts        dados editáveis
src/lib/scene-state.ts    ponte rolagem/ponteiro → cena 3D
scripts/build-head-model.mjs        gera o GLB provisório
tests/e2e.mjs             verificações com Playwright
docs/ASSETS.md            assets, licenças e o modelo 3D pendente
docs/screenshots/         capturas desktop e celular
```

## Acessibilidade e desempenho

- Texto e botões em HTML; o canvas é decorativo (`aria-hidden`).
- Link "Pular para o conteúdo", foco visível, alvos de toque com 48 px.
- `prefers-reduced-motion`: sem entrada animada, sem inclinação pelo ponteiro, a escultura troca de
  composição por capítulo sem transição contínua.
- 3D carregado só no cliente (`next/dynamic` com `ssr: false`), DPR limitado a 1,75, texturas 1k,
  renderização pausada com a aba oculta. Imagem estática enquanto carrega ou sem WebGL.

## Testes

```bash
npm run build && npm start &
node tests/e2e.mjs            # ou NODE_PATH=$(npm root -g) node tests/e2e.mjs
```

Verifica: carregamento do modelo, título, âncoras do menu, contador por capítulo, link de agendamento,
foco por teclado, console sem erros, movimento reduzido, fallback sem WebGL, barra fixa e ausência de
rolagem horizontal no celular.
