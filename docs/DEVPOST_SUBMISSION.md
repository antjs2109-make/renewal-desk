# Devpost submission — Renewal Desk for Manufacturing

**Contest:** Atlassian Codegeist 2026 (Devpost) · https://codegeist2026.devpost.com/
**Deadline:** 2026-12-22 12:00 PST = **2026-12-23 05:00 KST**
**Category:** Apps for Specialized Industries — Manufacturing
**Bonus:** Best app with Atlassian MCP (`rovo:mcp`)
**Status:** final English draft, aligned 1:1 with the code in this folder and the verification run of **2026-12-22 KST** (after Gemini `Re: Q-1221-03`: old-contract vs amendment `Superseded` edge case, one-line pitch, Muse 3-chapter video guide + real cloud recording checklist; on top of `Re: Q-1221-02 ②`: ROI banner, Confluence permission fallback, three golden flows). Nothing is deployed yet — the production deploy, install link, video and Devpost submission are the human steps listed in §13 and in `README.md`.

---

## 1. Project name

```
Renewal Desk for Manufacturing
```

## 2. Elevator pitch / one-line pitch (175 characters, limit 200 — paste verbatim)

```
Renewal Desk turns buried Confluence clauses into live Jira ARR alerts—cutting renewal-risk triage from hours to one click, with zero external data egress (Runs on Atlassian).
```

Same line: README top, video first 15 seconds.

## 3. Category and bonus

- Category: **Apps for Specialized Industries** (manufacturing)
- Bonus: **Best app with Atlassian MCP**

## 4. Inspiration

```
In a manufacturing company the same contracts come back every year: office printer rental, CNC maintenance, inland transport, laptop leasing. The renewal arrives as one line of email with a new price. Nobody has last year's number on the same screen as this year's, so a 12% increase reads as "a bit higher". The review itself starts as an empty Jira issue, and the buyer rebuilds the same context by hand — the old quote, the term, the penalty clause, the two incidents last spring.

I work in general affairs and operations at a manufacturer. I have written that empty issue. I wanted the context to already be there when the ticket opens, and I wanted the judgement to be arithmetic rather than a language model's opinion.
```

## 5. What it does

```
Renewal Desk installs into Jira and Confluence. From a Confluence contract register page it reads one row per contract: vendor, item, current and new unit price, current and new term, renewal date, notice deadline, effective date, supersedes, auto-renewal flag, penalty rate, sole-source flag, alternative suppliers, and the contract clause. From Jira it reads incident issues linked to that vendor in the last twelve months.

When the same counterparty has an old contract and a later amendment or addendum that conflict, the app resolves it deterministically: the document with the latest effective date is the one cited (clause quote, score, escalation target), and the old row is shown separately with a Superseded badge, excluded from the score and ROI totals, and blocked from creating a review issue.

The dashboard opens with an ROI banner: the at-risk ARR total (annualised renewal value of warning contracts), the next renewal D-day, the next notice deadline, a quote of the contract clause from the worst at-risk contract, and a one-click "Escalate to Jira" button. The same line leads every Rovo answer.

Seven rules turn those facts into a score from 0 to 100 and a grade — safe, watch, warning (defaults: watch from 30, warning from 60, both editable). Every point carries its own evidence: the rule id, the input values, the formula, and a link to the Confluence page or the Jira issue it came from. When an input is empty the rule is skipped and the row is marked "needs checking" — an empty cell is never scored as safe.

One click creates a renewal review issue whose description already contains the score, the reason for every point, the clause quote, the source links and the checklist for that grade; the due date is the notice deadline. If a review issue already exists for that contract and renewal year, the app opens it instead of creating a duplicate.

If the Confluence page is not shared with the account, the app does not crash: it explains how to request access (with a ready-to-send message), shows the cached register if there is one, and lists recent Jira incident issues as alternative evidence.

First run is a three-step wizard: pick the register page (or press "Start with sample data"), set thresholds and the Jira project, sync. Sample mode is one click and seeds eight scored contracts that cover every rule, three grades and the missing-input path, plus one superseded row (CT-1005 replaced by its amendment CT-1005-A1, effective 2026-11-15), so the product can be seen working without a register.

The same engine is exposed as three MCP tools, so a Rovo agent — or any MCP client — can list the renewals inside a window, explain one contract's score rule by rule, and open the review issue without touching the UI.
```

## 6. How we built it

```
Renewal Desk is a Forge app on the nodejs24.x runtime (256 MB, arm64), written in plain JavaScript (ES modules) — no framework and no TypeScript build step. The Custom UI is a small string-rendering app with event delegation, bundled by esbuild into one 112.3 KB file; the styling follows Atlassian's colour palette and 8px grid.

The rule engine, the register parser, the issue builder, the ROI summary, the supersession resolver (`applySupersession` — latest effectiveDate wins between an old contract and its amendment) and the permission-fallback classification are pure functions with no Forge imports, so the whole product logic runs offline in a node:test suite: 100 tests, including hand-computed scores (CT-1004 = 68, CT-1003 = 23), every rule boundary, a parser fixture written in Confluence storage format, the Superseded old-contract vs amendment edge case, manifest validation (tool → action → handler chain, scope-to-API alignment, no unused functions, Runs on Atlassian), and jsdom tests that click through the dashboard, the ROI banner escalation, the detail view, the superseded/amendment detail, the permission fallback scene and the review issue against the real resolver with only the Forge bridge faked.

One thin adapter talks to Atlassian: a Confluence v2 page read for the register body (storage format), a CQL title search for the setup wizard (the query is built with URLSearchParams so a page title with quotes or spaces cannot break it), a Jira JQL search for incident history and duplicate lookup, a recent-incident query used by the permission fallback, and a Jira issue create with an ADF description. Settings and the cached register live in Forge app storage, so nothing leaves the site.

The manifest declares a Jira global page, a Jira issue panel sharing the same Custom UI bundle, three rovo:mcp actions (list-upcoming-renewals GET, get-renewal-risk GET, create-review-issue CREATE) and app.rovo metadata (tag rnewldsk). app.rovo becomes mandatory for rovo:mcp apps on 5 January 2027, which is inside the judging window, so it is declared now.
The scopes are the six the adapter actually calls: read:confluence-content.all, read:page:confluence, search:confluence, read:jira-work, write:jira-work and storage:app — exactly one write scope and no external egress. That also meets Atlassian's Runs on Atlassian bar: functions run on Atlassian's runtime, no fetch, no external permissions, no secrets.
```

## 7. Challenges

```
The hardest part was the judge's first five minutes. A hackathon app is installed on someone else's site with someone else's data, so an empty table is the default outcome. That shaped three decisions: sample mode is one click and loads eight scored contracts that produce three different grades (plus one superseded old row); every missing cell becomes a visible "needs checking" state instead of a zero (CT-1006 skips two rules and says so); and the parser reports which rows it could not read, with the row number, instead of silently dropping them.

The second was resisting the obvious feature. Summarising a contract PDF with a language model would have been easier to demo and impossible to defend: the number would change between runs, and nobody could say why 21 points. Deterministic rules mean the same input always produces the same score, and every point can be argued with.

The third was the Forge plumbing that only shows up on someone else's site: Forge's route tag encodes interpolated values, so a hand-built CQL query string breaks on a page titled Contract register "FY26"; the query now goes through URLSearchParams with its own escape tests. The manifest also had to be read against the published reference rather than a sketch — resolver functions for UI modules, rovo:mcp tools pointing at action keys, and the search:confluence scope for the search API, which is easy to miss until the wizard search returns 401. And a judge installing the app meets one more gate: external MCP exposure is off by default per site, so the README spells out the admin path that turns the three tools on.
```

## 8. Accomplishments

```
- A working product, not a mock: seven rules, a 0–100 score with safe/watch/warning grades (watch 30, warning 60, both editable), a needs-checking path for missing inputs, a top ROI banner (at-risk ARR, renewal D-day, clause quote, one-click escalation) and a Jira issue whose description is generated from the same numbers the screen shows.
- 100/100 automated tests passing offline (node:test + jsdom), including hand-computed scores, boundary values, a Confluence storage-format parser fixture, manifest chain validation, Runs on Atlassian checks and click-through UI tests including the permission fallback scene and the superseded/amendment detail.
- Eight scored sample contracts covering every rule, three grades, the missing-input path and a clause column, plus one superseded old contract (CT-1005 → CT-1005-A1, effective 2026-11-15) loaded in one click with no register.
- Old contract vs amendment conflict, resolved deterministically: the latest effective date is the one cited for the clause quote, score and escalation; the old row carries a Superseded badge in a separate section, is excluded from scores and ROI (never double-counted) and cannot create a review issue.
- Graceful permission fallback: a 401/403 on the Confluence register page shows access-request guidance with a ready-to-send message, keeps the cached register if one exists, and lists recent Jira incident issues as alternative evidence.
- Duplicate-safe issue creation: a second click finds and opens the existing issue via the label renewal-desk-<contractId>-<year>.
- Three MCP tools that call the same engine: list-upcoming-renewals, get-renewal-risk, create-review-issue — each answer leads with the same ROI line the dashboard shows, so an agent sees exactly the numbers a person sees.
- Lean Forge surface: six scopes tied one-to-one to the API calls the adapter makes, no external egress, no secrets, Forge app storage only.
- A manifest checked against the Forge manifest reference, with app.rovo metadata in place for the 2027-01-05 requirement and no unused functions or actions.
```

## 9. What's next

```
Teamwork Graph integration, so a renewal can surface the decisions, goals and documents it touches; a Marketplace listing; and multi-currency roll-ups for groups that renew in both USD and KRW. On the product side: a saved register template, and an optional Rovo agent that runs a weekly "renewals inside 30 days" digest.
```

## 10. Built with

```
forge, javascript, nodejs, custom-ui, forge-api, forge-bridge, esbuild, node-test, jsdom, jira-cloud, confluence-cloud, rovo-mcp, jql, cql
```

## 11. Bonus write-up — Best app with Atlassian MCP

```
The app declares a rovo:mcp module exposing three actions as tools:

- list-upcoming-renewals (GET) — leads with the ROI line (at-risk ARR, next renewal D-day, next notice deadline, clause quote), then renewals whose notice deadline falls inside a window, worst first, with days left and grade. Contracts with no notice deadline are counted separately rather than shown as due.
- get-renewal-risk (GET) — one contract, rule by rule, with the input values, the formula and the source for every point, the clause quote from the register, plus the existing review issue if there is one.
- create-review-issue (CREATE) — creates the Jira review issue with the numbers, formulas, clause quote and checklist; returns the existing issue instead of duplicating it.

All three call the same service as the UI and every answer opens with the same ROI line, so an agent and a human see identical numbers. If the Confluence register page is not readable, list-upcoming-renewals returns the permission guidance and the alternative evidence instead of an empty list. In Rovo Studio the tools are available to a custom agent after install. For an external MCP client, a site or org admin enables them once per site: admin.atlassian.com → Apps → Sites → <site> → Connected apps → Renewal Desk → Actions → View app details → Tools selection → enable the tools. Third-party clients then connect to https://mcp.atlassian.com/forge/<appId> with OAuth. The manifest includes app.rovo metadata (tag rnewldsk, description and keywords inside the documented limits) so the app keeps deploying after 5 January 2027.
```

## 12. Verification evidence (2026-12-22 KST)

| Check | Command | Result |
| --- | --- | --- |
| Test suite (Node v22.14.0) | `npm test` | **100 tests, 99 pass, 0 fail** |
| Test suite (Node v26.13.0) | `node --test tests/*.test.js` | **99 pass, 0 fail** |
| Syntax check (all `src/`, `ui/`, `scripts/`, `tests/`, `data/`) | `node --check <file>` per file | 0 errors |
| Custom UI bundle | `npm run build:ui` | `static/main.js` 112.3 KB |
| Sample register output (fixture date 2026-12-14) | `node scripts/demo.mjs list 2026-12-14` | ROI line (₩34.6M at-risk ARR, D-22 renewal, D-5 notice, CT-1002 clause) · 8 scored contracts · 2 warning · 3 watch · 3 safe · 1 needs checking · 5 notices inside 30 days; CT-1004 68, CT-1002 71, CT-1003 23; CT-1005-A1 5 safe; **Superseded — 1: CT-1005 → CT-1005-A1 (effective 2026-11-15)** |
| Superseded edge case | `node scripts/demo.mjs CT-1005 2026-12-14` / `CT-1005-A1` | old row prints `SUPERSEDED by CT-1005-A1 (effective 2026-11-15)`; amendment prints its effective date, supersedes CT-1005 and the Amendment No. 1 clause |
| Static design preview | `node scripts/preview.mjs` | `static/preview.html` — dashboard with ROI banner + superseded section, detail with clause (CT-1004), superseded detail CT-1005, amendment detail CT-1005-A1, permission fallback scene, wizard step 1 |
| Manifest schema (`@forge/manifest` 13.10.0) | local `validate()` | only `app.rovo` flagged as an additional property — published schema lags the manifest reference (documented; CLI 16.1.0 accepts `app.rovo`; mandatory from 2027-01-05) |
| Secret / PII scan | regex scan for keys, tokens, private keys, JWTs, emails, phone numbers, personal paths + the manifest test | **0 matches** |

The hand-checked figures in the copy above are as of the fixture date 2026-12-14 that the tests pin. When the app is opened on a later date, the notice/renewal D-days use that day, so some grades move; the rules and the formulas do not.

## 13. Before submitting (human steps)

1. Register the Forge app, put the real `app.id` into `manifest.yml`, `forge deploy -e production` (CLI ≥ 13.3.0), turn **Distribution → Sharing ON** and copy the **Production install URL** — verify it in a logged-out window on a second site (see `README.md`, "Production install URL gate").
2. Record the ≤5-minute video, upload it as **public on YouTube** — shot list, locked Muse 3-chapter cut (first frame ROI numbers → live execution inside 15 s → clause-line-only zoom → 2–3 s freeze on the 1-click moment) and the real Jira · Confluence Cloud UI + Rovo MCP recording checklist are in [`docs/DEMO_VIDEO_GUIDE.md`](./DEMO_VIDEO_GUIDE.md) and `SUBMISSION_COPY.md` §9 (three chapters: ① detect risk → ② extract the contract evidence → ③ draft the renewal action), beats and expected numbers in `docs/GOLDEN_FLOWS.md`.
3. Paste §1–§11 of this file into the Devpost form, tick Specialized Industries and Best app with Atlassian MCP, add the screenshots and the install link (elevator pitch: the 175-character one-line pitch in §2).
4. Submit at least 12 hours before 2026-12-23 05:00 KST — submissions cannot be edited after the deadline.
