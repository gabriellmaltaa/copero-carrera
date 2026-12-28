# A Liga Futebol — Simulador de Carreira Online

Simulador gratuito de carreira de jogador de futebol para navegador e celular, publicado em **[https://copero-carrera.vercel.app/](https://copero-carrera.vercel.app/)**.

Crie seu atleta, escolha entre os modos **Intensa**, **Normal** e **Expressa**, tome decisões estratégicas com **roleta de eventos**, desbloqueie **cards raros e lendários**, cumpra os **8 Desafios A Liga** e dispute o **TOP 1 de OVR no ranking global online**.

## Páginas e Guias Publicados

- **Simulador Principal:** [https://copero-carrera.vercel.app/](https://copero-carrera.vercel.app/)
- **Guia Oficial (OVR, Roleta e Cards):** [https://copero-carrera.vercel.app/como-jogar](https://copero-carrera.vercel.app/como-jogar)
- **Sobre o Projeto:** [https://copero-carrera.vercel.app/sobre](https://copero-carrera.vercel.app/sobre)
- **Privacidade e Termos:** [https://copero-carrera.vercel.app/privacidade](https://copero-carrera.vercel.app/privacidade) · [https://copero-carrera.vercel.app/termos](https://copero-carrera.vercel.app/termos)

## Como executar localmente

Pré-requisito: [Node.js](https://nodejs.org/) 18 ou superior.

**Opção 1 — atalho no Windows:** dê dois cliques em `iniciar.cmd`.

**Opção 2 — terminal:**

```bash
npm start
# ou: node server.mjs            (porta padrão 5173)
```

Depois abra <http://127.0.0.1:5173/>.

## O que dá para fazer no jogo

- Escolher idioma (**PT-BR / ES / EN**).
- Escolher a modalidade: **Intensa**, **Normal** (decisões a cada 2 temporadas) ou **Expressa** (decisões a cada 3 temporadas).
- Definir identidade: sobrenome, número da camisa, perna dominante, nacionalidade e posição (PE, CA, PD, ME, MEI, MD, LE, MC, LD, VOL, ZAG, GOL).
- Receber ofertas de clubes, girar a **roleta 3D de 4 segundos** em decisões com probabilidade, desbloquear eventos raros e cards especiais de carreira, acompanhar a **Gazeta da Liga** e salvar seu recorde no **Ranking Online via Supabase** (login por e-mail ou Google).

## O que foi copiado

| Parte | Conteúdo | Arquivos |
| --- | --- | --- |
| Aplicação | `index.html` e os 191 módulos JS + 1 CSS de `/assets/` (inclui o chunk do jogo `CareerSimulatorPage-DFhEL3lF.js`, ~812 KB, com todos os dados de países, clubes, ligas, eventos, textos e regras) | 192 |
| Mídia | escudos/logos de clubes e competições (variantes clara e escura), troféus, bandeiras, imagens de eventos e conquistas, logos de ligas fictícias (Fussball Liga) | 3.084 em `site/media` |
| Arte do jogo | `kit-v2.svg` (camisa), `pitch.svg`, `goal.svg`, imagens de eventos e conquistas | 63 em `site/career-simulator` |
| Fontes | Akt Variable + fontes do Google Fonts usadas pelo site, baixadas e referenciadas localmente | 38 em `site/fonts` |

Total: **3.444 arquivos, ~140 MB** em `site/`.

Ajustes feitos nos arquivos espelhados (feitos por `tools/mirror.mjs`):

- URLs `https://media.copero.com.ar/...` passaram a apontar para `/media/...` (local).
- A base de resolução de mídia (`Vs`) virou `window.location.origin + "/media/"`, para que
  caminhos relativos como `trophies/football/...` continuem funcionando offline.
- Scripts de anúncios, analytics, Google Tag Manager e Cloudflare foram removidos do
  `index.html`; o CSS do app passou a carregar de forma normal.
- Troféus que a própria origem responde **403** (33 arquivos) foram substituídos pelo troféu
  genérico que o jogo já usa como fallback, evitando imagens quebradas.

## Diferenças em relação ao site original

- **Offline:** nenhuma requisição sai da sua máquina. O único pedido externo que o app ainda
  tenta fazer é o script de login do Google (`accounts.google.com/gsi/client`), bloqueado
  naturalmente quando não há internet — não afeta o jogo.
- **Login/conquistas na nuvem:** o site original envia conquistas para a API do Copero
  quando você está logado. Localmente o servidor responde `401` a
  `/api/v1/auth/refresh` e `/api/v2/minigames/career-simulator/achievements*` (visitante não
  logado), exatamente como a origem faz para quem não tem conta. O modal "Ver conquistas"
  mostra o pedido de login, mas as imagens das 20 conquistas estão locais e o jogo em si
  (incluindo a detecção/celebração de conquistas durante a carreira) funciona normalmente.
- **Sem anúncios**, sem cookies de terceiros e sem rastreamento.
- **Limitações vindas da origem:** 4 imagens de eventos de carreira
  (`club_national_team_conflict-comply.jpg`, `club_national_team_conflict-go_anyway.jpg`,
  `season_load-double_session-accept.jpg`, `season_load-double_session-stay_calm.jpg`) e o
  `favicon.ico` não existem no servidor original (retornam HTML/404) e por isso também não
  existem aqui. Se um desses eventos raros aparecer, a imagem não carrega — igual ao site
  original.

## Estrutura da pasta

```
copero-carrera/
├─ iniciar.cmd            atalho para Windows (sobe o servidor e abre o navegador)
├─ server.mjs             servidor estático local + stubs da API (sem dependências)
├─ package.json           scripts: start, mirror, verify
├─ site/                  o jogo espelhado (HTML, assets, mídia, fontes)
│  ├─ index.html
│  ├─ assets/             módulos JS/CSS do app e do jogo
│  ├─ career-simulator/   arte do jogo (camisa, eventos, conquistas)
│  ├─ media/              logos, troféus, bandeiras etc.
│  └─ fonts/
├─ tools/
│  ├─ mirror.mjs          baixa/atualiza o espelho a partir do site original
│  ├─ mirror-report.json  relatório da última execução do espelho
│  └─ verify.mjs          teste ponta a ponta automatizado (Playwright + Chrome)
├─ docs/screenshots/      capturas geradas pela verificação + verify-report.json
└─ node_modules/          playwright-core (apenas para o teste de verificação)
```

## Verificação

O script `tools/verify.mjs` sobe uma instância do servidor, **bloqueia todo acesso
externo**, joga uma carreira inteira automaticamente e valida idioma, identidade, ofertas,
conquistas, decisões, aposentadoria, resumo e "Jogar novamente".

```powershell
npm run verify
```

Resultado da última execução (relatório em `docs/screenshots/verify-report.json`):

- Intro em português, troca para espanhol e volta para português;
- Oferta de base com 3 clubes;
- Modal de conquistas com 20/20 imagens carregadas;
- Carreira simulada até o fim (13 decisões clicadas, incluindo propostas, títulos e
  rebaixamento);
- Resumo da carreira e "Jogar novamente" voltando à tela de identidade;
- Nenhuma imagem quebrada, nenhum recurso local com erro HTTP, nenhum erro de página.

Capturas em `docs/screenshots/`:

| | |
| --- | --- |
| ![Identidade](docs/screenshots/02-identidade.png) | ![Oferta de base](docs/screenshots/03-oferta-de-base.png) |
| ![Meio da carreira](docs/screenshots/05-meio-da-carreira.png) | ![Fim da carreira](docs/screenshots/06-fim-da-carreira.png) |
| ![Resumo](docs/screenshots/07-resumo.png) | ![Conquistas](docs/screenshots/04-conquistas.png) |

## Ranking

O ranking de carreiras está integrado ao jogo, mas **desativado por padrão**.

- Para ativar, configure o Supabase: `npm run db:provision` (ou crie um projeto no painel do
  Supabase e preencha `site/ranking/ranking-config.json` com a URL e a anon key).
- O arquivo `site/ranking/ranking-config.json` controla se o ranking está Ativado ou Desativado.
- Quando desativado, o botão FAB "Ranking" abre um modal com a mensagem "Ranking online não ativado",
  sem fazer requisições externas ou carregar `supabase.js`.
- Quando ativado, o ranking funciona da seguinte forma:

### Fórmula de pontuação

- **Outfield (campo fora):** `overall×20 + games + goals×5 + assists×2 + national_caps + national_goals×5 + national_assists×2 + titles×150 + awards×300`
- **Goleiro (GK):** `clean_sheets×4 + national_clean_sheets×3` (os valores do grid de resumo para goleiros são [jogos, SG, gols sofridos]; clean_sheets e national_clean_sheets são somados dos clubes).

### Painel de submissão

- Ao finalizar uma carreira, aparece um card no resumo com apelido (2 a 24 caracteres), que ao ser
  submetido insere uma linha no banco Supabase `career_leaderboard`.
- O `career_key` é gerado da seguinte forma: FNV-1a 32 bits (duas hashes) sobre o resumo canônico
  (sobrenome, posição, role, overall, games, goals, assists, clean_sheets, national_*, titles, awards,
  country_code, clubes). Formato: `v1-<16 hex>`.
- O nickname é gravado no `localStorage` (`copero:ranking:nickname:v1`) e pode ser pré-preenchido
  a partir do sobrenome ou do armazenamento anterior.
- Submissões duplicadas (mesmo `career_key`) são detectadas pelo código 23505 do PostgreSQL; a
  carreira já existente é encontrada e o usuário vê a mensagem "Esta carreira já consta no ranking."

### Lista e atualização em tempo real

- O modal mostra as 50 primeiras posições, ranqueadas por score decrescente. Empates compartilham a
  mesma posição.
- Inscrições novas chegam via `postgres_changes` Realtime subscription (apenas enquanto o modal está
  aberto; a conexão é removida ao fechá-lo).
- Um toast é mostrado quando uma nova carreira é inserida em tempo real.

### Segurança (chave anon pública)

- A chave pública do Supabase (`anonKey`) é embedada no HTML — ela só permite **SELECT e INSERT** (
  RLS policy). Atualizar, excluir ou esvaziar a tabela são revogados. Qualquer usuário pode ver a
  estrutura da tabela, mas apenas inserir novas linhas.
- Em produção, recomenda-se criar o projeto no painel do Supabase e gerenciar a chave com cuidado.

| Cenário | Comportamento |
| --- | --- |
| Ranking desativado (padrão) | Mostra "Ranking online não ativado", nenhum acesso externo |
| Ranking ativado + sem DB | O card aparece, mas submissão falha (tenta carregar supabase.js) |
| Ranking ativado + DB configurado | Submissão funciona, ranking lista e realtime atualiza |

---

## db:provision

Cria um projeto no Supabase (Management API) e grava a configuração em
`site/ranking/ranking-config.json`. Requer `SUPABASE_ACCESS_TOKEN` com permissão de admin.

```powershell
npm run db:provision
```

Isso executa `tools/provision-supabase.mjs`, que:

1. Lista organizações (`GET /v1/organizations`)
2. Cria o projeto com nome `copero-carrera`, db password gerado automaticamente
3. Poll ativa/health até o banco estar pronto
4. Pega a anon key e grava o config JSON

---

## Deploy Vercel

O `vercel.json` já está configurado para o output `site/`. Para deploy:

```powershell
npm run deploy
```

Isso usa o token `VERCEL_TOKEN` e o painel da Vercel. O `vercel.json` tem:

- `outputDirectory: "site"`
- `installCommand: ""` (pular install)
- `buildCommand: "echo build skip"` (pular build, já que o jogo é servido staticamente)
- Rewrites: `/juegos/:path*` → `/index.html` e `/:path*` → `/index.html`
- Functions: `api/[...path].js` com `maxDuration 10`

O `api/[...path].js` retorna 401 em `/api/v1/auth/refresh` e `/api/v2/minigames/*` (stubs),
e 404 em qualquer outra rota — isso evita erros 404/401 na rede quando o jogo carrega
recursos externos.

---

## Verificação

Além do `npm run verify` (jogo completo), agora também existe:

```powershell
npm run verify:ranking
```

Isso roda as 4 suítes de teste de ranking (extração, goleiro, offline e online simulado)
totalizando 56 checks automatizados.

Resultado esperado: **56 PASS, 0 FAIL**.

Se o jogo original mudar, rode novamente:

```powershell
node tools/mirror.mjs
```

O script baixa o HTML, descobre e baixa os chunks em `/assets/` (seguindo imports), a mídia
referenciada (incluindo variantes escuras `/D/` e caminhos relativos), as fontes e reaplica
os ajustes para uso local. Arquivos já baixados são reaproveitados.

## Créditos e observações

- Jogo, textos, escudos, troféus e demais conteúdos pertencem ao **Copero**
  (copero.com.ar) e aos respectivos clubes/competições. Esta pasta é uma cópia para uso
  pessoal/estudo, sem anúncios e sem fins comerciais.
- O próprio jogo traz o aviso: os nomes e referências a clubes são usados apenas para
  identificação dentro da simulação; a plataforma não é afiliada, patrocinada nem endossada
  pelos clubes mencionados.
- O código-fonte é o bundle público de produção do site (minificado); não há código-fonte
  original do projeto.
