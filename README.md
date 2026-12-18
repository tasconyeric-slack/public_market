# Public Markets

[Research workspace](https://publicmarket.vercel.app/) · [China macro](https://publicmarket.vercel.app/#/macro) · [Living Thesis](https://publicmarket.vercel.app/lt/)

Public Markets combines macro research, company coverage and evidence-based investment theses. This repository contains the source for the Vercel production site. Generated pages are build outputs.

## Source map

- `app/` — shared navigation, research selection, interactive charts, Today, company notes and browser bookmarks.
- `macro/` — Python research engine, templates, observations, bilingual research and audit records from [CC Macro 12ae867](https://github.com/tasconyeric-slack/CC-Macro-Analysis-OS-public/tree/12ae867e50a854ca3a7ba429914b9262d38a5857). The upstream audit manifest preserves historical provenance.
- `api/`, `hosted/`, `backend/`, `supabase/` — FastAPI, browser workspace, evidence evaluation, migrations and tests adapted from [Living Thesis 9fc0c8a](https://github.com/tasconyeric-slack/LivingThesis_Public/tree/9fc0c8adc798b8951e9e9f1b88d02396747b87f7).
- `scripts/refresh.py` — refreshes only public news and observation data from the CC Macro commit recorded in upstream.json. Each build starts from tracked economic observations. No upstream scripts are executed by the refresh step.
- `build.py` and `scripts/today.py` — assemble the research routes, search indexes, time series, calendar and headline fallback.

## Build and run

Use Node 22+, Python 3.14 and Bash on Linux or WSL. Run `npm ci` and `npm run build`. Serve the resulting frontend with `python3 -m http.server 8080 --directory dist --bind 127.0.0.1`. For API routes use Vercel development mode or install requirements.txt in a separate Python environment and run `python -m uvicorn api.index:app`. The production routes and output directory are configured in vercel.json. Run `npm test` for the Living Thesis JavaScript suite.

## Updates

Edit research in macro/research, charts and templates in macro/site, and featured stories in app/research.js. Push reviewed changes to main to trigger a Vercel rebuild. Macro data and calendar snapshots refresh at build time. Today also loads the latest upstream headlines via /api/market/news with a 15-minute edge cache. Sourced studies retain their own observation dates. GitHub Actions checks CC Macro main at minute 47 of each hour and updates upstream.json on a new upstream commit or Beijing date. Changes trigger Vercel via Git. Run Sync CC Macro manually for an immediate check. The build reads official events, refresh history and research bundles, then regenerates the daily view and completed Beijing weeks and months using the CC Macro edition rules. Drafts require human review. Failed upstream downloads block publication so production retains the last successful build. See /refresh.json for provenance.

Anonymous baseline, historical replay and session demo require no credentials. Custom model tasks and durable authentication require separate server-side provisioning. Only enable cloud storage after applying and verifying the migrations for a dedicated instance. Never commit private datasets, credentials or personal research notes.

See macro/NOTICE and the font licenses under hosted/public/assets/fonts. Research is for informational purposes only.
