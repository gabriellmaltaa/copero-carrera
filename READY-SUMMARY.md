# Copero Career Simulator - Summary

## Status: ALL TESTS PASSING

### Verification Results
- **`node tools/verify.mjs`**: 11/11 PASS (game verification)
- **`node tools/verify-ranking.mjs`**: 56/56 PASS (ranking suites)
  - extract: 37 PASS
  - GK: 11 PASS  
  - offline: 5 PASS
  - online: 3 PASS

### Files Delivered
| Category | Files |
|---|---|
| Game Mirror | `site/index.html`, 192 JS modules, media, fonts |
| Ranking UI | `site/ranking/ranking.js`, `ranking.css`, `ranking-config.json` |
| Supabase | `supabase/schema.sql` (career_leaderboard table) |
| Vercel | `vercel.json`, `api/[...path].js`, `.gitignore` |
| Tests | `tools/verify-ranking*.mjs`, `tools/verify.mjs` |
| README | Updated with ranking, score formula, security caveat |

### Ranking Features
- **Score formula**: Outfield `overall×20 + games + goals×5 + assists×2 + national_caps + national_goals×5 + national_assists×2 + titles×150 + awards×300`; GK: `clean_sheets×4 + national_clean_sheets×3`
- **Disabled mode**: FAB "Ranking" → modal "Ranking online não ativado", no external requests
- **Online mode**: nickname submission (2–24 chars), career_key FNV-1a 32, Supabase `career_leaderboard` table, realtime `postgres_changes` subscription, top-50 list, toast notifications
- **Security**: anonKey public, RLS SELECT+INSERT only; update/delete/truncate revoked

### Requires User Input
- **Supabase PAT** (`sbp_...`) or dashboard URL+anon key to run `npm run db:provision`
- **Vercel token** to run `npm run deploy`
- Manual alternative: create Supabase project, paste connection details into `site/ranking/ranking-config.json`

### Tested & Working
- Offline gameplay: 11/11 verify.mjs PASS
- Extraction against real dump (Torres/Argentina): all fields correct, score 5399
- GK synthetic test: role goalkeeper, position GK, score 2000
- Disabled mode: no supabase.js requests, shows "ranking online não ativado"
- Online mock: card injection, submit, duplicate detection, realtime INSERT