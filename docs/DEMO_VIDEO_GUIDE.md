# Renewal Desk — Demo video guide (Muse 3-chapter cut + cloud recording checklist)

**Contest:** Atlassian Codegeist 2026 · **Video limit:** ≤ 5:00, public on YouTube (target ≤ 4:30)
**Script table:** [`SUBMISSION_COPY.md`](../SUBMISSION_COPY.md) §9 · **Beats and numbers:** [`GOLDEN_FLOWS.md`](./GOLDEN_FLOWS.md)
**Status:** guide locked from the Re: Q-1221-03 feedback (Muse 23:10 / 23:40 + Gemini 23:20). Recording and upload are human steps.

## 0. The locked rules (Muse 3-chapter guide)

1. **First frame = the ROI numbers.** Open on the live dashboard's ROI banner — `₩34.6M` at-risk ARR, `D-22` next renewal, `D-5` next notice deadline, clause `CT-1002`. No title card before it; a 1-line title overlay is fine, the numbers must already be on screen at 0:00.
2. **Live execution inside the first 15 seconds.** By 0:15 the viewer must see the real app running (sync chip, rows rendering, a row opening) — not slides, mock-ups or `preview.html`.
3. **Zoom the clause line only.** When the clause quote appears, crop/zoom so the clause line alone fills the frame (banner `roi__clause` or the detail clause box). Never leave the viewer reading a tiny full-page screenshot.
4. **Freeze on the 1-click moment.** On the *Escalate to Jira — 1 click (CT-1002)* press, pause the frame for 2–3 s with a highlight ring around the button and cursor, then cut to the created Jira issue.
5. **First 15 s spoken line (one-line pitch, verbatim):**
   "Renewal Desk turns buried Confluence clauses into live Jira ARR alerts—cutting renewal-risk triage from hours to one click, with zero external data egress (Runs on Atlassian)."
6. **Real cloud evidence is mandatory** — the local test suite alone is not enough. At least once on screen: real Jira Cloud UI, real Confluence Cloud UI, and one real Rovo MCP tool call (§2 checklist).

## 1. Three chapters (≤ 4:30)

| Time | Chapter (golden flow) | On screen | Highlight / narration notes |
| --- | --- | --- | --- |
| 0:00–0:15 | **① Detect risk — hook** | **Frame 1: live ROI banner** (`₩34.6M`, `D-22`, `D-5`, CT-1002 clause). Zoom the ARR number. Cut/scroll to the row table already rendered. | Say the one-line pitch (§0.5). Do not start with a logo or slide. |
| 0:15–1:15 | **① Detect risk** | Jira → Apps → Renewal Desk global page on a real site: 8 scored rows worst-first, 5 counters, then the separate **Superseded by a later amendment — 1** section (`CT-1005 → CT-1005-A1`, effective 2026-11-15). | "Thirty-four point six million won of annual contract value sits in warning contracts; next renewal in twenty-two days, notice due in five. And when an old contract conflicts with its amendment, the latest effective date wins and the old row is marked Superseded." |
| 1:15–1:45 | **② Extract evidence** | Detail: open `CT-1004` (68/100 Warning) — seven rule cards; point at two formulas (R1, R2) and a source link. | Read the arithmetic, not adjectives: "Six days to notice, twenty-five points; nine point eight percent increase, five points — here is the formula." |
| 1:45–2:15 | **② Extract evidence** | **Clause line only, magnified**: crop to the clause quote. Then open `CT-1005-A1` (Amendment banner, effective 2026-11-15) and `CT-1005` (Superseded banner, create button disabled). | "The clause is quoted straight from the Confluence register. The amendment's clause is the one cited — the old row is Superseded and cannot open a review issue." |
| 2:15–2:35 | **② Extract evidence** | `CT-1006` needs-checking banner (two empty cells, rules skipped). Optional 8 s: permission fallback scene (guidance + cached register + Jira incidents). | "An empty cell is never scored as safe — the app says which rules it skipped. If the page isn't shared, it asks for access and keeps working on cached data and Jira incidents." |
| 2:35–3:55 | **③ Draft the action** | **Freeze on the 1-click press**: *Escalate to Jira — 1 click (CT-1002)* → cut to the created Jira issue (score, formulas, clause, checklist, due date) → click again → same issue opens. | "One click. The issue already has the score, every formula, the clause and the checklist, due on the notice deadline. Click again — same issue, no duplicate." |
| 3:55–4:30 | **③ Draft the action — Rovo** + close | Rovo agent (Rovo Studio custom agent or external MCP client): call `list-upcoming-renewals` (ROI line first), `get-renewal-risk CT-1004` (clause in the answer), `create-review-issue CT-1002` (returns the existing issue). Close on the dashboard. | "The same engine is three MCP tools — the answer leads with the same ROI line a person sees. Deterministic, sourced, Runs on Atlassian — no external egress, no secrets." |

Recording rules: 1920×1080 or higher, browser zoom 125–150% so the clause line is readable before any crop; no third-party music (silence or a licensed track); no customer names; close personal tabs, bookmarks and notifications; stay under 4:30 (hard limit 5:00 — judges are not required to watch past it).

## 2. Real Jira · Confluence Cloud UI + Rovo MCP — recording checklist (once, on a real site)

The weakness Gemini flagged: "local tests only" (now 99/99) can lose on the technical/design criteria if the video never shows the Forge production cloud UI. Every box below must be ticked in the recorded cut.

**Cloud UI (not `static/preview.html`, not localhost)**

- [ ] **Production install (Sharing ON)** on a real Atlassian Cloud site (`forge deploy -e production` → Distribution → Sharing ON → Production install URL); the address bar shows `*.atlassian.net`.
- [ ] **Confluence Cloud — contract register page**: the table with the `Clause` column visible, plus `Effective Date` and `Supersedes` columns for `CT-1005` / `CT-1005-A1` (or an equivalent site register you built); scroll to the clause row.
- [ ] **Jira Cloud — global page**: Jira → Apps → Renewal Desk dashboard with the live ROI banner (`₩34.6M`, `D-22`, `D-5`, clause quote) and the **Superseded** section with the `Superseded` badge.
- [ ] **Jira Cloud — detail + issue panel**: open `CT-1004` (7 rule cards, clause quote, source links); open `CT-1005-A1` (Amendment banner) and `CT-1005` (Superseded banner, *Create review issue* disabled); show the **Renewal risk** issue panel on a created issue.
- [ ] **Jira Cloud — one-click escalation**: press *Escalate to Jira — 1 click (CT-1002)* → the created Jira Task opens with score, formulas, clause quote, checklist and due date; press again → the existing issue opens (dedupe label `renewal-desk-CT-1002-2027`).
- [ ] **Confluence permission fallback (optional 8 s)**: point the wizard at a page the account cannot view → guidance, copy-ready request message, cached register, recent Jira incident issues, *Use sample data*.

**Rovo MCP — one real call each (live, not a slide)**

- [ ] Enable the tools for the site (external clients need it once per site): `admin.atlassian.com` → **Apps → Sites → &lt;site&gt; → Connected apps → Renewal Desk → View app details → Tools selection** → enable `list-upcoming-renewals`, `get-renewal-risk`, `create-review-issue`. (Rovo Studio's custom agent tool picker exposes them after install without the admin step.)
- [ ] `list-upcoming-renewals` — captured answer starts with `RENEWAL DESK ROI — …` and lists the renewals inside the window; mention the superseded-row note.
- [ ] `get-renewal-risk CT-1004` — rule by rule with formula, the clause quote, and the existing issue if one exists.
- [ ] `create-review-issue CT-1002` — returns the created issue, or the existing issue after the UI one-click step.
- [ ] Keep the raw call transcript/JSON with the recording in the workspace as evidence (do not paste site URLs into public posts).

**Recording hygiene**

- [ ] 10–20 s: check no personal tabs, bookmarks bar, email/phone notifications, customer names or secrets are visible.
- [ ] Audio: one-line pitch said in the first 15 s; silence or a licensed track only.
- [ ] Length ≤ 4:30; export 1080p; upload as **public on YouTube**.
- [ ] YouTube description includes the one-line pitch, the Production install link (after deploy) and the three-chapter timestamps.

## 3. What the judge should be able to repeat after the video

1. Open the app on sample data → see `₩34.6M`, `D-22`, `D-5`, the CT-1002 clause and the `Superseded` section.
2. Open `CT-1004` → read the rule cards, formulas, source links and clause quote; open `CT-1005-A1` vs `CT-1005` → see the amendment cited, the old row Superseded.
3. Press *Escalate to Jira — 1 click* → a complete Jira issue; press again → no duplicate.
4. Ask Rovo the same three questions → identical ROI line and numbers.
