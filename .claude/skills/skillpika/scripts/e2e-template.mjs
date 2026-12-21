/**
 * Verificações de navegação, agendamento, 3D, movimento reduzido e celular.
 * Uso: npm run build && npm start (porta 3000), depois `node tests/e2e.mjs [url]`.
 * Requer Playwright + Chromium disponíveis no ambiente.
 */
import { createRequire } from "node:module";

// Usa o Playwright do projeto ou o global (NODE_PATH=$(npm root -g)).
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failures++;
};

const browser = await chromium.launch({ args: ARGS });

// Desktop
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const glb = page.waitForResponse((r) => r.url().endsWith("/models/soma-head-sliced.glb"));
  await page.goto(BASE, { waitUntil: "networkidle" });
  check((await glb).status() === 200, "modelo GLB carregado (200)");
  await page.waitForSelector('.stage[data-ready="true"]', { timeout: 20000 });
  check(true, "cena 3D pronta (fallback estático substituído)");
  check((await page.locator("h1").innerText()).replace(/\s+/g, " ").trim() === "O cuidado tem a sua forma.", "título principal");
  check(await page.getByText("01 / 04").first().isVisible(), "contador 01 / 04 no início");

  for (const [label, id, n] of [["Abordagem", "abordagem", "02"], ["Cuidados", "cuidados", "03"], ["Contato", "contato", "04"]]) {
    await page.locator(".nav").getByRole("link", { name: label }).click();
    await page.waitForTimeout(1200);
    const top = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top);
    check(Math.abs(top) < 120, `âncora #${id} rola até a seção (top=${Math.round(top)})`);
    check(await page.locator(".chapter-counter").innerText().then((t) => t.startsWith(`${n} / 04`)), `contador mostra ${n} / 04`);
  }

  const href = await page.locator(".header .btn").getAttribute("href");
  check(href === "#contato" || /^https:\/\/wa\.me\/\d+/.test(href ?? ""), `botão Agendar avaliação aponta para ${href}`);

  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  check(await page.evaluate(() => document.activeElement?.classList.contains("skip-link")), "Tab: primeiro foco no link Pular para o conteúdo");
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  check(outline !== "none", "foco visível nos links");
  check(errors.length === 0, `sem erros no console${errors.length ? ": " + errors.join(" | ") : ""}`);
  await page.close();
}

// Movimento reduzido
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  const opacity = await page.locator(".hero__line--1").evaluate((el) => getComputedStyle(el).opacity);
  check(opacity === "1", "movimento reduzido: título visível sem animação de entrada");
  await ctx.close();
}

// Sem WebGL → imagem estática
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}/?static`, { waitUntil: "networkidle" });
  check((await page.locator("canvas").count()) === 0, "sem WebGL: nenhum canvas");
  const img = page.locator(".stage__fallback");
  check(await img.evaluate((el) => el.complete && el.naturalWidth > 0), "sem WebGL: imagem estática exibida");
  await page.close();
}

// Celular
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  const bar = page.locator(".mobile-bar .btn");
  check(await bar.isVisible(), "celular: botão de agendamento fixo visível");
  const box = await bar.boundingBox();
  check(box && box.height >= 44, `celular: alvo de toque confortável (${box?.height}px)`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, "celular: sem rolagem horizontal");
  await ctx.close();
}

await browser.close();
console.log(failures ? `\n${failures} falha(s)` : "\nTudo certo.");
process.exit(failures ? 1 : 0);
