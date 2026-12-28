---
name: a-liga-upgrade-lab
description: Token-efficient design, UX, game-mechanics, and performance research routine for A Liga Futebol (gabriellmaltaa/copero-carrera). Use when spare quota or tokens are about to reset/expire, when running the scheduled improvement routine, or when asked to research new UI designs, football HUDs, animations, game mechanics, or retention ideas for A Liga without wasting tokens.
---

# A Liga Upgrade Lab

Token-efficient innovation sprint for **A Liga Futebol** (`https://copero-carrera.vercel.app/`, repo `gabriellmaltaa/copero-carrera`).

## Token-Saving Guardrails

1. **Never** read minified bundles (`site/assets/*.js`) in full or run Playwright/Lighthouse audits unless the active sprint specifically builds or tests code.
2. **Read state first**: open `docs/research/A-LIGA-LAB.md` (and check branch `origin/research/a-liga-lab` if present) to see the last completed track and never repeat ideas already logged.
3. **One track per sprint**: pick the next uncompleted track from the rotation below (or the user's focus), run **3 to 5 targeted web searches** (`google_search` + selective `browse`), and produce concrete upgrades adapted to A Liga.
4. **Protect production**: never push unreviewed changes to `main` or deploy to Vercel automatically unless explicitly instructed. Log findings to branch `research/a-liga-lab`.

## Rotating Innovation Tracks

Rotate tracks `T1` -> `T6` across runs:

- **T1 - Visual & Broadcast Sports UI**: Football scoreboards, FIFA/FC-inspired card rarity borders/foils, 3D crest lighting, dark-mode contrast, mobile thumb-zone ergonomics.
- **T2 - 60fps Motion & Micro-interactions**: Tactile roulette spin/anticipation curves (4s `Roleta 3D`), celebratory card reveals, lightweight CSS/WAAPI transitions replacing heavy JS animations.
- **T3 - Career Loop, Mechanics & Replayability**: OVR progression tension, ultra-rare 1-in-1000 career events, club negotiation dilemmas, *Gazeta da Liga* storytelling, endgame card tiers.
- **T4 - Mobile Performance (`59 -> 85+` Lighthouse)**: Deferring non-critical JS (`two.min.js`, `anime.min.js`), SVG sprite consolidation for team crests, `site/aliga-theme.css` cleanup, CSP header readiness.
- **T5 - Retention, Social Sharing & Ranking**: Shareable player career cards (Open Graph / canvas export), OVR ranking tiers/seasons, PWA shortcuts, streak & challenge hooks.
- **T6 - Web Audio, Haptics & UX Polish**: Procedural Web Audio API SFX (whistle, roulette clicks, crowd cheer with zero MP3 bloat), subtle mobile vibration cues, focus/keyboard states.

## Sprint Output Format (PT-BR)

Deliver a concise, scannable brief:

1. **Trilha executada** (`T1`–`T6`) + **Fontes pesquisadas** (links reais).
2. **Top 3 a 5 melhorias acionáveis** ordenadas por **Impacto x Esforço**, contendo:
   - O que é e por que melhora o *A Liga*
   - Onde aplicar (`site/aliga-theme.css`, assets, schema, mecânica)
   - Snippet pronto ou especificação exata de implementação
3. **Próximo passo sugerido**: pronto para aplicar em um comando quando o usuário aprovar.

See [REFERENCE.md](REFERENCE.md) for the verified architecture map and backlog protocol.
