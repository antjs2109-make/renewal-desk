/**
 * Custom UI application (no framework, no bundler assumptions beyond esbuild).
 *
 * `createApp` takes the bridge `invoke` function, so the whole screen can be
 * driven in a test with a fake bridge. Rendering is string-based; the only
 * imperative code is the event delegation and focus handling.
 */

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const GRADE_LABEL = { warning: 'Warning', watch: 'Watch', safe: 'Safe' };

function scorePill(score, grade, needsChecking) {
  return `<span class="pill pill--${grade}" data-testid="score-${grade}">${score}/100 ${GRADE_LABEL[grade]}</span>${
    needsChecking ? '<span class="pill pill--unknown">needs checking</span>' : ''
  }`;
}

function noticeText(row) {
  if (row.daysToNotice === null) return '<span class="muted">not recorded</span>';
  if (row.daysToNotice < 0) return `<span class="danger">${Math.abs(row.daysToNotice)}d overdue</span>`;
  return `${row.daysToNotice}d left <span class="muted">(${escapeHtml(row.noticeDeadline)})</span>`;
}

function ddayText(days) {
  if (days === null || days === undefined) return '—';
  return days >= 0 ? `D-${days}` : `D+${Math.abs(days)}`;
}

/** Separate section under the scored table: old contracts replaced by a later effective-date amendment. */
function supersededSection(superseded) {
  if (!superseded || !superseded.count) return '';
  const items = superseded.rows
    .map(
      (r) => `<li class="superseded__row" data-testid="superseded-row" data-id="${escapeHtml(r.contractId)}">
        <span class="pill pill--superseded" data-testid="superseded-badge">Superseded</span>
        <strong>${escapeHtml(r.vendor)}</strong> <span class="muted">${escapeHtml(r.item)}</span>
        <span class="muted small">${escapeHtml(r.contractId)} → superseded by ${escapeHtml(r.supersededBy)} (effective ${escapeHtml(r.supersededByEffectiveDate)})</span>
        <button class="btn btn--subtle" data-action="open" data-id="${escapeHtml(r.supersededBy)}">Open ${escapeHtml(r.supersededBy)}</button>
        <button class="btn btn--subtle" data-action="open" data-id="${escapeHtml(r.contractId)}">View old row</button>
      </li>`
    )
    .join('');
  return `<section class="superseded" data-testid="superseded-section">
    <h2>Superseded by a later amendment — ${superseded.count}</h2>
    <p class="muted small">Excluded from the scores and ROI totals. Where an old contract and its amendment conflict, the document with the latest effective date is the one cited.</p>
    <ul class="superseded__list">${items}</ul>
  </section>`;
}

/** Top-of-page ROI banner: at-risk ARR, renewal D-day, clause quote, 1-click escalation. */
function roiBanner(roi, state) {
  if (!roi) return '';
  const n = roi.nextNotice;
  const r = roi.nextRenewal;
  const clause = roi.topClause
    ? `<blockquote class="roi__clause" data-testid="roi-clause">“${escapeHtml(roi.topClause.clause)}”<cite> — ${escapeHtml(
        roi.topClause.contractId
      )} ${escapeHtml(roi.topClause.vendor)}, ${escapeHtml(roi.topClause.sourceLabel)}</cite></blockquote>`
    : '<p class="muted small">No contract clause recorded in the register yet.</p>';
  const esc = roi.escalate;
  return `<section class="roi" data-testid="roi-banner">
    <div class="roi__metrics">
      <div class="roi__metric" data-testid="roi-arr">
        <span class="roi__label">At-risk ARR</span>
        <strong class="roi__num">${escapeHtml(roi.atRiskArrText)}</strong>
        <span class="muted small">${roi.atRiskCount} warning contract(s) · watch ${escapeHtml(roi.watchArrText)}</span>
      </div>
      <div class="roi__metric" data-testid="roi-renewal">
        <span class="roi__label">Next renewal</span>
        <strong class="roi__num">${r ? ddayText(r.daysToRenewal) : '—'}</strong>
        <span class="muted small">${
          r ? `${escapeHtml(r.renewalDate)} · ${escapeHtml(r.contractId)} ${escapeHtml(r.vendor)}` : 'no renewal date in the register'
        }</span>
      </div>
      <div class="roi__metric" data-testid="roi-notice">
        <span class="roi__label">Next notice deadline</span>
        <strong class="roi__num">${n ? ddayText(n.daysToNotice) : '—'}</strong>
        <span class="muted small">${
          n ? `${escapeHtml(n.noticeDeadline)} · ${escapeHtml(n.contractId)} ${escapeHtml(n.vendor)}` : 'no notice deadline in the register'
        }</span>
      </div>
    </div>
    ${clause}
    <div class="roi__action">
      ${
        esc
          ? `<button class="btn btn--primary" data-action="escalate" data-id="${escapeHtml(esc.contractId)}" ${
              state.busy ? 'disabled' : ''
            }>Escalate to Jira — 1 click (${escapeHtml(esc.contractId)})</button>`
          : ''
      }
      <span class="muted small">Creates the review issue with the score, the formulas, this clause and the checklist. A second click opens the same issue.</span>
    </div>
  </section>`;
}

export function renderDashboard(state) {
  const { dash } = state;
  const s = dash.summary;
  const rows = dash.rows
    .map(
      (r) => `<tr data-action="open" data-id="${escapeHtml(r.contractId)}" tabindex="0" class="row row--${r.grade}">
        <td><strong>${escapeHtml(r.vendor)}</strong><br><span class="muted">${escapeHtml(r.item)}</span></td>
        <td>${noticeText(r)}</td>
        <td>${scorePill(r.score, r.grade, r.needsChecking)}</td>
        <td class="right"><button class="btn btn--subtle" data-action="open" data-id="${escapeHtml(r.contractId)}">Open</button></td>
      </tr>`
    )
    .join('');

  const unreadable = dash.unreadable?.length
    ? `<div class="banner banner--warn">${dash.unreadable.length} row(s) could not be read: ${dash.unreadable
        .map((u) => `row ${u.row} (${escapeHtml(u.reason)})`)
        .join(', ')}</div>`
    : '';

  const syncChip =
    dash.sync.source === 'sample'
      ? '<span class="chip chip--sample">Sample data</span>'
      : `<span class="chip chip--${escapeHtml(dash.sync.status)}">${escapeHtml(dash.sync.status)}</span>`;

  const fallbackBanner = state.fallback
    ? `<div class="banner banner--warn" data-testid="fallback-banner"><strong>Showing the cached register.</strong> ${escapeHtml(
        state.fallback.guidance?.message || 'Confluence access is needed.'
      )} <button class="btn btn--subtle" data-action="request-access">Get request message</button></div>`
    : '';
  const escalationBanner = state.escalation
    ? `<div class="banner banner--ok" data-testid="escalation-result">${
        state.escalation.created ? 'Jira escalation created: ' : 'Review issue already exists: '
      }<a href="${escapeHtml(state.escalation.url)}" target="_blank" rel="noreferrer">${escapeHtml(
        state.escalation.key
      )}</a></div>`
    : '';

  return `<div class="app" data-testid="dashboard">
    <header class="topbar">
      <div>
        <h1>Renewal Desk</h1>
        <p class="sub">Contract renewals for manufacturing procurement — scored by rules, with the evidence attached.</p>
      </div>
      <div class="topbar__actions">
        ${syncChip}
        <span class="muted small">as of ${escapeHtml(dash.asOf)}</span>
        <button class="btn" data-action="sync">Sync now</button>
        <button class="btn btn--subtle" data-action="wizard">Setup</button>
      </div>
    </header>
    ${roiBanner(dash.roi, state)}
    ${fallbackBanner}
    ${state.access ? `<div class="banner banner--ok" data-testid="access-request">${escapeHtml(state.access.requestMessage)}</div>` : ''}
    ${escalationBanner}
    ${state.error ? `<div class="banner banner--err" data-testid="dashboard-error">${escapeHtml(state.error)}</div>` : ''}
    ${state.notice ? `<div class="banner banner--ok" data-testid="notice">${escapeHtml(state.notice)}</div>` : ''}
    ${unreadable}
    <section class="cards">
      <div class="card card--warning"><span class="card__num">${s.warning}</span><span>Warning</span></div>
      <div class="card card--watch"><span class="card__num">${s.watch}</span><span>Watch</span></div>
      <div class="card card--safe"><span class="card__num">${s.safe}</span><span>Safe</span></div>
      <div class="card"><span class="card__num">${s.dueIn30Days}</span><span>Notice in 30 days</span></div>
      <div class="card"><span class="card__num">${s.needsChecking}</span><span>Needs checking</span></div>
    </section>
    ${
      dash.rows.length
        ? `<table class="table" data-testid="contract-table">
            <thead><tr><th>Vendor / item</th><th>Notice deadline</th><th>Risk</th><th></th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p class="muted small">${escapeHtml(dash.sync.message || '')}</p>`
        : `<div class="empty"><h2>No contracts yet</h2><p>Point the app at your contract register in Confluence, or start with the sample data.</p><button class="btn btn--primary" data-action="wizard">Set up</button></div>`
    }
    ${supersededSection(dash.superseded)}
  </div>`;
}

function facts(contract) {
  const rows = [
    ['Current term', contract.currentTermMonths ? `${contract.currentTermMonths} months` : 'not recorded'],
    ['New term', contract.newTermMonths !== null ? `${contract.newTermMonths} months` : 'not recorded'],
    ['Current unit price', contract.currentUnitPrice !== null ? contract.currentUnitPrice.toLocaleString('en-US') : 'not recorded'],
    ['New unit price', contract.newUnitPrice !== null ? contract.newUnitPrice.toLocaleString('en-US') : 'not recorded'],
    ['Renewal date', contract.renewalDate || 'not recorded'],
    ['Notice deadline', contract.noticeDeadline || 'not recorded'],
    ['Effective date', contract.effectiveDate || 'not recorded'],
    ['Supersedes', contract.supersedes || '—'],
    ...(contract.superseded ? [['Superseded by', `${contract.supersededBy} (effective ${contract.supersededByEffectiveDate})`]] : []),
    ['Auto renewal', contract.autoRenew === null ? 'not recorded' : contract.autoRenew ? 'yes' : 'no'],
    ['Penalty rate', contract.penaltyRate === null ? 'not recorded' : `${Math.round(contract.penaltyRate * 1000) / 10}%`],
    ['Sole source', contract.soleSource === null ? 'not recorded' : contract.soleSource ? 'yes' : 'no'],
    ['Alternative suppliers', contract.alternativeSuppliers === null ? 'not recorded' : contract.alternativeSuppliers]
  ];
  return rows.map(([k, v]) => `<div class="fact"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join('');
}

function findingCard(f) {
  const statusClass = f.status === 'hit' ? 'hit' : f.status === 'needs-input' ? 'unknown' : 'clear';
  const points = f.status === 'hit' ? `+${f.points}` : f.status === 'needs-input' ? '—' : '0';
  const sources = (f.sources || [])
    .map((s) => (s.url ? `<a href="${escapeHtml(s.url)}" target="_blank" rel="noreferrer">${escapeHtml(s.label)}</a>` : escapeHtml(s.label)))
    .join(' · ');
  return `<li class="finding finding--${statusClass}" data-rule="${f.id}">
    <div class="finding__head">
      <span class="rule">${f.id}</span>
      <strong>${escapeHtml(f.title)}</strong>
      <span class="points">${points}</span>
    </div>
    <p>${escapeHtml(f.detail)}</p>
    <p class="formula">${escapeHtml(f.formula)}</p>
    ${sources ? `<p class="muted small">Source: ${sources}</p>` : ''}
  </li>`;
}

export function renderDetail(state) {
  const { detail } = state;
  const a = detail.assessment;
  const c = detail.contract;
  const existing = state.issue || detail.existingIssue;
  const resultBox = existing
    ? `<div class="banner banner--ok">${state.issue?.created === false || detail.existingIssue ? 'Review issue already exists' : 'Review issue created'}: <a href="${escapeHtml(existing.url)}" target="_blank" rel="noreferrer">${escapeHtml(existing.key)}</a></div>`
    : '';
  const supersededBanner = a.superseded
    ? `<div class="banner banner--warn" data-testid="superseded-banner"><span class="pill pill--superseded" data-testid="superseded-badge">Superseded</span>This row is superseded by <strong>${escapeHtml(
        a.supersededBy
      )}</strong> (effective ${escapeHtml(a.supersededByEffectiveDate)}). The latest effective document is the one cited. <button class="btn btn--subtle" data-action="open" data-id="${escapeHtml(
        a.supersededBy
      )}">Open ${escapeHtml(a.supersededBy)}</button></div>`
    : '';
  const amendmentBanner =
    !a.superseded && a.supersedes
      ? `<div class="banner banner--ok" data-testid="amendment-banner"><span class="pill pill--amendment" data-testid="amendment-badge">Amendment</span>Latest effective document — effective ${escapeHtml(
          a.effectiveDate || 'not recorded'
        )}, supersedes <strong>${escapeHtml(a.supersedes)}</strong>. Where the two conflict, this clause is the one cited.</div>`
      : '';
  return `<div class="app" data-testid="detail">
    <header class="topbar">
      <div>
        <button class="btn btn--subtle" data-action="back">← Back</button>
        <h1>${escapeHtml(c.vendor || 'Unknown vendor')}</h1>
        <p class="sub">${escapeHtml(c.item || '')} · as of ${escapeHtml(detail.asOf)}</p>
      </div>
      <div class="topbar__actions">${
        a.superseded ? '<span class="pill pill--superseded">Superseded</span>' : a.isAmendment ? '<span class="pill pill--amendment">Amendment</span>' : ''
      }${scorePill(a.score, a.grade, a.needsChecking)}</div>
    </header>
    ${resultBox}
    ${supersededBanner}
    ${amendmentBanner}
    ${
      a.needsChecking
        ? `<div class="banner banner--warn" data-testid="needs-checking">Missing input: ${escapeHtml(a.missingInputs.join(', '))}. Those rules were skipped — the score is not a clean bill of health.</div>`
        : ''
    }
    <section class="detail">
      <div class="detail__main">
        <h2>Why this score</h2>
        <ul class="findings">${a.findings.map(findingCard).join('')}</ul>
      </div>
      <aside class="detail__side">
        ${
          a.clause
            ? `<div class="clause" data-testid="contract-clause"><h2>Contract clause</h2><blockquote>“${escapeHtml(
                a.clause
              )}”</blockquote><p class="muted small">${a.effectiveDate ? `Effective ${escapeHtml(a.effectiveDate)} · ` : ''}${escapeHtml(
                a.superseded
                  ? 'Original clause — superseded'
                  : a.source?.kind === 'confluence'
                    ? 'Quoted from the Confluence contract register'
                    : 'Quoted from the sample register'
              )}</p></div>`
            : ''
        }
        <h2>Contract facts</h2>
        <dl class="facts">${facts(c)}</dl>
        ${
          a.superseded
            ? `<button class="btn" disabled data-testid="create-disabled">Create review issue</button>
        <p class="muted small">Superseded row — open ${escapeHtml(a.supersededBy)} and create the review issue from the latest effective document.</p>`
            : `<button class="btn btn--primary" data-action="create" ${state.busy ? 'disabled' : ''}>Create review issue</button>
        <p class="muted small">The issue carries the numbers, the formulas and the checklist. A second click opens the existing issue instead of creating a duplicate.</p>`
        }
        ${state.error ? `<div class="banner banner--err">${escapeHtml(state.error)}</div>` : ''}
      </aside>
    </section>
  </div>`;
}

export function renderWizard(state) {
  const step = state.wizardStep || 1;
  const pages = state.pages || [];
  const list = pages.length
    ? `<ul class="pages">${pages
        .map((p) => `<li><button class="btn btn--subtle" data-action="choose-page" data-id="${escapeHtml(p.id)}" data-title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</button></li>`)
        .join('')}</ul>`
    : '<p class="muted">No page matched. Try another word, or start with sample data.</p>';
  const body = {
    1: `<h2>1. Where is your contract register?</h2>
        <p>One row per contract, with vendor, item, unit prices, term, notice deadline and the penalty rate.</p>
        <form class="search" data-action="search">
          <input name="query" type="text" placeholder="Search Confluence pages" value="${escapeHtml(state.query || '')}" />
          <button class="btn" type="submit">Search</button>
        </form>
        ${list}
        <p class="muted">Or start with eight sample contracts to see how the scoring works.</p>
        <button class="btn btn--primary" data-action="use-sample">Start with sample data</button>`,
    2: `<h2>2. Thresholds</h2>
        <p>Defaults work for most teams: Watch from 30, Warning from 60.</p>
        <label>Watch from <input name="watchThreshold" type="number" min="1" max="99" value="${escapeHtml(state.settings?.watchThreshold ?? 30)}" /></label>
        <label>Warning from <input name="warningThreshold" type="number" min="2" max="100" value="${escapeHtml(state.settings?.warningThreshold ?? 60)}" /></label>
        <label>Review issues go to project <input name="jiraProjectKey" type="text" placeholder="e.g. OPS" value="${escapeHtml(state.settings?.jiraProjectKey || '')}" /></label>
        <button class="btn btn--primary" data-action="save-thresholds">Save</button>`,
    3: `<h2>3. Sync and check</h2>
        <p>${state.syncMessage ? escapeHtml(state.syncMessage) : 'Reading the register…'}</p>
        <button class="btn btn--primary" data-action="finish" ${state.busy ? 'disabled' : ''}>Open dashboard</button>`
  }[step];
  return `<div class="app app--wizard" data-testid="wizard">
    <header class="topbar"><h1>Renewal Desk setup</h1><span class="muted">step ${step} of 3</span></header>
    ${state.error ? `<div class="banner banner--err">${escapeHtml(state.error)}</div>` : ''}
    <section class="wizard">${body || ''}</section>
  </div>`;
}

export function renderPermissionFallback(state) {
  const fb = state.fallback || {};
  const g = fb.guidance || {};
  const alt = fb.alternative || {};
  const cached = alt.cached;
  const incidents = alt.recentIncidents || [];
  const incidentItems = incidents.length
    ? `<ul class="incidents" data-testid="alt-incidents">${incidents
        .map((i) => `<li><strong>${escapeHtml(i.key)}</strong> ${escapeHtml(i.summary || '')}</li>`)
        .join('')}</ul>`
    : '<p class="muted">No Jira incident issues labelled <code>incident</code> in the last 12 months.</p>';
  const cachedBlock = cached
    ? `<p data-testid="alt-cached">Cached register: <strong>${cached.count}</strong> contract(s), last synced ${escapeHtml(
        cached.syncedAt || 'earlier'
      )}.</p>`
    : '<p class="muted" data-testid="alt-cached">No cached register yet.</p>';
  return `<div class="app" data-testid="permission-fallback">
    <header class="topbar">
      <div><h1>Renewal Desk</h1><p class="sub">Contract renewals for manufacturing procurement</p></div>
      <span class="chip chip--error">permission needed</span>
    </header>
    ${
      state.access
        ? `<div class="banner banner--ok" data-testid="access-request">${escapeHtml(state.access.requestMessage)}</div>`
        : ''
    }
    <div class="banner banner--warn" data-testid="access-guidance">
      <strong>${escapeHtml(g.title || 'Confluence did not share the contract register')}</strong>
      <p>${escapeHtml(g.message || '')}</p>
      ${g.requestUrl ? `<p><a href="${escapeHtml(g.requestUrl)}" target="_blank" rel="noreferrer">Open the Confluence page</a></p>` : ''}
      <ol class="steps">${(g.steps || []).map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
      <button class="btn" data-action="request-access">Get request message</button>
    </div>
    <section class="fallback" data-testid="alternative-evidence">
      <h2>What can still be shown</h2>
      ${cachedBlock}
      <h3>Recent Jira incident issues</h3>
      ${incidentItems}
    </section>
    <div class="fallback__actions">
      <button class="btn btn--primary" data-action="fallback-retry">Sync again</button>
      <button class="btn" data-action="fallback-wizard">Choose another page</button>
      <button class="btn" data-action="fallback-sample">Use sample data</button>
    </div>
  </div>`;
}

export function render(state) {
  if (state.phase === 'loading') {
    return '<div class="app app--center" data-testid="loading"><p>Loading renewals…</p></div>';
  }
  if (state.phase === 'fatal') {
    return `<div class="app app--center" data-testid="fatal"><h1>Renewal Desk could not start</h1><p>${escapeHtml(state.error)}</p><button class="btn" data-action="retry">Try again</button></div>`;
  }
  if (state.phase === 'permission-fallback') return renderPermissionFallback(state);
  if (state.phase === 'wizard') return renderWizard(state);
  if (state.phase === 'detail') return renderDetail(state);
  return renderDashboard(state);
}

export function createApp({ root, invoke }) {
  const state = {
    phase: 'loading',
    dash: null,
    detail: null,
    issue: null,
    error: null,
    notice: null,
    busy: false,
    wizardStep: 1,
    fallback: null,
    access: null,
    escalation: null
  };

  const paint = () => {
    root.innerHTML = render(state);
  };

  const call = async (action, payload = {}) => {
    const res = await invoke(action, payload);
    if (res && res.ok === false) throw new Error(res.error?.message || 'Request failed');
    return res;
  };

  async function loadDashboard(notice = null) {
    state.phase = 'loading';
    paint();
    try {
      const dash = await call('getDashboard');
      state.dash = dash;
      state.notice = notice;
      state.error = null;
      state.fallback = dash.fallback || null;
      state.settings = dash.settings;
      if (dash.fallback && !(dash.rows && dash.rows.length)) {
        state.phase = 'permission-fallback';
        paint();
        return;
      }
      const firstRun = dash.settings?.lastSyncStatus === 'never' && dash.sync.source !== 'sample';
      state.phase = firstRun ? 'wizard' : 'dashboard';
      state.wizardStep = firstRun ? 1 : state.wizardStep;
    } catch (err) {
      state.phase = 'fatal';
      state.error = err.message;
    }
    paint();
  }

  async function openContract(id) {
    try {
      const detail = await call('getContract', { contractId: id });
      state.detail = detail;
      state.issue = null;
      state.error = null;
      state.phase = 'detail';
    } catch (err) {
      state.error = err.message;
    }
    paint();
  }

  async function doSync() {
    state.busy = true;
    paint();
    try {
      const res = await call('sync', {});
      state.busy = false;
      if (res.status === 'permission-denied') {
        state.fallback = res.fallback;
        state.access = null;
        state.phase = 'permission-fallback';
        paint();
        return;
      }
      await loadDashboard(res.message);
    } catch (err) {
      state.busy = false;
      state.error = err.message;
      paint();
    }
  }

  async function escalate(contractId) {
    state.busy = true;
    state.error = null;
    state.escalation = null;
    paint();
    try {
      const res = await call('createReviewIssue', { contractId });
      state.busy = false;
      state.escalation = { key: res.issue.key, url: res.issue.url, created: Boolean(res.created) };
    } catch (err) {
      state.busy = false;
      state.error = err.message;
    }
    paint();
  }

  async function requestAccessMessage() {
    try {
      const res = await call('requestAccess');
      state.access = res;
    } catch (err) {
      state.error = err.message;
    }
    paint();
  }

  async function useSample() {
    try {
      await call('saveSettings', { settings: { sampleMode: true } });
    } catch (err) {
      state.error = err.message;
      paint();
      return;
    }
    await loadDashboard();
  }

  async function createIssue() {
    state.busy = true;
    state.error = null;
    paint();
    try {
      const res = await call('createReviewIssue', { contractId: state.detail.contract.id });
      state.issue = res.created ? res.issue : { ...res.existing, created: false };
      state.busy = false;
    } catch (err) {
      state.busy = false;
      state.error = err.message;
    }
    paint();
  }

  async function search(query) {
    try {
      const res = await call('findRegisters', { query });
      state.pages = res.pages;
    } catch (err) {
      state.error = err.message;
    }
    paint();
  }

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'open') return void openContract(target.dataset.id);
    if (action === 'back') {
      state.phase = 'dashboard';
      return paint();
    }
    if (action === 'sync') return void doSync();
    if (action === 'create') return void createIssue();
    if (action === 'escalate') return void escalate(target.dataset.id);
    if (action === 'request-access') return void requestAccessMessage();
    if (action === 'fallback-retry') return void doSync();
    if (action === 'fallback-wizard') {
      state.phase = 'wizard';
      state.wizardStep = 1;
      return paint();
    }
    if (action === 'fallback-sample') return void useSample();
    if (action === 'wizard') {
      state.phase = 'wizard';
      state.wizardStep = 1;
      return paint();
    }
    if (action === 'choose-page') {
      state.registerPageId = target.dataset.id;
      state.registerTitle = target.dataset.title;
      state.wizardStep = 2;
      return paint();
    }
    if (action === 'use-sample') {
      state.wizardStep = 2;
      state.useSample = true;
      return paint();
    }
    if (action === 'save-thresholds') {
      const form = target.closest('.wizard');
      const settings = {
        watchThreshold: Number(form.querySelector('input[name="watchThreshold"]').value),
        warningThreshold: Number(form.querySelector('input[name="warningThreshold"]').value),
        jiraProjectKey: form.querySelector('input[name="jiraProjectKey"]').value || null,
        sampleMode: Boolean(state.useSample)
      };
      state.wizardStep = 3;
      state.syncMessage = 'Saving settings and reading the register…';
      paint();
      call('saveSettings', { settings })
        .then(() => call('sync', { pageId: state.registerPageId, title: state.registerTitle }))
        .then((res) => {
          state.syncMessage = res.message;
          state.busy = false;
          if (res.status === 'permission-denied') {
            state.fallback = res.fallback;
            state.phase = 'permission-fallback';
            return paint();
          }
          return loadDashboard();
        })
        .catch((err) => {
          state.error = err.message;
          paint();
        });
      return;
    }
    if (action === 'finish') return void loadDashboard();
    if (action === 'retry') return void loadDashboard();
  });

  root.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('form[data-action="search"]')) return;
    event.preventDefault();
    const query = new FormData(form).get('query');
    void search(String(query || ''));
  });

  return {
    start: () => loadDashboard(),
    get state() {
      return state;
    }
  };
}
