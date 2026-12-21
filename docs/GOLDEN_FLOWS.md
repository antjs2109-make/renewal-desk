# Renewal Desk — Three Golden Flows

The Forge surface is small and every entry belongs to one of three flows a
procurement team runs in every renewal cycle. This is the map judges, testers
and the demo video use.

- **17 surface entries** — 8 resolver actions (`getDashboard`, `getContract`,
  `sync`, `findRegisters`, `createReviewIssue`, `getSettings`, `saveSettings`,
  and `requestAccess` added with the permission fallback), 3 MCP tools
  (`list-upcoming-renewals`, `get-renewal-risk`, `create-review-issue`), 4
  function handlers (`resolver`, `mcp-list`, `mcp-risk`, `mcp-create`) and 2
  Jira UI modules (`jira:globalPage`, `jira:issuePanel`).
- **Same engine for UI and Rovo:** both surfaces call `src/service.js`, so the
  numbers, grades and evidence are identical.

| | Flow ① Detect risk | Flow ② Extract the contract evidence | Flow ③ Draft the renewal action |
| --- | --- | --- | --- |
| Question answered | *What is at risk, and when?* | *Why is it at risk, and what does the contract say?* | *What do I do about it, already written?* |
| UI entry | Jira global page (`jira:globalPage`) → dashboard + ROI banner | Click a row → detail screen | ROI banner *Escalate to Jira — 1 click* · detail *Create review issue* · `jira:issuePanel` on the created issue |
| Rovo entry | `list-upcoming-renewals` | `get-renewal-risk` | `create-review-issue` |
| Resolver actions | `getDashboard`, `getContract`, `sync`, `findRegisters`, `getSettings`, `saveSettings` | `getContract`, `requestAccess` | `createReviewIssue` |
| MCP tool → handler | `list-upcoming-renewals` → `mcp-list` | `get-renewal-risk` → `mcp-risk` | `create-review-issue` → `mcp-create` |
| Atlassian APIs (scopes) | Confluence v2 page body `read:confluence-content.all`; page search `search:confluence`; incident JQL `read:jira-work`; settings/cache `storage:app` | Confluence register link + Jira incident keys already read in ①; fallback re-uses cached data and a recent-incident JQL (`read:jira-work`) | Jira issue create `write:jira-work`; duplicate lookup `read:jira-work` |
| Output | ROI banner (at-risk ARR, next renewal D-day, next notice D-day), 8 graded rows | 7 rule cards with inputs/formulas/sources, clause quote, missing-input flag, permission fallback scene | Jira Task with score, formulas, clause quote, checklist, due date; dedupe label |
| What the judge should notice | Business value in one line: `₩34.6M` at-risk ARR · `D-22` · `D-5` | Deterministic arithmetic with evidence — not an LLM opinion; clause quoted from Confluence | One click produces a complete ticket; a second click never duplicates |

---

## Flow ① — Detect risk

**Goal.** Turn a Confluence contract register into a ranked risk list and a
one-line ROI banner.

**Commands exercised**

1. `jira:globalPage` → resolver `getDashboard` → `getSettings` (first run:
   `lastSyncStatus: never` opens the wizard).
2. `findRegisters` (CQL title search, `search:confluence`) → `saveSettings` →
   `sync` (Confluence v2 page body `read:confluence-content.all`, table parser,
   incident JQL `read:jira-work`).
3. Rules R1–R7 score each contract; `risk.js` sums, caps at 100 and grades
   `warning` (≥60) / `watch` (≥30) / `safe`; `roiSummary` builds the banner.
4. Rovo path: `rovo:mcp` → `list-upcoming-renewals` → `mcp-list` → the same
   `getDashboard`, printed with the same ROI line on top.

**Expected result on sample data (as of 2026-12-14)**

- `At-risk ARR ₩34.6M` — 2 warning contracts; `watch ₩30.6M`.
- `Next renewal D-22 · 2027-01-05 · CT-1004 SK Networks`.
- `Next notice deadline D-5 · 2026-12-19 · CT-1001 Hanwha Office Solutions`.
- 8 scored rows, worst first: CT-1002 71 warning, CT-1004 68 warning, CT-1001 52
  watch, CT-1008 50 watch, CT-1006 38 watch (needs checking), CT-1007 27 safe,
  CT-1003 23 safe, CT-1005-A1 5 safe.
- Separate **Superseded** section (excluded from the score and ROI): `CT-1005` →
  superseded by `CT-1005-A1` (effective 2026-11-15), badge `Superseded`.
- Rovo: the first line of `list-upcoming-renewals` is
  `RENEWAL DESK ROI — at-risk ARR ₩34.6M across 2 warning contract(s) · watch ₩30.6M · next renewal D-22 2027-01-05 (CT-1004 SK Networks) · next notice D-5 2026-12-19 (CT-1001) · clause CT-1002: "Auto-renews for a further 24 months…" · 1-click escalate: call create-review-issue with contractId CT-1002`
  followed, after the rows, by a note that 1 superseded register row is excluded.

**Demo beat (≈60 s).** Open the app on sample data, point at the three banner
numbers and the clause quote, then scroll the eight scored rows and the separate Superseded section.

**Tests.** `tests/rules.test.js`, `tests/risk` coverage in
`tests/service.test.js`, `tests/roi.test.js`, `tests/mcp.test.js` (`list
tool…`), `tests/ui.test.js` (dashboard + ROI banner).

---

## Flow ② — Extract the contract evidence

**Goal.** Show exactly why a contract scored what it scored, quote the clause
that binds it, and stay useful when Confluence says no.

**Commands exercised**

1. `getContract` (UI row click) or `get-renewal-risk` → `mcp-risk`: returns the
   seven rule cards — rule id, hit/clear/needs-input, points, input values,
   formula, source link (Confluence register URL or Jira incident keys).
2. Clause quote: the `Clause` column of the register is parsed into
   `contract.clause` and shown on the detail screen and in the Rovo answer.
2b. **Old contract vs amendment (Superseded):** the parser also reads optional
   `Effective Date` and `Supersedes` columns; `applySupersession()` picks the
   document with the latest effectiveDate in each family and marks the others
   `superseded`. The ROI banner, MCP answers, score and issue creation all use
   the latest effective document only; the old row shows a `Superseded` badge
   in a separate section and its detail disables *Create review issue*.
3. **Permission fallback** (new): when `sync` gets 401/403 from Confluence,
   `src/domain/permission.js` classifies it, `service.js` builds the fallback
   (guidance + cached register + recent Jira incident issues), the resolver
   action `requestAccess` returns the copy-ready request message, and the UI
   renders the dedicated **permission fallback** scene (`data-testid="permission-fallback"`).
   If a cached register exists, the dashboard keeps rendering the cached rows
   with a *Showing the cached register* banner instead of a blank screen. Rovo
   `list-upcoming-renewals` answers `PERMISSION NEEDED …` with the same
   alternative evidence.
4. `jira:issuePanel` renders the same detail for an issue created in Flow ③.

**Expected result**

- `CT-1004`: 68/100 Warning — R1 +25 (notice in 6 days), R2 +5 (+9.8%),
  R3 +15 (12 → 36 months, 3.00×), R4 +10 (auto-renew), R5 +5 (0.96 month
  penalty), R6 0, R7 +8 (2 incidents); clause *"Auto-renews for 36 months
  unless written notice is given 15 days before expiry. Early termination
  penalty: 8% of remaining contract value…"*.
- `CT-1006`: needs checking — `noticeDeadline`, `newUnitPrice` skipped, score
  38, not called safe.
- `CT-1005-A1`: Kolon Plastics, 5/100 Safe — **Amendment** banner, effective
  2026-11-15, supersedes `CT-1005`; clause *"Amendment No. 1 (effective
  2026-11-15): the annual price review … replaced by a fixed 12-month price
  with a 3% cap …"*. `CT-1005` itself: **Superseded** banner pointing at
  `CT-1005-A1`, original clause marked *Original clause — superseded*,
  *Create review issue* disabled (the resolver refuses with code `superseded`).
- Permission fallback: title `Confluence didn't share the contract register
  with you`, the page link, three steps, a *Get request message* button, the
  cached register line and the recent Jira incident list, plus *Sync again*,
  *Choose another page*, *Use sample data*.

**Demo beat (≈60 s).** Open CT-1004, point at two formulas and a source link,
read the clause quote; open CT-1006 and show the needs-checking banner. Cut to
the permission fallback scene for 8 seconds: "if the page isn't shared, the
app asks for access and shows cached data and Jira incidents instead."

**Tests.** `tests/roi.test.js` (`isPermissionError`, `accessGuidance`),
`tests/supersession.test.js` (engine, latest effectiveDate citation, double-count
guard, service refusal, MCP text, register parse + sync),
`tests/service.test.js` (403 fallback with and without cache, `requestAccess`),
`tests/mcp.test.js` (risk tool clause + ROI line, fallback text),
`tests/ui.test.js` (detail clause, permission fallback scene, cached-register
banner, superseded/amendment detail), `tests/register.test.js` (clause column,
Effective Date/Supersedes), `tests/contracts.test.js`.

---

## Flow ③ — Draft the renewal action

**Goal.** Turn the worst at-risk contract into a ready Jira review issue in one
click, without duplicates.

**Commands exercised**

1. UI: the ROI banner button **Escalate to Jira — 1 click (CT-1002)**
   (`data-action="escalate"`) or **Create review issue** in the detail →
   resolver `createReviewIssue`.
2. Rovo: `create-review-issue` → `mcp-create` → the same `createReviewIssue`.
3. `buildIssueDraft` writes the summary, labels (`renewal`, `renewal-desk`,
   `risk-<grade>`, `renewal-desk-<contractId>-<year>`), due date = notice
   deadline, and an ADF description with the score, every hit with its formula,
   the clause quote, the checklist for the grade and the source links.
4. Duplicate guard: `findReviewIssue` looks up the dedupe label first; a second
   click returns the existing issue instead of creating another.

**Expected result**

- Issue `OPS-9999` (fake port in tests; real Jira key on a site) with summary
  `[Renewal] Daehan Logistics — Inland transport… (warning, 71)`, labels
  including `renewal-desk-CT-1002-2027`, due date `2027-01-04`, and a
  description containing `Risk score 71/100 — WARNING`,
  `Contract clause (Confluence register): "Auto-renews for a further 24
  months…"`, every `+points` reason with its formula and the warning checklist.
- Second click: *Review issue already exists* / `A review issue for this
  renewal already exists: …`.

**Demo beat (≈60 s).** Press *Escalate to Jira — 1 click*, show the created
issue with the clause and checklist, press again to show the duplicate guard;
then in Rovo ask for renewals inside 30 days, why CT-1004 is a warning, and
create the review issue.

**Tests.** `tests/issue.test.js` (description, clause, ADF, labels, due date),
`tests/service.test.js` (create, duplicate, missing project), `tests/mcp.test.js`
(create + second try), `tests/ui.test.js` (ROI banner escalate one-click,
create issue, duplicate).

---

## Manual test script (after deploy, on a site)

1. Install the app from the Production install link → Jira → Apps → Renewal
   Desk → **Start with sample data** → Save → dashboard.
2. **①** Confirm the banner shows `₩34.6M`, `D-22`, `D-5` (values shift with
   today's date for the D-days; the ARR total does not) and the CT-1002
   clause. Confirm 8 scored rows, worst first, and the Superseded section
   (CT-1005 → CT-1005-A1).
3. **②** Open CT-1004 → 7 rule cards, formulas, source links, clause quote.
   Open CT-1005-A1 → Amendment banner (effective 2026-11-15, supersedes
   CT-1005) and its clause; open CT-1005 → Superseded banner and disabled
   create button. Open CT-1006 → needs-checking banner. In Setup, point at a
   Confluence page you cannot view → the permission fallback scene appears with
   guidance, the cached register line and recent Jira incidents; press *Get
   request message*; press *Use sample data* to return.
4. **③** On the dashboard press *Escalate to Jira — 1 click* → the Jira issue
   opens with the clause, formulas, checklist and due date; press again → same
   issue. Open the issue → Renewal risk panel shows the same score.
5. **Rovo** — Rovo Studio agent or external MCP client: call
   `list-upcoming-renewals` (ROI line first), `get-renewal-risk CT-1004`
   (clause in the answer), `create-review-issue CT-1002` (returns the existing
   issue after step 4).

## Video chapter map (see `SUBMISSION_COPY.md` §9 and `docs/DEMO_VIDEO_GUIDE.md`)

Locked cut rules (Re: Q-1221-03): **first frame = the ROI numbers** (`₩34.6M`,
`D-22`, `D-5`, CT-1002 clause); **live execution inside the first 15 s**; **zoom
the clause line only**; **freeze 2–3 s on the 1-click moment**; **real Jira ·
Confluence Cloud UI + one real Rovo MCP call each** in the recorded cut.

| Chapter | Flow | Suggested time |
| --- | --- | --- |
| 1. At-risk ARR in one line (hook: ROI frame → live rows → Superseded section) | ① Detect risk | 0:00–1:15 |
| 2. Every point has a source — and a clause (CT-1004 rules → clause-line zoom → CT-1005-A1 vs CT-1005 → CT-1006 → fallback) | ② Extract the contract evidence | 1:15–2:35 |
| 3. One click to the Jira review issue (freeze on the press → issue → dedupe → Rovo MCP ×3) | ③ Draft the renewal action | 2:35–4:30 |
