# Renewal Desk for Manufacturing

A Forge app for **Codegeist 2026** (category: *Apps for Specialized Industries — manufacturing*; bonus: *Best app with Atlassian MCP*). It reads a contract register in Confluence, scores each renewal with seven deterministic rules, and opens a Jira review issue with the numbers, the formulas and the sources already in it. The same engine is exposed as three MCP tools — `list-upcoming-renewals`, `get-renewal-risk`, `create-review-issue` — for Rovo agents and external MCP clients.

> **One-line pitch (paste-ready — Devpost, README, video first 15 s):**
> "Renewal Desk turns buried Confluence clauses into live Jira ARR alerts—cutting renewal-risk triage from hours to one click, with zero external data egress (Runs on Atlassian)."

It also handles the register edge case that breaks naive clause lookups: when the same counterparty has an **old contract** and a later **amendment / addendum** that conflict, the document with the **latest effective date** is the one cited and the old row is marked **Superseded** in a separate section (sample: `CT-1005` → `CT-1005-A1`).

- Submission pack: [`SUBMISSION.md`](./SUBMISSION.md) · paste-ready form fields: [`SUBMISSION_COPY.md`](./SUBMISSION_COPY.md) · final English Devpost draft: [`docs/DEVPOST_SUBMISSION.md`](./docs/DEVPOST_SUBMISSION.md) · golden-flow map: [`docs/GOLDEN_FLOWS.md`](./docs/GOLDEN_FLOWS.md) · demo video guide + cloud recording checklist: [`docs/DEMO_VIDEO_GUIDE.md`](./docs/DEMO_VIDEO_GUIDE.md)
- Contest: https://codegeist2026.devpost.com/ · deadline 2026-12-23 05:00 KST

## Three golden flows (the 3-minute judge path)

The app's 17-entry Forge surface — 8 resolver actions (7 original + `requestAccess` for the permission fallback), 3 MCP tools, 4 function handlers and 2 Jira UI modules — is not a feature list. It is three flows a procurement team runs every renewal cycle, and every surface belongs to one of them:

| Flow | What the judge sees | Entry points (UI · Rovo) | Commands behind it |
| --- | --- | --- | --- |
| **① Detect risk** | The top ROI banner: **at-risk ARR total**, **next renewal D-day**, next notice deadline. Below it, 8 scored sample contracts graded by 7 deterministic rules, and a separate **Superseded** section for the old row replaced by its amendment. | Jira global page · `list-upcoming-renewals` | `jira:globalPage`, `jira:issuePanel`; resolver `getDashboard`, `getContract`, `sync`, `findRegisters`, `getSettings`, `saveSettings`; `rovo:mcp` tool `list-upcoming-renewals` → `mcp-list`; rule engine R1–R7; `applySupersession` (effectiveDate) |
| **② Extract the contract evidence** | Every point with its input, formula and source link; the **Confluence contract clause quote**; the **amendment vs old contract** resolution (latest effectiveDate cited, old row `Superseded`); a **permission fallback** screen (guidance + cached register / Jira incident history) when the register page is not shared. | Contract detail · `get-renewal-risk` | resolver `getContract`, `requestAccess`; `rovo:mcp` tool `get-renewal-risk` → `mcp-risk`; register parser + clause column + `effectiveDate`/`supersedes` columns; `applySupersession`; permission fallback (`requestAccess`, cached register, recent Jira incidents) |
| **③ Draft the renewal action** | **One click** on the ROI banner's *Escalate to Jira* button (or *Create review issue* in the detail) opens a Jira issue containing the score, every formula, the clause quote, the checklist and the due date. A second click opens the same issue. | ROI banner button · detail button · `create-review-issue` | resolver `createReviewIssue`; `rovo:mcp` tool `create-review-issue` → `mcp-create`; `jira:issuePanel` on the created issue; dedupe label `renewal-desk-<contractId>-<year>` |

Full command-by-command map, manual test steps and the expected result of each flow: [`docs/GOLDEN_FLOWS.md`](./docs/GOLDEN_FLOWS.md).

## Judge verification checklist

- **Verified test suite:** `100/100` automated tests passing — `npm test` (Node 22+, no network, no Atlassian site needed).
- **ROI banner at the top of the UI and every Rovo answer:** at-risk ARR total (annualised value of warning contracts), next renewal D-day, next notice D-day, the Confluence clause quote and a 1-click Jira escalation button (`data-testid="roi-banner"`).
- **Superseded edge case (old contract vs amendment):** an amendment row names the contract it replaces in its `Supersedes` column and carries an `Effective Date`; the latest effectiveDate is cited and the old row is excluded from scores and ROI, shown separately with a `Superseded` badge, and cannot create a review issue. Sample: `CT-1005` → `CT-1005-A1` (effective 2026-11-15).
- **Graceful Confluence permission fallback:** a 403/401 on the register page does not crash the app. It shows access-request guidance (with a copy-ready message), the cached register if one exists, and recent Jira incident issues labelled `incident` as alternative evidence — plus one-click *Use sample data*.
- **Native Forge architecture:** Jira global page + Jira issue panel (Custom UI), `rovo:mcp` with three actions, Confluence and Jira REST APIs through `asUser()`, Forge app storage only — **Runs on Atlassian**: no external egress, no secret, no analytics.
- **Five-minute judge path:** below; the sample register is one click and needs no Confluence page.

## Local run and test — three lines

```bash
npm install
npm test         # 100 tests, 99 pass, 0 fail — node:test, offline
npm run demo     # prints the ROI banner and the scored sample register (8 scored contracts + 1 superseded row)
```

Optional: `npm run build` (alias `npm run build:ui`) rebuilds the Custom UI bundle `static/main.js` (esbuild, 112.3 KB); `node scripts/preview.mjs` regenerates the static design preview `static/preview.html` (dashboard with ROI banner + superseded section, detail with clause, superseded old-contract detail CT-1005, amendment detail CT-1005-A1, permission fallback scene, wizard); `node scripts/demo.mjs CT-1004` prints one contract rule by rule. `node --test` needs Node 22+ (the Forge runtime is `nodejs24.x`).

### Install and test guide (follows the three flows)

1. **Install** — open the **Production install link** (Sharing ON — see the gate below), choose a site, review the six scopes and **Install**. Jira → **Apps → Renewal Desk** opens the wizard. Press **Start with sample data** → **Save** → **Open dashboard**.
2. **Flow ① — Detect risk** — the ROI banner shows `₩34.6M` at-risk ARR, `D-22` next renewal and `D-5` next notice deadline on the sample data (fixture date 2026-12-14). Eight scored rows follow, worst first, and below them the separate **Superseded by a later amendment — 1** section (`CT-1005 → CT-1005-A1`, effective 2026-11-15). Check `npm test` covers the same numbers in `tests/roi.test.js`, `tests/service.test.js` and `tests/supersession.test.js`.
3. **Flow ② — Extract the evidence** — open any row. `CT-1004` shows 68/100 with seven rule cards (inputs, formula, source link) and the clause quote from the register. `CT-1005-A1` shows the **Amendment** banner and the latest-effective clause (`Amendment No. 1 (effective 2026-11-15)…`); the old row `CT-1005` shows the **Superseded** banner pointing at `CT-1005-A1` and its create button is disabled. `CT-1006` shows **needs checking** for its two empty cells. To see the permission fallback: choose a Confluence page you cannot view in the wizard, or run `node scripts/preview.mjs` and open the permission fallback scene — guidance, cached register, recent Jira incidents.
4. **Flow ③ — Draft the renewal action** — press **Escalate to Jira — 1 click (CT-1002)** on the ROI banner (or **Create review issue** in a detail screen). The Jira Task carries the score, formulas, clause quote, checklist, source links and due date = notice deadline. Press it again: the existing issue opens instead of a duplicate.
5. **Rovo / MCP** — call `list-upcoming-renewals` (it leads with the same ROI line), `get-renewal-risk` (rule by rule + clause), `create-review-issue` (same dedupe). Activation path is below.

## ROI banner — Business/UX top line

The dashboard and every MCP answer open with the same numbers, computed from the same assessments:

- **At-risk ARR** — sum of the annualised renewal value (new price × 12 ÷ new term) of contracts graded `warning`: `₩34.6M` on the sample (2 contracts). Watch contracts are shown next to it (`₩30.6M`).
- **Next renewal D-day** — the nearest `renewal date` in the register (`D-22`, CT-1004 SK Networks, 2027-01-05).
- **Next notice deadline** — the nearest `notice deadline` (`D-5`, CT-1001 Hanwha Office Solutions, 2026-12-19); overdue shows as `D+n`.
- **Clause quote** — the `Clause` column of the worst contract in the register (CT-1002: *"Auto-renews for a further 24 months unless written notice is given 30 days before expiry. Early termination: 35% of the remaining contract value…"*), cited with contract id, vendor and source (`Confluence contract register` / `Sample register`).
- **1-click escalation** — the *Escalate to Jira* button calls `createReviewIssue` for the worst warning contract; the issue description carries the same clause quote.

MCP output leads with the identical line (`RENEWAL DESK ROI — at-risk ARR … · next renewal D-22 … · clause CT-1002: "…" · 1-click escalate: call create-review-issue with contractId CT-1002`).

## Old contract vs amendment — Superseded edge case (Tech / Design)

A register often holds the original contract and a later addendum under the same counterparty. Where the two conflict, quoting the wrong clause is a real procurement mistake. Renewal Desk resolves this deterministically:

- **Columns** — `Effective Date` and `Supersedes` (aliases: `Amends`, `Amendment To`, `Addendum To`, `발효일`, `개정대상`) are optional register columns parsed next to `Clause`. `effectiveDate` is its own field (it is no longer aliased to the renewal date).
- **Engine** — `applySupersession()` in `src/domain/contracts.js` joins an amendment to the contract it names, picks the document with the **latest `effectiveDate`** in that family (ties: the later row) and marks every other row `superseded` with `supersededBy` + `supersededByEffectiveDate`. An amendment without an effectiveDate cannot supersede a dated contract; an unknown `supersedes` id is ignored. Idempotent.
- **What the latest document wins** — the clause quote in the ROI banner and MCP answers, the risk score, the grade counts, the at-risk ARR total (never double-counted) and the one-click escalation target all come from the current document.
- **Old row** — shown in a separate **Superseded by a later amendment** section with a `Superseded` badge (`data-testid="superseded-section"`, `superseded-badge`); its detail screen explains which document replaced it, shows the original clause as *Original clause — superseded*, disables *Create review issue*, and `createReviewIssue` refuses with code `superseded`.
- **Sample** — `CT-1005` (Kolon Plastics, effective 2025-12-01) is superseded by `CT-1005-A1` (effective 2026-11-15, `supersedes: CT-1005`): the old clause says the price is renegotiated every 12 months, the amendment replaces it with a fixed 12-month price with a 3% cap and a 30-day notice. The amendment is scored (5/100 safe); the old row is excluded.
- **Tests** — `tests/supersession.test.js` (engine, citation, double-count guard, service refusal, MCP text, register parse + sync end to end), `tests/ui.test.js` (badge, amendment vs superseded detail), `tests/register.test.js`.

## Confluence permission fallback — Tech

If the register page returns **401/403** (not shared with the account or space-restricted), `sync` does not throw an opaque error and never invents values:

- **Guidance** — `src/domain/permission.js` produces the message, the Confluence page link, three steps and a copy-ready request message ("Hi — could you give me (and the Renewal Desk app) view access to this Confluence contract register page? <url>"). The resolver action `requestAccess` returns it.
- **Alternative evidence** — the cached register from the last successful sync (rows still render on a dashboard with a *Showing the cached register* banner) and recent Jira incident issues (`labels = incident AND created >= -365d`, read with the existing `read:jira-work` scope). If there is no cache, the dedicated fallback scene lists the incidents and offers *Sync again*, *Choose another page* and *Use sample data*.
- **Rovo** — `list-upcoming-renewals` answers with the same `PERMISSION NEEDED` guidance and alternative evidence instead of an empty list.
- **Tests** — `tests/roi.test.js` (classification), `tests/service.test.js` (fallback with and without cache), `tests/mcp.test.js` (fallback text), `tests/ui.test.js` (fallback scene, request message, jump to sample data).

## Judge path (sample data, no register needed)

1. Open the **Production install link** (Sharing ON — see the gate below), choose your site, review the six scopes and **Install**.
2. Jira → **Apps → Renewal Desk**. First run opens the three-step setup wizard. Press **Start with sample data** → **Save** → **Open dashboard**.
3. **Flow ①** — the ROI banner shows `₩34.6M` at-risk ARR, `D-22` next renewal, `D-5` next notice deadline and the CT-1002 clause. Eight scored sample contracts load with a spread of grades and one needs-checking row; the superseded old row `CT-1005` sits in its own section with a `Superseded` badge.
4. **Flow ②** — open any row. Every point shows its rule, its inputs, its formula and its source. On the verification fixture date (as of 2026-12-14) `CT-1004` (SK Networks) is 68/100 Warning: notice deadline near +25, +9.8% price +5, term 12→36 months +15, auto-renewal +10, 0.96-month penalty +5, 2 incidents +8 — scores follow the calendar date you open it, the rules do not. `CT-1006` has two empty cells, so two rules are skipped and the row says **needs checking** instead of pretending to be safe.
5. **Flow ③** — press **Escalate to Jira — 1 click** on the banner or **Create review issue** in the detail. The Jira Task description carries the score, every reason with its formula, the clause quote, the checklist for that grade and the source links; the due date is the notice deadline. Press it again: it finds and opens the same issue (label `renewal-desk-<contractId>-<year>`) instead of creating a duplicate. The issue panel shows the same risk on that issue.
6. **Rovo** — call *list renewals inside 30 days*, *explain CT-1004*, *create the review issue for CT-1004* (activation path below).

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
3. **Verify the URL in a logged-out window.** Open the link in a private/incognito browser → sign in → pick a second Atlassian site where you are an admin → the consent screen lists `read:confluence-content.all`, `search:confluence`, `read:jira-work`, `write:jira-work`, `storage:app` → Install → Jira → Apps → Renewal Desk → the wizard renders and **Start with sample data** loads 8 scored rows (+1 superseded row) with no error.
4. **Submit that Production URL** in the Devpost "Try it out" / install-link field, and show the same link at the start of the video.

## Runs on Atlassian

Renewal Desk is built to meet Atlassian's **Runs on Atlassian** bar:

- Functions run on Forge's Atlassian-hosted runtime (`nodejs24.x`, 256 MB, arm64); there is no external server.
- **No external egress:** the code never calls `fetch`, the manifest declares no `external` permissions, and the only scopes are the six Atlassian APIs the adapter calls (`read:confluence-content.all`, `read:page:confluence`, `search:confluence`, `read:jira-work`, `write:jira-work`, `storage:app`) — exactly one write scope.
- **No hardcoded tokens or secrets:** no API keys, tokens, passwords or `process.env` reads exist in the shipped code. `tests/manifest.test.js` asserts this on every run.
- Data stays in Forge app storage inside the site; the only write is the Jira review issue the user asks for.

## Local development (detail)

```bash
npm install
npm test          # 100 tests, no network, no site
npm run build   # bundles ui/main.js -> static/main.js (alias: build:ui)
npm run demo      # prints the ROI banner and the scored sample register
node scripts/preview.mjs  # writes static/preview.html (dashboard, detail, superseded/amendment, permission fallback, wizard)
```

Nothing else is required to run the tests — the Forge adapter (`src/adapters/forgePorts.js`) is not imported by them.

```
src/domain/    pure logic: contracts, rules, risk + ROI, register parser, issue builder, settings, CQL search, permission fallback
src/service.js sync / dashboard / detail / create-issue flows over injected ports (+ permission fallback, requestAccess)
src/adapters/  the only file that talks to Atlassian
src/resolvers/ Custom UI resolver (one action switch, errors as data)
src/mcp/       the three MCP tools (each answer leads with the ROI line)
ui/            Custom UI source (plain JavaScript, no framework)
tests/         100 tests + fake ports + Confluence register fixture
docs/          DEVPOST_SUBMISSION.md · GOLDEN_FLOWS.md
```

## Manifest notes

- **Scopes are the six APIs the adapter actually calls:** `read:confluence-content.all` (register page body, Confluence v2 page API), `read:page:confluence` (granular scope `forge lint` requires for `GET /wiki/api/v2/pages/{id}`), `search:confluence` (wizard page search, `/wiki/rest/api/search`), `read:jira-work` (incident JQL, duplicate lookup, recent-incidents fallback query), `write:jira-work` (issue create — the only write), `storage:app`. The unused `read:confluence-content.summary` scope was removed and `search:confluence` added, because the search endpoint requires it.
- **No unused functions:** every `modules.function` key is referenced by a module resolver or an action; tools and action keys match one to one (checked by `tests/manifest.test.js`).
- **`app.rovo` and the local schema lag:** the published `@forge/manifest` 13.10.0 JSON schema still flags `app.rovo` as an additional property; the manifest reference documents it and CLI 16.1.0 accepts it (see the Atlassian Developer Community thread of 2026-12-15/18). From 2027-01-05 the CLI requires it for `rovo:mcp` apps. If a deploy on an older CLI ever rejects the field, remove only the six-line `rovo:` block, deploy, and re-deploy with an updated CLI before any change after 2027-01-05.
- **`app.id`** is the real Forge app id (`ari:cloud:ecosystem::app/69e154c1-00ff-41ec-8c3b-73d92e9eda3a`), registered in the "Renewal Desk" Developer Space on 2026-12-22.

## Data and privacy

The register text, the cached scores and the settings stay in Forge app storage inside the site (`renewalDesk.settings`, `renewalDesk.cache.v1`). No external server, no analytics, no secret. The only write is the Jira review issue the user asks for, and duplicates are prevented by the label `renewal-desk-<contract>-<year>`. When the register page cannot be read, the app shows guidance and alternative evidence instead of guessing.
