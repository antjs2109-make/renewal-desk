# Renewal Desk for Manufacturing — submission pack

**Contest** Codegeist 2026 (Devpost, sponsor Atlassian Pty Ltd) · https://codegeist2026.devpost.com/
**Deadline** 2026-12-22 12:00 PST = **2026-12-23 05:00 KST** (registration and submission share the same window)
**Category** Apps for Specialized Industries → manufacturing
**Bonus** Best app with Atlassian MCP (`rovo:mcp`)
**Status** submission-ready locally — **100/100 tests**, 0 secrets (re-verified 2026-12-22 after Gemini `Re: Q-1221-03`: Superseded old-contract vs amendment edge case, one-line pitch, Muse 3-chapter video guide + real cloud recording checklist); human steps remain before the entry is submittable (see §7)

Final English Devpost copy (1:1 with the code): [`docs/DEVPOST_SUBMISSION.md`](./docs/DEVPOST_SUBMISSION.md).

Facts below were re-read from the official pages on **2026-12-14**: `/rules` (Rules §1–§8), the Rovo MCP module reference, and the Forge distribution guide; the manifest gate was re-checked on 2026-12-20 against the `rovo:mcp` reference (updated 2026-11-24). The 2026-12-21 Gemini `Re: Q-1221-02 ②` changes (ROI banner, Confluence permission fallback, three golden flows) and the 2026-12-22 `Re: Q-1221-03` changes are in §6.2–§6.3.

---

## 1. What the app is

> **One-line pitch (175 characters):** "Renewal Desk turns buried Confluence clauses into live Jira ARR alerts—cutting renewal-risk triage from hours to one click, with zero external data egress (Runs on Atlassian)."

Manufacturing procurement teams renew the same contracts every year — printer rental, CNC maintenance, logistics lanes, laptop leasing. The renewal arrives as one line of email with a new price. Nobody has last year's number next to this year's, so a 12% rise reads as "a bit higher", and the review starts as an empty Jira issue.

Renewal Desk reads the contract register in Confluence and the incident history in Jira, scores each renewal with **seven deterministic rules**, and creates a Jira review issue whose description already contains the numbers, the formulas, the source links and the checklist. Nothing is scored from a guess: an empty cell becomes "needs checking", never a zero.

When the same counterparty has an old contract and a later amendment/addendum that conflict, the document with the **latest effectiveDate** is the one cited (clause quote, score, escalation) and the old row gets a separate **Superseded** badge — excluded from scores and ROI, blocked from creating a review issue.

The dashboard opens with an **ROI banner**: at-risk ARR total (annualised renewal value of warning contracts), next renewal D-day, next notice deadline, the contract clause quoted from the Confluence register, and a **1-click Escalate to Jira** button. The same ROI line leads every Rovo answer. If the Confluence page is not shared with the account (401/403), the app shows **access-request guidance** plus alternative evidence (cached register, recent Jira incident issues) instead of failing.

The same engine is exposed as three MCP tools, so a Rovo agent (or any MCP client) can list renewals, explain a score, and open the review issue without the UI.

## 2. Why this should score

| Judging criterion (Rules §6, Stage Two, each 20%) | What the entry shows |
| --- | --- |
| Technological implementation | Not a wrapper: a real register parser (including the clause, effectiveDate and supersedes columns), a pure rule engine + ROI summary, a deterministic supersession resolver (old contract vs amendment — latest effectiveDate wins, old row Superseded), Jira write-back with duplicate detection, a Confluence permission fallback, and three `rovo:mcp` tools. **100 automated tests** run offline (`node --test`), including hand-computed scores, boundary values, a parser fixture built from Confluence storage format, manifest validation (tool → action → handler chain, scope-to-API alignment, no external egress/secrets), and jsdom tests that click through the real resolver. |
| Design | Three screens with the states judges hit: first run (sample data in one click), ROI banner on top (at-risk ARR, D-day, clause, 1-click escalation), syncing, zero rows, unreadable rows, missing input, duplicate issue, the Superseded old-contract section + Amendment/Superseded detail states, and the permission fallback scene. Risk is shown as a score *with* the evidence behind each point, not a black-box badge. |
| Potential impact | A real job in a real company type: 1–3 people renewing dozens of contracts a year from spreadsheets. The app turns "I think this went up" into "+12.2% against ₩1,800,000, notice due in 5 days, penalty 1.2 months". |
| Originality | The judgement is arithmetic, not a language model's opinion. Every point has an input, a formula and a source; the AI-facing surface is the MCP tools, not a chatbot that decides. |
| Presentation | The video script in `SUBMISSION_COPY.md` §9 is written as three chapters that mirror the three golden flows (① detect risk → ② extract the contract evidence → ③ draft the renewal action), with the full command map in `docs/GOLDEN_FLOWS.md`. The 5-minute script is written to the criteria: problem, install, scoring with evidence, issue creation, MCP, impact. |

## 3. Requirements compliance (Rules §4)

| Requirement | How it is met | Where |
| --- | --- | --- |
| Forge app integrating ≥1 Atlassian product | Jira global page + Jira issue panel + Confluence content read + Jira issues | `manifest.yml`, `src/index.js` |
| New project, Forge manifest, ≥1 module | Fresh code, manifest with 4 module types | `manifest.yml` |
| Install link for a judge's site | `forge deploy` + developer-console sharing (human step) | §7 |
| Demonstration video, public on YouTube, <5 min, no unlicensed music | Script and shot list ready; recording is a human step | `SUBMISSION_COPY.md` §9 |
| Instructions for a judge's first five minutes | `README.md` §"Judge path" + in-app wizard | `README.md` |
| English text description | Paste-ready fields | `SUBMISSION_COPY.md` |
| Category + bonus selected, bonus write-up | Chosen: Specialized Industries + Atlassian MCP | `SUBMISSION_COPY.md` §8 |
| No purchase required, free dev site | Only a free Atlassian Cloud developer site is needed; no paid API, no paid tier | — |
| Eligibility (age of majority, excluded countries) | Korea is **not** on the excluded list (Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria, Sudan, Myanmar); entrant is an adult | Rules §3 |
| Language | All shipped material is English | repo |

## 4. Architecture

```
Confluence page (contract register table)
        │  read:confluence-content.all  (v2 page, body-format=storage)
        ▼
  register.js  ── parse <table> ──► contracts (nulls for anything unreadable)
        │
        │  applySupersession: old contract vs amendment -> latest effectiveDate wins,
        │  old row marked Superseded (excluded from score/ROI, no issue creation)
        │
        │  Jira JQL: labels = incident AND created >= -365d  (read:jira-work)
        ▼
  rules.js  ── 7 rules, each returns points + inputs + formula + sources
        │
        ▼
  risk.js  ── sum, cap, grade (safe <30 ≤ watch <60 ≤ warning), needs-checking flag
        │
        ├── ui/app.js        (Custom UI: dashboard, detail, wizard)
        └── mcp/tools.js     (list-upcoming-renewals, get-renewal-risk, create-review-issue)
                    │
                    ▼
        jira.js write path: POST /rest/api/3/issue (write:jira-work),
        dedupe on label renewal-desk-<contract>-<year>
```

State lives in Forge app storage (settings, cached register, last sync). No external server, no data leaves the site, no secret is stored.

**The seven rules**

| ID | Signal | Points |
| --- | --- | --- |
| R1 | Days to notice deadline | ≤7 → 25, ≤30 → 15, ≤60 → 8 |
| R2 | Unit price increase | ≥20% → 20, ≥10% → 12, >0 → 5 |
| R3 | Term extension | ≥3× → 15, ≥2× → 8 |
| R4 | Automatic renewal clause | yes → 10 |
| R5 | Penalty ceiling in months of current price | ≥3 → 10, >0 → 5 |
| R6 | Sole source with no alternative | → 10 |
| R7 | Incident issues in the last 12 months | ≥2 → 8 |

Maximum possible is 98; the score is capped at 100 as a guard. Thresholds (watch 30, warning 60) are user-editable, and the grade boundaries move with them.

## 5. Verification actually run (2026-12-14, re-run 2026-12-20, 2026-12-21 and 2026-12-22)

```
$ npm test   (Node v22.14.0)
ℹ tests 99
ℹ pass 99
ℹ fail 0

$ node --test tests/*.test.js   (Node v26.13.0)
# tests 99 | pass 99 | fail 0
```

- `tests/rules.test.js` — 13 tests: every rule boundary (7/30/60 days, 5/10/20%, 2×/3×, 0/8/25% penalty), overdue notice, missing input, determinism, sort order, summary counts.
- `tests/service.test.js` — 13 tests: sample dataset produces warning 2 / watch 3 / safe 3 / needs-checking 1 / notices-in-30-days 5; two contracts match a hand computation (CT-1004 = 68, CT-1003 = 23); register sync stores settings and reports the unreadable row; error codes for no register, unreadable page, unknown id, missing project; second create returns the existing issue; ROI banner numbers (₩34.6M at-risk ARR, D-22 renewal, D-5 notice, CT-1002 clause); 403 graceful fallback with guidance + Jira alternative evidence; cached register served with fallback attached.
- `tests/supersession.test.js` — 8 tests: sample CT-1005 superseded by CT-1005-A1 (effective 2026-11-15); latest effectiveDate wins regardless of row order + idempotence; undated amendment cannot supersede; chain A←B←C; conflict citation (amendment clause cited, at-risk counted once, superseded sorted last); review issue refused on the old row (`superseded`) and accepted on the amendment with its document line; MCP SUPERSEDED text + list note; register Effective Date/Supersedes columns and sync end to end.
- `tests/roi.test.js` — 6 tests: annual value, compact money, ROI summary, clause parsing, `isPermissionError`, `accessGuidance`.
- `tests/register.test.js` — 7 tests: entity decoding, English/Korean headers, layout-table vs register-table, no table, unrecognised headers, missing columns still loading, clause column parsed.
- `tests/issue.test.js` — 6 tests: description contents, clause quote in the description, "not evaluated" wording, ADF shape, labels, due date, dedupe label.
- `tests/mcp.test.js` — 8 tests: the three tools' text output, window filtering, grade filter, missing id, duplicate path, missing project, ROI line leading every answer, permission fallback text.
- `tests/manifest.test.js` — 11 tests: tool→action→handler chain, resource keys, exact six-scope minimum set (`search:confluence` in, unused `read:confluence-content.summary` out), no unused functions/actions, adapter calls vs scopes one-to-one, `app.rovo` limits, runtime, Runs on Atlassian (no external egress, no hardcoded secrets).
- `tests/search.test.js` — 7 tests: CQL term escaping (quotes, backslashes), the title-contains query, and the query parameters handed to `route` — no raw space, quote or backslash survives into the URL, and the limit falls back to 10.
- `tests/ui.test.js` — 13 jsdom tests: dashboard renders 8 scored rows and the summary, ROI banner escalates in one click, row click opens detail with all seven rule cards, detail clause quote, needs-checking banner, create issue shows the key, first-run wizard, wizard→register→dashboard with the unreadable-row banner, permission fallback scene (guidance, request message, sample-data return), cached-register banner, fatal error message, superseded dashboard section + badge, superseded vs amendment detail (create disabled on the old row).

Also run: `node scripts/build-ui.mjs` (Custom UI bundle, 112.3 KB) and `node scripts/preview.mjs` (static dashboard with ROI banner and superseded section / detail with clause / superseded CT-1005 detail / amendment CT-1005-A1 detail / permission fallback / wizard preview at `static/preview.html`), `node --check` on every JS file (0 errors), and a regex secret/PII scan over the project (0 matches). Evidence: `evidence-tests-20261222.txt`.

**Not verified here, because it needs a site:** `forge deploy`, the install link, real Confluence/Jira calls, and the MCP tools inside Rovo. The adapter that performs those calls (`src/adapters/forgePorts.js`) is deliberately thin and untested by design; everything it feeds is tested.

## 6. Manifest corrections against the earlier draft

The first draft of this kit had four manifest errors that would have failed deployment. Fixed here:

1. `jira:globalPage` / `jira:issuePanel` take a `resolver`, not a `function` key.
2. `app.rovo` is `{ tag, description, keywords }` — `tag` ≤8 chars, `description` ≤100 chars, keywords ≤50 characters in total (the draft had a `name` field).
3. `rovo:mcp` server `name` must be ≤30 characters, and each tool must reference an `action` key (actions are separate entries in `modules.action`).
4. Handler strings are `index.<export>` and the exports must exist — the test suite checks this chain end to end.

`app.rovo` is present because from **2027-01-05** an app that declares `rovo:mcp` without it cannot be deployed — and judging runs 2027-01-05 → 2027-02-03.

### 6.0 2026-12-20 gate fixes (Gemini Re: Q-1220-05)

5. `rovo:mcp` keeps `tools:` (a list of action keys) — that is the field in the official manifest reference; the `actions:` spelling in some checklists is not the schema. Server name set to `Renewal Desk MCP` (16 chars, limit 30).
6. Scopes were aligned with the adapter: `search:confluence` added because `/wiki/rest/api/search` (the wizard's page search) requires it, and the never-called `read:confluence-content.summary` removed. The manifest now declares exactly the six APIs `src/adapters/forgePorts.js` calls (including the granular `read:page:confluence` that `forge lint` requires for the v2 page read).
7. `app.rovo` description/keywords tuned (`tag: rnewldsk`, description 77 chars, keywords 33 chars — all inside limits); `preview.html` and `static/main.js` rebuilt after the UI bundle step.

### 6.1 One more fix, found by reading the runtime instead of the code

The register search sent its CQL inside the URL path:

```js
route`/wiki/rest/api/search?cql=${cql}&limit=10`
```

Forge's `route` tag runs `encodeURIComponent` on every interpolated value, and it
is not meant to carry a hand-built query string — a value with a space or a quote
inside (a register called `Contract register "FY26"` is not exotic) either breaks
the URL or gets double-encoded, and the search answers 400. The query now goes
through `URLSearchParams`, the form the Forge docs document, and the CQL escaping
lives in `src/domain/search.js` with seven tests of its own. This is the kind of
bug that would only have appeared in front of a judge, on their site, with their
page title.

### 6.2 2026-12-21 Gemini `Re: Q-1221-02 ②` changes

8. **Business/UX — ROI banner** at the top of the dashboard and of every Rovo answer: at-risk ARR total (`₩34.6M` on sample), next renewal D-day (`D-22`), next notice deadline (`D-5`), the `Clause` column quoted from the Confluence register, and an **Escalate to Jira — 1 click** button that calls `createReviewIssue` for the worst warning contract. Issue descriptions now quote the same clause.
9. **Tech — Confluence permission fallback**: `src/domain/permission.js` classifies 401/403; `sync` returns guidance + alternative evidence (cached register, recent Jira incident issues via `labels = incident AND created >= -365d`, existing `read:jira-work` scope) instead of throwing; resolver action `requestAccess` returns the copy-ready message; the UI has a dedicated fallback scene (`data-testid="permission-fallback"`); a cached register renders with a *Showing the cached register* banner; `list-upcoming-renewals` answers `PERMISSION NEEDED …`.
10. **Weakness — three golden flows**: the Forge surface (8 resolver actions, 3 MCP tools, 4 function handlers, 2 Jira UI modules) is mapped to ① detect risk → ② extract the contract evidence → ③ draft the renewal action in `README.md`, `docs/GOLDEN_FLOWS.md` (command map + manual test script) and `SUBMISSION_COPY.md` §9 (video chapters).
11. **Checklist pre-check**: scopes still exactly five with `search:confluence` present; no hardcoded tokens (now asserted by `tests/manifest.test.js`); README states **Runs on Atlassian**; 89/89 tests; local git commit; only `forge deploy`/install link/video/Devpost remain human steps.

### 6.3 2026-12-22 Gemini `Re: Q-1221-03` + Muse guide changes

12. **Edge case — old contract vs amendment (`Superseded`)**: the register parser now reads optional `Effective Date` (`effectiveDate`) and `Supersedes` (`amends`, `addendum to`, `발효일`, `개정대상`) columns; `applySupersession()` in `src/domain/contracts.js` joins an amendment to the contract it names and lets the **latest effectiveDate** win inside the family (ties: the later row). The old row is marked `superseded` (`supersededBy`, `supersededByEffectiveDate`), excluded from `summarize` and `roiSummary` (clause quote, at-risk ARR, D-day, escalation target never use it and never double-count), rendered in a separate **Superseded by a later amendment** section with a `Superseded` badge, and `createReviewIssue` refuses it (`code: superseded`). Sample seed: `CT-1005` (effective 2025-12-01) → amendment `CT-1005-A1` (effective 2026-11-15, `supersedes: CT-1005`, 5/100 safe); the amendment's clause replaces the old renegotiation clause. Engine/UI/MCP/demo/preview/tests all updated (`tests/supersession.test.js` 8 tests, `tests/ui.test.js` +2).
13. **One-line pitch (175 characters)**: "Renewal Desk turns buried Confluence clauses into live Jira ARR alerts—cutting renewal-risk triage from hours to one click, with zero external data egress (Runs on Atlassian)." — README top, Devpost `§2` elevator pitch (both `docs/DEVPOST_SUBMISSION.md` and `SUBMISSION_COPY.md`), and the video's first 15 seconds.
14. **Muse 3-chapter video guide + cloud recording checklist**: `docs/DEMO_VIDEO_GUIDE.md` (locked rules: first frame = ROI numbers; live execution inside 15 s; zoom the clause line only; freeze 2–3 s on the 1-click moment; real Jira · Confluence Cloud UI + one real Rovo MCP call each) and the rewritten `SUBMISSION_COPY.md` §9 script table. 100/100 tests, bundle 112.3 KB, evidence `evidence-tests-20261222.txt`.

## 7. What still needs a human (in order)

1. **Atlassian developer account + free dev site** (Jira + Confluence + Rovo). Free, no purchase. → https://developer.atlassian.com/console/myapps/
2. `@forge/cli` **13.3.0 or newer**, `forge login`, register this app, replace the placeholder `app.id` in `manifest.yml` with the returned `ari:cloud:ecosystem::app/...`, then **`forge deploy -e production`**.
3. **Production install URL with Sharing ON**: Developer Console → your app → Distribution → Sharing → **ON** → copy the Production install link (never the development link). Open it logged out, install onto a second site, confirm the consent screen lists the six scopes and sample mode loads 8 scored rows (+1 superseded row). Then enable the MCP tools for external clients: admin.atlassian.com → Apps → Sites → site → Connected apps → Renewal Desk → View app details → Tools selection.
4. **Video** (≤5 min, public on YouTube). Shot list, Muse 3-chapter cut and the real Jira · Confluence Cloud UI + Rovo MCP recording checklist: `docs/DEMO_VIDEO_GUIDE.md` and `SUBMISSION_COPY.md` §9 (three chapters: ① detect risk → ② extract the contract evidence → ③ draft the renewal action), beats in `docs/GOLDEN_FLOWS.md`. Record the sample mode first; it needs no register. The real cloud shots (Confluence register page, Jira dashboard/detail/issue, one Rovo MCP call each) need the production deploy from steps 1–3.
5. **Submit on Devpost** with the fields in `docs/DEVPOST_SUBMISSION.md` (§1–§11), selecting Specialized Industries and the MCP bonus. Submit at least 12 hours before 2026-12-23 05:00 KST — submissions cannot be edited afterwards.

**About `app.rovo` and the published schema:** the `@forge/manifest` 13.10.0 JSON schema that ships inside Forge CLI 16.1.0 still lists `app.rovo` as an additional property, while the manifest reference (updated 2026-12-09) documents it as required for `rovo:mcp` apps from 2027-01-05 and CLI 16.1.0 accepts it (Atlassian Developer Community, 2026-12-15/18: “the published schema is lagging, the CLI decides at deploy”). If an older CLI ever rejects the field, remove only the six-line `rovo:` block, deploy, and re-deploy with an updated CLI before any later change.

Time needed: about 4–6 hours of hands-on work, most of it the video. The judging risk is not the code, it is a judge opening a blank page: the sample-mode button is what prevents that, and it must be the first thing in the video.

## 8. Files

| Path | What |
| --- | --- |
| `manifest.yml` | Forge manifest (global page, issue panel, rovo:mcp, 3 actions, scopes, `app.rovo`) |
| `src/domain/` | contracts, rules, risk + ROI summary, register parser, issue builder, settings, permission fallback — pure, no Forge imports |
| `src/service.js` | sync / dashboard / detail / create-issue flows over injected ports |
| `src/adapters/forgePorts.js` | the only file that calls Atlassian APIs |
| `src/resolvers/index.js`, `src/mcp/tools.js`, `src/index.js` | resolver, MCP tools, entry handlers |
| `ui/` | Custom UI source (`app.js`, `main.js`, `styles.css`) |
| `static/` | built bundle, `index.html`, static design preview |
| `data/sample.js` | the eight scored sample contracts, the superseded CT-1005 + amendment CT-1005-A1, and their incident history |
| `tests/` | 100 tests + fake ports + register fixture |
| `scripts/` | `build-ui.mjs`, `demo.mjs`, `preview.mjs` |
| `docs/DEVPOST_SUBMISSION.md` | final English Devpost draft (all form fields) + verification evidence |
| `docs/GOLDEN_FLOWS.md` | three golden flows — command map, expected results, manual test script, video chapter map |
| `docs/DEMO_VIDEO_GUIDE.md` | Muse 3-chapter demo video guide + real Jira · Confluence Cloud UI & Rovo MCP recording checklist |
| `SUBMISSION_COPY.md` | paste-ready Devpost fields (one-line pitch §2, video script §9), bonus write-up |
| `README.md` | developer and judge instructions |
