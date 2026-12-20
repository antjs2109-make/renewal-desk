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
      : `<span class="chip chip--${dash.sync.status}">${escapeHtml(dash.sync.status)}</span>`;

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
  return `<div class="app" data-testid="detail">
    <header class="topbar">
      <div>
        <button class="btn btn--subtle" data-action="back">← Back</button>
        <h1>${escapeHtml(c.vendor || 'Unknown vendor')}</h1>
        <p class="sub">${escapeHtml(c.item || '')} · as of ${escapeHtml(detail.asOf)}</p>
      </div>
      <div class="topbar__actions">${scorePill(a.score, a.grade, a.needsChecking)}</div>
    </header>
    ${resultBox}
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
        <h2>Contract facts</h2>
        <dl class="facts">${facts(c)}</dl>
        <button class="btn btn--primary" data-action="create" ${state.busy ? 'disabled' : ''}>Create review issue</button>
        <p class="muted small">The issue carries the numbers, the formulas and the checklist. A second click opens the existing issue instead of creating a duplicate.</p>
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

export function render(state) {
  if (state.phase === 'loading') {
    return '<div class="app app--center" data-testid="loading"><p>Loading renewals…</p></div>';
  }
  if (state.phase === 'fatal') {
    return `<div class="app app--center" data-testid="fatal"><h1>Renewal Desk could not start</h1><p>${escapeHtml(state.error)}</p><button class="btn" data-action="retry">Try again</button></div>`;
  }
  if (state.phase === 'wizard') return renderWizard(state);
  if (state.phase === 'detail') return renderDetail(state);
  return renderDashboard(state);
}

export function createApp({ root, invoke }) {
  const state = { phase: 'loading', dash: null, detail: null, issue: null, error: null, notice: null, busy: false, wizardStep: 1 };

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
      const firstRun = dash.settings?.lastSyncStatus === 'never' && dash.sync.source !== 'sample';
      state.phase = firstRun ? 'wizard' : 'dashboard';
      state.wizardStep = firstRun ? 1 : state.wizardStep;
      state.settings = dash.settings;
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
      await loadDashboard(res.message);
    } catch (err) {
      state.busy = false;
      state.error = err.message;
      paint();
    }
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
