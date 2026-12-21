# Paste sheet — Codegeist 2026 submission form

Every block below is ready to copy into the Devpost form in order. Nothing here
contains a secret, a real customer name, or a trademark of another company.
The final English copy, aligned 1:1 with the 2026-12-20 code and test run, is
kept in [`docs/DEVPOST_SUBMISSION.md`](./docs/DEVPOST_SUBMISSION.md) (§1–§11 there
mirrors §1–§10 below, with the Elevator pitch trimmed to 195 characters).

---

## 1. Project name

```
Renewal Desk for Manufacturing
```

## 2. Elevator pitch (≤200 characters)

```
Manufacturers renew dozens of vendor contracts a year from spreadsheets. Renewal Desk scores each renewal in Jira with seven rules, with the evidence, and opens the review issue filled in.
```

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
Renewal Desk installs into Jira and Confluence. From a Confluence contract register page it reads one row per contract: vendor, item, current and new unit price, current and new term, renewal date, notice deadline, auto-renewal flag, penalty rate, sole-source flag, alternative suppliers, and the contract clause. From Jira it reads incident issues linked to that vendor in the last twelve months.

The dashboard opens with an ROI banner: the at-risk ARR total (the annualised renewal value of warning contracts), the next renewal D-day, the next notice deadline, a quote of the contract clause from the worst at-risk contract, and a one-click "Escalate to Jira" button. The same line leads every Rovo answer.

Seven rules turn those facts into a score from 0 to 100 and a grade — safe, watch, warning. Every point carries its own evidence: the rule id, the input values, the formula, and a link to the Confluence page or the Jira issue it came from. When an input is empty the rule is skipped and the row is marked "needs checking" — an empty cell is never scored as safe.

One click creates a renewal review issue whose description already contains the score, the reason for every point, the clause quote, the source links and the checklist for that grade. If a review issue already exists for that contract and renewal year, the app opens it instead of creating a duplicate.

If the Confluence page is not shared with the account, the app does not crash: it explains how to request access (with a ready-to-send message), shows the cached register if there is one, and lists recent Jira incident issues as alternative evidence.

First run is a three-step wizard: pick the register page (or press "Start with sample data"), set thresholds and the Jira project, sync. Sample mode is one click and seeds eight contracts that cover every rule, three grades and the missing-input path, so the product can be seen working without a register.

The same engine is exposed as three MCP tools, so a Rovo agent — or any MCP client — can list the renewals inside a window, explain one contract's score rule by rule, and open the review issue without touching the UI.
```

## 6. How we built it

```
Forge with Node 24 — a Jira global page and issue panel in Custom UI, three rovo:mcp actions, and functions in plain JavaScript with no framework. Everything runs on Atlassian's Forge runtime: no external egress, no external permissions, no secrets (Runs on Atlassian).

The rule engine, the register parser, the issue builder, the ROI summary and the permission-fallback classification are pure functions with no Forge imports, so the whole product logic runs in a test suite outside Atlassian: 89 tests with node:test, including hand-computed scores, every rule boundary, a parser fixture written in Confluence storage format, and jsdom tests that click through the dashboard, the ROI banner escalation, the detail view, the permission fallback scene and the review issue against the real resolver with only the Forge bridge faked.

The Forge surface is one thin adapter: Confluence page read, Confluence page search, Jira JQL for incidents and duplicates, Jira issue create. Settings and the cached register live in Forge app storage, so nothing leaves the site.

The manifest declares app.rovo metadata because apps with rovo:mcp cannot be deployed without it from 5 January 2027, which is inside the judging window.
```

## 7. Challenges

```
The hardest part was the judge's first five minutes. A Hackathon app is installed on someone else's site with someone else's data, so an empty table is the default outcome. That shaped three decisions: sample mode is one click and loads eight contracts that produce three different grades; every missing cell becomes a visible "needs checking" state instead of a zero; and the parser reports which rows it could not read, with the row number, instead of silently dropping them.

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

## 9. Video (≤5 minutes, public on YouTube) — three chapters, three golden flows

Recording order and narration. Record the sample data first — no register needed. The chapters map 1:1 to the three golden flows in `README.md` / `docs/GOLDEN_FLOWS.md`: ① detect risk → ② extract the contract evidence → ③ draft the renewal action.

| Time | Chapter (flow) | What is on screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:35 | **① Detect risk** | Renewal Desk global page, sample data loads 8 contracts | "Manufacturers renew the same vendor contracts every year. Renewal Desk reads the contract register in Confluence, scores each renewal with seven rules, and puts the evidence into a Jira review issue. Three moments: detect the risk, show the contract evidence, draft the action." |
| 0:35–1:15 | **① Detect risk** | Top ROI banner: at-risk ARR `₩34.6M`, next renewal `D-22`, next notice `D-5`, CT-1002 clause quote. Five counters, eight rows, three grades | "The top line is the whole business case: thirty-four point six million won of annual contract value sits in warning contracts, the next renewal is in twenty-two days, and notice is due in five. The clause quote comes straight from the Confluence register." (D-days follow the recording date; the ARR total does not.) |
| 1:15–1:45 | **② Extract evidence** | Detail: open CT-1004 | "Sixty-eight out of one hundred. Six days to notice, twenty-five points. Nine point eight percent price increase, five points — here is the formula. Term goes from twelve to thirty-six months: fifteen points. Two incidents last year: eight. Every point can be checked against the page or the issue it came from." |
| 1:45–2:10 | **② Extract evidence** | Clause quote on CT-1004; open CT-1006 (needs checking) | "The clause is quoted right here: auto-renews for thirty-six months unless written notice is given fifteen days before expiry. This other row has two empty cells — the app refuses to score them and says which rules were skipped." |
| 2:10–2:35 | **② Extract evidence** (optional 10 s cut) | Permission fallback scene (static preview or a page not shared) | "If the Confluence page is not shared, the app asks for access with a ready-to-send message and keeps working on the cached register and Jira incidents." |
| 2:35–3:25 | **③ Draft the action** | Press **Escalate to Jira — 1 click** on the banner → Jira issue opens; press again → same issue | "One click. The issue already has the score, every reason with its formula, the clause, the source links and the checklist — due on the notice deadline. Click again: it opens the same issue instead of making a second one." |
| 3:25–4:05 | **③ Draft the action** (Rovo) | Rovo agent calling the three tools | "The same engine is three MCP tools. Ask for renewals inside thirty days — the answer leads with the same ROI line — ask why one is a warning with its clause, and ask it to open the review issue." |
| 4:05–4:30 | Close | Back to dashboard | "Deterministic, sourced, Runs on Atlassian — no external egress, no secrets — and inside Jira where the renewal already lives. Next is Teamwork Graph." |

Rules for the recording: no third-party music (silence or a licensed track), no customer names, no browser tabs with personal data, and stay under 5:00 — judges are not required to watch past it.

## 10. Built with

```
forge, javascript, nodejs, custom-ui, forge-api, forge-bridge, esbuild, node-test, jsdom, jira-cloud, confluence-cloud, rovo-mcp, jql, cql
```

## 11. Internal note (do not paste)

The earlier draft said "TypeScript, React with AtlasKit". The code that ships is plain JavaScript with a Custom UI (esbuild bundle), because that is what could be built and tested here without a bundler pipeline; the look follows Atlassian's design language (colour palette, three-grade colour system, 8px grid). Keep the copy above honest to what actually ships.
