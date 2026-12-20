# Renewal Desk for Manufacturing

A Forge app for **Codegeist 2026** (category: *Apps for Specialized Industries — manufacturing*; bonus: *Best app with Atlassian MCP*). It reads a contract register in Confluence, scores each renewal with seven deterministic rules, and opens a Jira review issue with the numbers, the formulas and the sources already in it. The same engine is exposed as three MCP tools — `list-upcoming-renewals`, `get-renewal-risk`, `create-review-issue` — for Rovo agents and external MCP clients.

- Submission pack: [`SUBMISSION.md`](./SUBMISSION.md) · paste-ready form fields: [`SUBMISSION_COPY.md`](./SUBMISSION_COPY.md) · final English Devpost draft: [`docs/DEVPOST_SUBMISSION.md`](./docs/DEVPOST_SUBMISSION.md)
- Contest: https://codegeist2026.devpost.com/ · deadline 2026-12-23 05:00 KST

## Judge verification checklist

- **Verified test suite:** `72/72` automated tests passing — `npm test` (Node 22+, no network, no Atlassian site needed).
- **Native Forge architecture:** Jira global page + Jira issue panel (Custom UI), `rovo:mcp` with three actions, Confluence and Jira REST APIs through `asUser()`, Forge app storage only — no external server, no secret, no analytics.
- **Five-minute judge path:** below; the sample register is one click and needs no Confluence page.

## Local run and test — three lines

```bash
npm install
npm test         # 72 tests, 72 pass, 0 fail — node:test, offline
npm run demo     # prints the scored sample register (8 contracts, 3 grades)
```

Optional: `npm run build:ui` rebuilds the Custom UI bundle `static/main.js` (103.8 KB, esbuild); `node scripts/preview.mjs` regenerates the static design preview `static/preview.html`; `node scripts/demo.mjs CT-1004` prints one contract rule by rule. `node --test` needs Node 22+ (the Forge runtime is `nodejs24.x`).

## Judge path (five minutes)

1. Open the **Production install link** (Sharing ON — see the gate below), choose your site, review the five scopes and **Install**.
2. Jira → **Apps → Renewal Desk**. First run opens the three-step setup wizard. Press **Start with sample data** → **Save** → **Open dashboard**. No register is needed to see the product work: eight sample contracts load with a spread of grades and one needs-checking row.
3. Open any row. Every point shows its rule, its inputs, its formula and its source. On the verification fixture date (as of 2026-12-14) `CT-1004` (SK Networks) is 68/100 Warning: notice deadline near +25, +9.8% price +5, term 12→36 months +15, auto-renewal +10, 0.96-month penalty +5, 2 incidents +8 — scores follow the calendar date you open it, the rules do not. `CT-1006` has two empty cells, so two rules are skipped and the row says **needs checking** instead of pretending to be safe.
4. Press **Create review issue**. The Jira Task description carries the score, every reason with its formula, the checklist for that grade and the source links; the due date is the notice deadline. Press it again: it finds and opens the same issue (label `renewal-desk-<contractId>-<year>`) instead of creating a duplicate.
5. Call the MCP tools (see the activation path below): *list renewals inside 30 days*, *explain CT-1004*, *create the review issue for CT-1004*.

## MCP activation path

The app declares a `rovo:mcp` module with three tools backed by `modules.action`: `list-upcoming-renewals` (GET), `get-renewal-risk` (GET) and `create-review-issue` (CREATE). Each calls the same service as the UI, so an agent and a human see identical numbers.

- **Rovo Studio (no extra admin step):** create a custom agent in Rovo Studio and add the three Renewal Desk tools from the tool picker.
- **External MCP client — site or org admin, one time, per site:** sign in at https://admin.atlassian.com → **Apps → Sites → <your site> → Connected apps → Renewal Desk → Actions → View app details → Tools selection** → enable the tools to expose. External MCP exposure is **off by default** on a new installation.
- **Endpoint for third-party clients:** `https://mcp.atlassian.com/forge/<appId UUID>` — the UUID is the part after `ari:cloud:ecosystem::app/` in `manifest.yml` (`app.id`). The client opens an OAuth consent screen where the user picks the site.
- **Manifest fields:** per the Forge manifest reference (`rovo:mcp`, updated 2026-11-24) the module lists action keys under `tools:`. `app.rovo` metadata is declared (`tag: rnewldsk`, 77-character description, 33-character keywords) because from **2027-01-05** — inside the judging window 2027-01-05 → 2027-02-03 — an app that defines `rovo:mcp` cannot be deployed without it.

## Production install URL gate (Sharing ON)

Do this before the install link goes into Devpost. A development-environment link, or a link with Sharing OFF, is refused on a judge's site.

1. **Deploy to production.** Confirm `@forge/cli` 13.3.0 or newer (`npm install -g @forge/cli@latest`), run `forge login`, register the app at https://developer.atlassian.com/console/myapps/ and put the returned id into `manifest.yml` (`app.id`, currently a placeholder), then `forge deploy -e production`.
2. **Turn Sharing ON.** Developer Console → your app → **Distribution → Sharing** → set **ON** (external distribution) → copy the **Production install URL** — not the development URL.
3. **Verify the URL in a logged-out window.** Open the link in a private/incognito browser → sign in → pick a second Atlassian site where you are an admin → the consent screen lists `read:confluence-content.all`, `search:confluence`, `read:jira-work`, `write:jira-work`, `storage:app` → Install → Jira → Apps → Renewal Desk → the wizard renders and **Start with sample data** loads 8 rows with no error.
4. **Submit that Production URL** in the Devpost "Try it out" / install-link field, and show the same link at the start of the video.

## Local development (detail)

```bash
npm install
npm test          # 72 tests, no network, no site
npm run build:ui  # bundles ui/main.js -> static/main.js
npm run demo      # prints the scored sample register
node scripts/preview.mjs  # writes static/preview.html (dashboard, detail, wizard)
```

Nothing else is required to run the tests — the Forge adapter (`src/adapters/forgePorts.js`) is not imported by them.

```
src/domain/    pure logic: contracts, rules, risk, register parser, issue builder, settings, CQL search
src/service.js sync / dashboard / detail / create-issue flows over injected ports
src/adapters/  the only file that talks to Atlassian
src/resolvers/ Custom UI resolver (one action switch, errors as data)
src/mcp/       the three MCP tools
ui/            Custom UI source (plain JavaScript, no framework)
tests/         72 tests + fake ports + Confluence register fixture
docs/          DEVPOST_SUBMISSION.md — final English Devpost draft
```

## Manifest notes

- **Scopes are the five APIs the adapter actually calls:** `read:confluence-content.all` (register page body, Confluence v2 page API), `search:confluence` (wizard page search, `/wiki/rest/api/search`), `read:jira-work` (incident JQL and duplicate lookup), `write:jira-work` (issue create — the only write), `storage:app`. The unused `read:confluence-content.summary` scope was removed and `search:confluence` added, because the search endpoint requires it.
- **No unused functions:** every `modules.function` key is referenced by a module resolver or an action; tools and action keys match one to one (checked by `tests/manifest.test.js`).
- **`app.rovo` and the local schema lag:** the published `@forge/manifest` 13.10.0 JSON schema still flags `app.rovo` as an additional property; the manifest reference documents it and CLI 16.1.0 accepts it (see the Atlassian Developer Community thread of 2026-12-15/18). From 2027-01-05 the CLI requires it for `rovo:mcp` apps. If a deploy on an older CLI ever rejects the field, remove only the six-line `rovo:` block, deploy, and re-deploy with an updated CLI before any change after 2027-01-05.
- **`app.id`** stays a placeholder until the app is registered — that is the first half of the Production install gate above.

## Data and privacy

The register text, the cached scores and the settings stay in Forge app storage inside the site (`renewalDesk.settings`, `renewalDesk.cache.v1`). No external server, no analytics, no secret. The only write is the Jira review issue the user asks for, and duplicates are prevented by the label `renewal-desk-<contract>-<year>`.
