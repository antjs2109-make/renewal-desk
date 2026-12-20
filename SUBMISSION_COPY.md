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
Renewal Desk installs into Jira and Confluence. From a Confluence contract register page it reads one row per contract: vendor, item, current and new unit price, current and new term, renewal date, notice deadline, auto-renewal flag, penalty rate, sole-source flag, alternative suppliers. From Jira it reads incident issues linked to that vendor in the last twelve months.

Seven rules turn those facts into a score from 0 to 100 and a grade — safe, watch, warning. Every point carries its own evidence: the rule id, the input values, the formula, and a link to the Confluence page or the Jira issue it came from. When an input is empty the rule is skipped and the row is marked "needs checking" — an empty cell is never scored as safe.

One click creates a renewal review issue whose description already contains the score, the reason for every point, the source links and the checklist for that grade. If a review issue already exists for that contract and renewal year, the app opens it instead of creating a duplicate.

The same engine is exposed as three MCP tools, so a Rovo agent — or any MCP client — can list the renewals inside a window, explain one contract's score rule by rule, and open the review issue without touching the UI.
```

## 6. How we built it

```
Forge with Node 24 — a Jira global page and issue panel in Custom UI, three rovo:mcp actions, and functions in plain JavaScript with no framework.

The rule engine, the register parser and the issue builder are pure functions with no Forge imports, so the whole product logic runs in a test suite outside Atlassian: 72 tests with node:test, including hand-computed scores, every rule boundary, a parser fixture written in Confluence storage format, and jsdom tests that click through the dashboard, open a contract, and create the review issue against the real resolver with only the Forge bridge faked.

The Forge surface is one thin adapter: Confluence page read, Jira JQL for incidents, Jira issue create. Settings and the cached register live in Forge app storage, so nothing leaves the site.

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

- list-upcoming-renewals (GET) — renewals whose notice deadline falls inside a window, worst first, with days left and grade. Contracts with no notice deadline are counted separately rather than shown as due.
- get-renewal-risk (GET) — one contract, rule by rule, with the input values, the formula and the source for every point, plus the existing review issue if there is one.
- create-review-issue (CREATE) — creates the Jira review issue with the numbers, formulas and checklist; returns the existing issue instead of duplicating it.

All three call the same service as the UI, so an agent and a human see identical numbers. The manifest includes app.rovo metadata (tag rnewldsk) so the app keeps deploying after 5 January 2027, and the MCP tools can also be reached from a third-party client at https://mcp.atlassian.com/forge/<appId> once a site admin enables exposure.
```

## 9. Video (≤5 minutes, public on YouTube)

Recording order and narration. Record the sample data first — no register needed.

| Time | What is on screen | Narration |
| --- | --- | --- |
| 0:00–0:35 | Renewal Desk global page, sample data | "Every year the same contracts come back with a new price. Renewal Desk reads the contract register in Confluence, scores each renewal with seven rules, and puts the evidence into a Jira review issue." |
| 0:35–1:05 | Setup wizard, step 1 → pick register page → step 2 thresholds → step 3 sync | "Two settings: which Confluence page is the register, and where review issues go. Sample data is one click if you want to look first." |
| 1:05–1:40 | Dashboard: five counters, eight rows, three grades | "Eight contracts, three grades. Warning first. Each row says how many days are left to give notice." |
| 1:40–2:40 | Detail: open CT-1004 | "68 out of 100. Six days to notice, twenty-five points. Nine point eight percent price increase, five points — here is the formula. Term goes from twelve to thirty-six months: fifteen points. Two incidents last year: eight. Every point can be checked against the page or the issue it came from." (Numbers are as of the 2026-12-14 fixture date; the notice line reads 'overdue' if recorded later.) |
| 2:40–3:10 | Open CT-1006 (needs checking) | "This row has two empty cells. The app refuses to score them. It says which rules were skipped — that is the difference between a safe contract and an unknown one." |
| 3:10–3:50 | Click Create review issue → Jira issue opens | "One click. The description has the score, every reason with its formula, the source links and the checklist. Click again: it opens the same issue instead of making a second one." |
| 3:50–4:30 | Rovo agent calling the tools | "The same engine is three MCP tools. Ask for renewals inside thirty days, ask why one is a warning, ask it to open the review issue." |
| 4:30–5:00 | Back to dashboard | "Deterministic, sourced, and inside Jira where the renewal already lives. The next step is Teamwork Graph, so a renewal can show the decisions it touches." |

Rules for the recording: no third-party music (silence or a licensed track), no customer names, no browser tabs with personal data, and stay under 5:00 — judges are not required to watch past it.

## 10. Built with

```
forge, javascript, nodejs, custom-ui, forge-api, forge-bridge, esbuild, node-test, jsdom, jira-cloud, confluence-cloud, rovo-mcp, jql, cql
```

## 11. Internal note (do not paste)

The earlier draft said "TypeScript, React with AtlasKit". The code that ships is plain JavaScript with a Custom UI (esbuild bundle), because that is what could be built and tested here without a bundler pipeline; the look follows Atlassian's design language (colour palette, three-grade colour system, 8px grid). Keep the copy above honest to what actually ships.
