# Emma · English Mastery 2027

Professora particular de inglês que roda na API do Claude (Anthropic), feita para um único aluno.
Funciona no celular e no computador, com voz, memória de progresso e painel de evolução.

**O que você vai precisar (tudo gratuito para criar, exceto o crédito da API):**

- Uma conta na **Anthropic** (para a chave da API), com algum crédito.
- Uma conta no **GitHub** (onde o código fica guardado).
- Uma conta na **Vercel** (onde o site fica no ar). Dá para entrar na Vercel com a conta do GitHub.

---

## 1. Criar a chave da API da Anthropic

1. Acesse **https://console.anthropic.com** e crie uma conta (ou entre).
2. Vá em **Billing** (Faturamento) e adicione crédito (por exemplo, US$ 10 para começar). Sem crédito a Emma não responde.
3. Vá em **API Keys** → **Create Key**. Dê um nome, por exemplo `emma`.
4. Copie a chave (começa com `sk-ant-...`) e guarde num lugar seguro. **Ela só aparece uma vez.**
   Nunca mostre essa chave a ninguém nem a coloque dentro do código.

## 2. Subir o projeto no GitHub

Se o código já está num repositório seu no GitHub, pule esta etapa.

**Pelo site (mais simples):**

1. Entre em **https://github.com** → botão **New** (novo repositório).
2. Nome: `emma-english`. Marque **Private** (privado). Clique em **Create repository**.
3. Na página do repositório, clique em **uploading an existing file** e arraste **todo o conteúdo desta pasta**
   (menos as pastas `node_modules` e `.next`, se existirem). Clique em **Commit changes**.

**Pelo terminal (se você já usa git):**

```bash
cd emma-english
git init
git add .
git commit -m "Emma English Mastery 2027"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/emma-english.git
git push -u origin main
```

> Se o app estiver numa **subpasta** de outro repositório (por exemplo `emma-english/`),
> tudo bem: na Vercel você indica essa subpasta como "Root Directory" (veja abaixo).

## 3. Publicar na Vercel

1. Entre em **https://vercel.com** com sua conta do GitHub.
2. Clique em **Add New… → Project** e escolha o repositório.
3. **Root Directory**: se o app estiver numa subpasta, clique em **Edit** e escolha `emma-english`.
   O "Framework Preset" deve aparecer como **Next.js** sozinho.
4. Abra **Environment Variables** e adicione:

   | Nome | Valor |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | a chave `sk-ant-...` do passo 1 |
   | `APP_PASSWORD` | a senha que você vai digitar para entrar no app |
   | `AUTH_SECRET` | um texto longo e aleatório (veja abaixo) |
   | `ANTHROPIC_MODEL` | *(opcional)* deixe em branco para usar `claude-sonnet-5-5` |

   Para gerar o `AUTH_SECRET`, use um gerador de senhas e crie algo com **40 caracteres ou mais**
   (ou, no terminal: `openssl rand -hex 32`). Ele nunca precisa ser digitado: só fica guardado na Vercel.

5. Clique em **Deploy**. Em 1 ou 2 minutos aparece o endereço do site (algo como `emma-english.vercel.app`).
6. Abra o endereço, digite a senha e clique em **Começar**.

> Mudou alguma variável depois? Vá em **Deployments → ⋯ → Redeploy** para ela valer.
>
> Trocar a `APP_PASSWORD` ou o `AUTH_SECRET` desconecta todos os aparelhos (é preciso entrar de novo).

## 4. (Opcional) Sincronizar celular e computador

Sem esta etapa o progresso fica salvo **no navegador** de cada aparelho. Para usar o mesmo progresso
no celular e no computador:

1. Na Vercel, abra o projeto → aba **Storage** → **Create Database** (ou **Connect Store**).
2. Escolha **Upstash for Redis** (plano gratuito) e conecte ao projeto.
3. A Vercel cria sozinha as variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN`.
4. Faça um **Redeploy**.

Pronto: o progresso passa a ser salvo também no servidor. Ao abrir o app, ele usa a versão mais recente.
As conversas continuam só no aparelho (o progresso, que é o que importa, é sincronizado).

Dica: de vez em quando, exporte um **backup JSON** no painel de Progresso.

## 5. Colocar o app na tela inicial do celular

- **iPhone (Safari):** abra o site → botão **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início**.
- **Android (Chrome):** abra o site → menu **⋮** → **Adicionar à tela inicial** (ou **Instalar app**).

O app abre em tela cheia, como um aplicativo.

**Sobre a voz:** o microfone funciona no **Chrome** (Android e computador) e no **Safari** (iPhone).
Na primeira vez, permita o acesso ao microfone. Toque no 🎤 para começar a falar e toque de novo
para enviar: o app não corta você no meio da frase. O seletor **EN/PT** troca o idioma do microfone.

## 6. Quanto custa

Você paga só o uso da API da Anthropic (a Vercel e o Upstash têm plano gratuito suficiente).

Com o modelo padrão (`claude-sonnet-5-5`, US$ 2 por milhão de tokens de entrada e US$ 10 por milhão de
saída), e com o cache de prompt ligado, cada troca de mensagens custa em média **US$ 0,01 a US$ 0,03**
(aumenta um pouco à medida que a conversa cresce). Na prática:

- Aula de 15 minutos: cerca de **US$ 0,10 a US$ 0,30**
- Aula de 60 a 90 minutos: cerca de **US$ 0,40 a US$ 1,20**
- Um mês estudando todo dia: cerca de **US$ 15 a US$ 35**

São estimativas: o valor real aparece em **console.anthropic.com → Usage**.
Clicar em **Nova sessão** de vez em quando deixa cada mensagem mais barata (o histórico enviado fica menor),
sem perder nada do progresso.

**Colocar um limite de gastos:** no console da Anthropic, vá em **Settings → Limits** (Configurações → Limites)
e defina um limite mensal de gastos (por exemplo US$ 30). Se o limite for atingido, a Emma avisa na tela e
para de responder até o mês seguinte ou até você aumentar o limite. Você também pode desligar a recarga
automática em **Billing** para nunca gastar mais do que o crédito colocado.

---

## Para quem programa

- Next.js (App Router) + TypeScript + CSS puro. SDK oficial `@anthropic-ai/sdk`, com streaming.
- `npm install` e `npm run dev` (copie `.env.example` para `.env.local` e preencha).
- Estrutura:
  - `app/api/chat/route.ts`: chamada à API (prompt fixo com cache + contexto dinâmico do aluno).
  - `lib/prompt.ts`: prompt da Emma.
  - `lib/progress.ts`: estado, repetição espaçada (1, 3, 7, 14, 30, 60 dias) e leitura do bloco `<progress>`.
  - `lib/context.ts`: bloco `<contexto_do_aluno>` enviado a cada mensagem.
  - `lib/auth.ts`: login por senha (cookie HMAC-SHA256, 30 dias).
  - `lib/store.ts`: sincronização opcional com Upstash Redis (REST, sem SDK).
  - `lib/voice.ts`: reconhecimento e síntese de voz do navegador.
- Com os modelos Claude 5.x, a rota usa `effort: "low"` (respostas rápidas e mais baratas) e o fallback
  automático do servidor (`fallbacks: "default"`) caso uma mensagem seja recusada.
