# A Liga Architecture & Backlog Reference

## Verified Stack Snapshot

- **Live App**: `https://copero-carrera.vercel.app/`
- **Repository**: `gabriellmaltaa/copero-carrera`
- **Vercel Config**: `vercel.json` serves `"outputDirectory": "site"`, `cleanUrls: true`, security headers active (CSP still optional), immutable caching on `/assets/*` and `/fonts/*`.
- **Frontend**: Pre-built React SPA (`site/assets/index-CRPwVGAk.js`, `site/assets/CareerSimulatorPage-DFhEL3lF.js`) + custom visual layer `site/aliga-theme.css` + media assets in `site/media/` (`header2.webp`, 3D ball HUD, club crests, flags).
- **Backend / Auth**: Supabase (Email + Google OAuth, real-time global OVR ranking, career records).
- **Static Content & SEO**: `site/index.html` (with `#aliga-editorial-guide`), `site/como-jogar.html`, `site/sobre.html`, `site/privacidade.html`, `site/termos.html`, `site/sitemap.xml`, `site/robots.txt`, `site/llms.txt`.
- **Verified Baselines (Dec 28, 2026)**:
  - Desktop Lighthouse: Perf 92, Accessibility 100, Best Practices 100, SEO 100, Agentic 3/3.
  - Mobile Lighthouse: Perf 59, Accessibility 100, Best Practices 100, SEO 100, Agentic 3/3.
  - Main mobile bottleneck: startup JS parse/execution (`index-CRPwVGAk.js`, `CareerSimulatorPage-DFhEL3lF.js`, `supabase.js`, `two.min.js`, `anime.min.js`).

## Safe Modification Rules

- Prefer visual/CSS enhancements in `site/aliga-theme.css` first: lowest regression risk against minified React chunks.
- When proposing JS bundle behavior changes, always test locally via headless Playwright (`desktop` + `375px mobile`, `0` console/page errors, clean horizontal scroll) before suggesting deploy.
- Persist sprint summaries on git branch `research/a-liga-lab` (updating `docs/research/A-LIGA-LAB.md`) so `main` stays untouched and Vercel does not run unnecessary production builds on research notes.
