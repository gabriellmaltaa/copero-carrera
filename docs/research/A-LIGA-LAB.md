# A Liga Upgrade Lab — Backlog & Histórico de Pesquisas

Este arquivo guarda o estado das pesquisas de design, UX, mecânicas e performance do **A Liga Futebol** para que nenhuma execução futura gaste tokens repetindo ideias já analisadas.

## Como usar quando seus tokens estiverem expirando

1. Abra **Settings > Usage** (ou **View Usage** no seletor de modelos) e veja se há cota sobrando perto do reset (janela de 5h ou limite semanal).
2. Em qualquer conversa, peça apenas:
   - `"Roda a-liga-upgrade-lab"` (usa a próxima trilha automaticamente)
   - ou `"Daqui a 20 min roda a-liga-upgrade-lab na trilha T1"` (agenda execução única antes do reset)
3. A rotina semanal automática roda em modo econômico (`flash`) sem tocar na `main` em produção.

---

## Rotação de Trilhas

| ID | Foco | Status | Última execução |
| :--- | :--- | :--- | :--- |
| **T1** | Visual & Broadcast Sports UI (cards, HUD, tipografia, mobile) | Pendente | — |
| **T2** | Motion & Micro-interações 60fps (roleta 4s, revelação de cards lendários) | Pendente | — |
| **T3** | Mecânicas, Replayabilidade, Eventos Raros e Balanceamento OVR | Pendente | — |
| **T4** | Performance Mobile (Lighthouse 59 -> 85+, lazy-load `two.min.js`/`anime.min.js`, CSP) | Pendente | — |
| **T5** | Viralidade, Share Card de Carreira, Ranking & Retenção | Pendente | — |
| **T6** | Áudio Procedural (Web Audio API), Háptica Mobile & Acessibilidade | Pendente | — |

---

## Oportunidades Já Mapeadas (Prontas para Priorizar)

- **Perf Mobile (59 -> 80+)**: adiar carregamento inicial de bibliotecas pesadas de animação (`two.min.js`, `anime.min.js`) até interação com a roleta/canvas ou telas secundárias.
- **Segurança (`csp-missing`)**: testar e ativar header `Content-Security-Policy` em `vercel.json` compatível com Supabase, Google OAuth e fontes locais.
- **Conteúdo Institucional (`thin_pages_under_300w`)**: expandir `/sobre` (183w), `/termos` (199w) e `/privacidade` (267w) acima de 300 palavras se desejar zerar alertas de páginas curtas no rastreamento.

---

## Histórico de Sprints

*(Novas execuções da rotina semanal ou sob demanda serão registradas aqui na branch `research/a-liga-lab`.)*
