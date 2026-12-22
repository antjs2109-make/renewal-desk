# Paste sheet — Codegeist 2026 submission form

Every block below is ready to copy into the Devpost form in order. Nothing here
contains a secret, a real customer name, or a trademark of another company.
The final English copy, aligned 1:1 with the 2026-12-22 code and test run, is
kept in [`docs/DEVPOST_SUBMISSION.md`](./docs/DEVPOST_SUBMISSION.md) (§1–§11 there
mirrors §1–§10 below). The demo video cut and cloud recording checklist live in
[`docs/DEMO_VIDEO_GUIDE.md`](./docs/DEMO_VIDEO_GUIDE.md).

---

## 1. Project name

```
Renewal Desk for Manufacturing
```

## 2. Elevator pitch / one-line pitch (175 characters, limit 200 — paste verbatim)

```
Renewal Desk turns buried Confluence clauses into live Jira ARR alerts—cutting renewal-risk triage from hours to one click, with zero external data egress (Runs on Atlassian).
```

Use the same line as the video's first spoken line (first 15 s) and in the README.

## 3. Category / bonus (what to tick)

- Category: **Apps for Specialized Industries**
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

The dashboard opens with an ROI banner: the at-risk ARR total (the annualised renewal value of warning contracts), the next renewal D-day, the next notice deadline, a quote of the contract clause from the worst at-risk contract, and a one-click "Escalate to Jira" button. The same line leads every Rovo answer.

Seven rules turn those facts into a score from 0 to 100 and a grade — safe, watch, warning. Every point carries its own evidence: the rule id, the input values, the formula, and a link to the Confluence page or the Jira issue it came from. When an input is empty the rule is skipped and the row is marked "needs checking" — an empty cell is never scored as safe.

One click creates a renewal review issue whose description already contains the score, the reason for every point, the clause quote, the source links and the checklist for that grade. If a review issue already exists for that contract and renewal year, the app opens it instead of creating a duplicate.

If the Confluence page is not shared with the account, the app does not crash: it explains how to request access (with a ready-to-send message), shows the cached register if there is one, and lists recent Jira incident issues as alternative evidence.

First run is a three-step wizard: pick the register page (or press "Start with sample data"), set thresholds and the Jira project, sync. Sample mode is one click and seeds eight scored contracts that cover every rule, three grades and the missing-input path, plus one superseded row (CT-1005 replaced by its amendment CT-1005-A1, effective 2026-11-15), so the product can be seen working without a register.

The same engine is exposed as three MCP tools, so a Rovo agent — or any MCP client — can list the renewals inside a window, explain one contract's score rule by rule, and open the review issue without touching the UI.
```

## 6. How we built it

```
Forge with Node 24 — a Jira global page and issue panel in Custom UI, three rovo:mcp actions, and functions in plain JavaScript with no framework. Everything runs on Atlassian's Forge runtime: no external egress, no external permissions, no secrets (Runs on Atlassian).

The rule engine, the register parser, the issue builder, the ROI summary, the supersession resolver and the permission-fallback classification are pure functions with no Forge imports, so the whole product logic runs in a test suite outside Atlassian: 100 tests with node:test, including hand-computed scores, every rule boundary, a parser fixture written in Confluence storage format, the old-contract vs amendment Superseded edge case, and jsdom tests that click through the dashboard, the ROI banner escalation, the detail view, the superseded/amendment detail, the permission fallback scene and the review issue against the real resolver with only the Forge bridge faked.

The Forge surface is one thin adapter: Confluence page read, Confluence page search, Jira JQL for incidents and duplicates, Jira issue create. Settings and the cached register live in Forge app storage, so nothing leaves the site.

The manifest declares app.rovo metadata because apps with rovo:mcp cannot be deployed without it from 5 January 2027, which is inside the judging window.
```

## 7. Challenges

```
The hardest part was the judge's first five minutes. A Hackathon app is installed on someone else's site with someone else's data, so an empty table is the default outcome. That shaped three decisions: sample mode is one click and loads eight scored contracts that produce three different grades (plus one superseded old row); every missing cell becomes a visible "needs checking" state instead of a zero; and the parser reports which rows it could not read, with the row number, instead of silently dropping them.

The second was resisting the obvious feature. Summarising a contract PDF with a language model would have been easier to demo and impossible to defend: the number would change between runs, and nobody could say why 21 points. Deterministic rules mean the same input always produces the same score, and every point can be argued with.
```

## 8. Bonus write-up — Best app with Atlassian MCP

```
The app declares a rovo:mcp module exposing three actions as tools:

- list-upcoming-renewals (GET) — leads with the ROI line (at-risk ARR, next renewal D-day, next notice deadline, clause quote), then renewals whose notice deadline falls inside a window, worst first, with days left and grade. Contracts with no notice deadline are counted separately rather than shown as due.
- get-renewal-risk (GET) — one contract, rule by rule, with the input values, the formula and the source for every point, the clause quote from the register, and the existing review issue if there is one.
- create-review-issue (CREATE) — creates the Jira review issue with the numbers, formulas, clause quote and checklist; returns the existing issue instead of duplicating it.

All three call the same service as the UI and every answer opens with the same ROI line, so an agent and a human see identical numbers. If the Confluence register page is not readable, list-upcoming-renewals returns the permission guidance and the alternative evidence instead of an empty list. The manifest includes app.rovo metadata (tag rnewldsk) so the app keeps deploying after 5 January 2027, and the MCP tools can also be reached from a third-party client at https://mcp.atlassian.com/forge/<appId> once a site admin enables exposure.
```

## 9. Video (≤5 minutes, public on YouTube) — Muse 3-chapter cut + real cloud recording checklist

Full guide and tick-box checklist: [`docs/DEMO_VIDEO_GUIDE.md`](./docs/DEMO_VIDEO_GUIDE.md).

**Locked rules from Re: Q-1221-03:** ① **first frame = the ROI numbers** (`₩34.6M`, `D-22`, `D-5`, CT-1002 clause) — no title card before them; ② **live execution inside the first 15 s** (actual running screen, never a slide or `preview.html`); ③ **zoom the clause line only** when it is quoted; ④ **freeze 2–3 s on the 1-click moment** (Escalate to Jira press) then cut to the created issue; ⑤ first 15 s spoken line = the one-line pitch verbatim: “Renewal Desk turns buried Confluence clauses into live Jira ARR alerts—cutting renewal-risk triage from hours to one click, with zero external data egress (Runs on Atlassian).” ⑥ **actual Jira · Confluence Cloud UI + one real Rovo MCP call each** must be in the recorded cut (checklist below) — local 100/100 tests alone are not enough for the judges.

Recording order and narration. The chapters map 1:1 to the three golden flows in `README.md` / `docs/GOLDEN_FLOWS.md`: ① detect risk → ② extract the contract evidence → ③ draft the renewal action.

| Time | Chapter (flow) | What is on screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:15 | **① Detect risk — hook** | **Frame 1: live ROI banner** — at-risk ARR `₩34.6M`, next renewal `D-22`, next notice `D-5`, CT-1002 clause quote. Zoom the ARR number; cut to the row table already rendered | One-line pitch verbatim (above), then: “Live, in Jira — here are the numbers first.” |
| 0:15–1:15 | **① Detect risk** | Real Jira Cloud page: 8 scored rows worst-first, five counters, then the separate **Superseded by a later amendment — 1** section (`CT-1005 → CT-1005-A1`, effective 2026-11-15) | “Thirty-four point six million won of annual contract value sits in warning contracts; next renewal in twenty-two days, notice due in five. Where an old contract conflicts with its amendment, the latest effective date wins — the old row is marked Superseded.” (D-days follow the recording date; the ARR total does not.) |
| 1:15–1:45 | **② Extract evidence** | Detail: open `CT-1004` — seven rule cards; point at two formulas (R1, R2) and a source link | “Sixty-eight out of one hundred. Six days to notice, twenty-five points. Nine point eight percent increase, five points — here is the formula. Term goes from twelve to thirty-six months: fifteen points. Two incidents last year: eight.” |
| 1:45–2:15 | **② Extract evidence** | **Clause line only, magnified** (crop to the clause quote). Then `CT-1005-A1` (Amendment banner, effective 2026-11-15) and `CT-1005` (Superseded banner, create disabled) | “The clause is quoted straight from the Confluence register. The amendment's clause is the one cited; the old row is Superseded and cannot open a review issue.” |
| 2:15–2:35 | **② Extract evidence** | `CT-1006` needs-checking banner; optional 8 s permission fallback scene (guidance + cached register + recent Jira incidents) | “An empty cell is never scored as safe — it says which rules were skipped. If the page isn't shared, it asks for access and keeps working on cached data and Jira incidents.” |
| 2:35–3:55 | **③ Draft the action** | **Freeze 2–3 s on the 1-click press**: *Escalate to Jira — 1 click (CT-1002)* → cut to the created Jira issue (score, formulas, clause, checklist, due date) → press again → same issue opens | “One click. The issue already has the score, every formula, the clause and the checklist, due on the notice deadline. Click again: it opens the same issue instead of making a second one.” |
| 3:55–4:30 | **③ Draft the action — Rovo** + close | Rovo agent (Rovo Studio custom agent or external MCP client): `list-upcoming-renewals` (ROI line first) → `get-renewal-risk CT-1004` → `create-review-issue CT-1002`. Close on the dashboard | “The same engine is three MCP tools — the answer leads with the same ROI line a person sees. Deterministic, sourced, Runs on Atlassian — no external egress, no secrets.” |

**Real cloud UI + Rovo MCP checklist (tick every box; details in `docs/DEMO_VIDEO_GUIDE.md` §2):**
- [ ] Confluence Cloud register page (Clause, Effective Date, Supersedes columns)
- [ ] Jira Cloud global page: live ROI banner + Superseded badge section
- [ ] Jira Cloud detail (CT-1004) + issue panel + one-click escalation → created issue
- [ ] Rovo MCP real call once each: `list-upcoming-renewals`, `get-renewal-risk CT-1004`, `create-review-issue CT-1002` (tool name and answer visible on screen)
- [ ] 1080p+, browser zoom 125–150%, no personal tabs/notifications, no customer names, no third-party music, ≤ 4:30, public on YouTube

Rules for the recording: no third-party music (silence or a licensed track), no customer names, no browser tabs with personal data, and stay under 5:00 — judges are not required to watch past it.

## 10. Built with

```
forge, javascript, nodejs, custom-ui, forge-api, forge-bridge, esbuild, node-test, jsdom, jira-cloud, confluence-cloud, rovo-mcp, jql, cql
```

## 11. Internal note (do not paste)

The earlier draft said "TypeScript, React with AtlasKit". The code that ships is plain JavaScript with a Custom UI (esbuild bundle), because that is what could be built and tested here without a bundler pipeline; the look follows Atlassian's design language (colour palette, three-grade colour system, 8px grid). Keep the copy above honest to what actually ships.

Re: Q-1221-03 changes (2026-12-22): Superseded old-contract vs amendment edge case (CT-1005 / CT-1005-A1, latest effectiveDate cited, old row badge), one-line pitch (175 chars) in README / Devpost elevator pitch / video first 15 s, and the Muse 3-chapter video cut + real cloud UI & Rovo MCP recording checklist in `docs/DEMO_VIDEO_GUIDE.md`.
