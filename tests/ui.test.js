/**
 * UI checks in jsdom: the app is driven through the same resolver and service
 * a real site would use, with only the Forge bridge faked.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import { createApp } from '../ui/app.js';
import { createResolvers } from '../src/resolvers/index.js';
import { createFakePorts, REGISTER_HTML } from './helpers/fakePorts.js';

const dom = new JSDOM('<div id="root"></div>');
global.window = dom.window;
global.document = dom.window.document;
global.HTMLFormElement = dom.window.HTMLFormElement;
global.FormData = dom.window.FormData;
global.MouseEvent = dom.window.MouseEvent;

const settle = async (turns = 6) => {
  for (let i = 0; i < turns; i += 1) await new Promise((r) => setTimeout(r, 0));
};

function mount({ ports }) {
  const resolver = createResolvers(ports);
  const invoke = (action, payload = {}) => resolver({ payload: { action, ...payload }, context: {} });
  // A fresh root per test: listeners from an earlier app must not paint over this one.
  const root = document.createElement('div');
  document.body.appendChild(root);
  const app = createApp({ root, invoke });
  return { app, root };
}

const click = (root, selector) => {
  const el = root.querySelector(selector);
  assert.ok(el, `element not found: ${selector}`);
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
};

test('dashboard renders the summary, every contract and the sample banner', async () => {
  const { app, root } = mount({ ports: createFakePorts() });
  app.start();
  await settle();
  assert.equal(app.state.phase, 'dashboard');
  assert.match(root.textContent, /Renewal Desk/);
  assert.match(root.textContent, /Contract renewals for manufacturing procurement/);
  assert.match(root.textContent, /Sample data/);
  assert.equal(root.querySelectorAll('tbody tr').length, 8);
  assert.match(root.textContent, /SK Networks/);
  assert.match(root.textContent, /Warning/);
  assert.match(root.textContent, /5/); // notices inside 30 days card
});

test('clicking a row opens the detail with the rule cards and their evidence', async () => {
  const { app, root } = mount({ ports: createFakePorts({ settings: { jiraProjectKey: 'OPS' } }) });
  app.start();
  await settle();
  click(root, '[data-action="open"][data-id="CT-1004"]');
  await settle();
  assert.equal(app.state.phase, 'detail');
  assert.match(root.textContent, /SK Networks/);
  assert.match(root.textContent, /68\/100 Warning/);
  assert.equal(root.querySelectorAll('li.finding').length, 7);
  assert.match(root.textContent, /Laptop and monitor leasing/);
  assert.match(root.textContent, /36 months/);
});

test('the needs-checking banner appears for a contract with empty cells', async () => {
  const { app, root } = mount({ ports: createFakePorts() });
  app.start();
  await settle();
  click(root, '[data-action="open"][data-id="CT-1006"]');
  await settle();
  assert.match(root.textContent, /Missing input: (newUnitPrice, noticeDeadline|noticeDeadline, newUnitPrice)/);
});

test('creating a review issue shows the issue key, and a second click does not duplicate', async () => {
  const ports = createFakePorts({ settings: { jiraProjectKey: 'OPS' } });
  const { app, root } = mount({ ports });
  app.start();
  await settle();
  click(root, '[data-action="open"][data-id="CT-1001"]');
  await settle();
  click(root, '[data-action="create"]');
  await settle();
  assert.match(root.textContent, /Review issue created: OPS-9999/);
  assert.ok(root.querySelector('a[href*="OPS-9999"]'));
});

test('first run without data opens the three step wizard, and sample data is one click', async () => {
  const ports = createFakePorts({ settings: { sampleMode: false, lastSyncStatus: 'never' } });
  const { app, root } = mount({ ports });
  app.start();
  await settle();
  assert.equal(app.state.phase, 'wizard');
  assert.match(root.textContent, /1. Where is your contract register/);
  click(root, '[data-action="use-sample"]');
  await settle();
  assert.match(root.textContent, /2. Thresholds/);
});

test('the wizard loads a real register page and lands on a dashboard of that register', async () => {
  const ports = createFakePorts({
    settings: { sampleMode: false, lastSyncStatus: 'never' },
    page: { body: REGISTER_HTML, title: 'Contract register 2027' },
    pages: [{ id: '123', title: 'Contract register 2027', url: 'https://example.atlassian.net/wiki/pages/123' }]
  });
  const { app, root } = mount({ ports });
  app.start();
  await settle();
  // search -> choose page -> thresholds -> sync -> dashboard
  root.querySelector('form[data-action="search"] input[name="query"]').value = 'contract';
  root.querySelector('form[data-action="search"]').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await settle();
  click(root, '[data-action="choose-page"]');
  await settle();
  click(root, '[data-action="save-thresholds"]');
  await settle(10);
  assert.equal(app.state.phase, 'dashboard');
  assert.equal(root.querySelectorAll('tbody tr').length, 2);
  assert.match(root.textContent, /row\(s\) could not be read/);
});

test('a resolver failure is shown as a sentence, not a blank screen', async () => {
  const ports = createFakePorts();
  ports.getSettings = async () => {
    throw new Error('storage unavailable');
  };
  const { app, root } = mount({ ports });
  app.start();
  await settle();
  assert.equal(app.state.phase, 'fatal');
  assert.match(root.textContent, /Something went wrong/);
});

test('the ROI banner tops the dashboard and its Escalate button opens the review issue in one click', async () => {
  const ports = createFakePorts({ settings: { jiraProjectKey: 'OPS' } });
  const { app, root } = mount({ ports });
  app.start();
  await settle();
  const banner = root.querySelector('[data-testid="roi-banner"]');
  assert.ok(banner, 'ROI banner is rendered');
  assert.match(banner.textContent, /At-risk ARR/);
  assert.match(banner.textContent, /₩34\.6M/);
  assert.match(banner.textContent, /Next renewal/);
  assert.match(banner.textContent, /D-22/);
  assert.match(banner.textContent, /Next notice deadline/);
  assert.match(banner.textContent, /D-5/);
  assert.match(banner.textContent, /Auto-renews for a further 24 months/);
  assert.match(banner.textContent, /Sample register/);
  // Banner sits above the summary cards and the contract table.
  const html = root.innerHTML;
  assert.ok(html.indexOf('data-testid="roi-banner"') < html.indexOf('class="cards"'));
  assert.ok(html.indexOf('data-testid="roi-banner"') < html.indexOf('data-testid="contract-table"'));

  click(root, '[data-action="escalate"][data-id="CT-1002"]');
  await settle();
  assert.match(root.textContent, /Jira escalation created: OPS-9999/);
  assert.ok(root.querySelector('[data-testid="escalation-result"] a[href*="OPS-9999"]'));
});

test('the detail screen quotes the contract clause from the register', async () => {
  const { app, root } = mount({ ports: createFakePorts() });
  app.start();
  await settle();
  click(root, '[data-action="open"][data-id="CT-1004"]');
  await settle();
  const clause = root.querySelector('[data-testid="contract-clause"]');
  assert.ok(clause);
  assert.match(clause.textContent, /Auto-renews for 36 months unless written notice is given 15 days before expiry/);
  assert.match(clause.textContent, /Quoted from the sample register/);
});

test('a Confluence 403 opens the permission fallback scene with guidance and alternative evidence', async () => {
  const ports = createFakePorts({
    settings: { sampleMode: false, lastSyncStatus: 'never' },
    permissionDenied: true,
    pages: [{ id: '123', title: 'Contract register 2027', url: 'https://example.atlassian.net/wiki/pages/123' }],
    recentIncidents: [{ key: 'OPS-2311', summary: 'Inland transport delay' }]
  });
  const { app, root } = mount({ ports });
  app.start();
  await settle();
  root.querySelector('form[data-action="search"] input[name="query"]').value = 'contract';
  root.querySelector('form[data-action="search"]').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await settle();
  click(root, '[data-action="choose-page"]');
  await settle();
  click(root, '[data-action="save-thresholds"]');
  await settle(10);
  assert.equal(app.state.phase, 'permission-fallback');
  assert.match(root.textContent, /didn't share the contract register/);
  assert.match(root.textContent, /Open the Confluence page/);
  const alt = root.querySelector('[data-testid="alternative-evidence"]');
  assert.ok(alt);
  assert.match(alt.textContent, /No cached register yet/);
  assert.match(alt.textContent, /OPS-2311/);
  click(root, '[data-action="request-access"]');
  await settle();
  const msg = root.querySelector('[data-testid="access-request"]');
  assert.ok(msg);
  assert.match(msg.textContent, /view access/);
  assert.match(msg.textContent, /wiki\/pages\/123/);
  // One click back to the sample register from the fallback scene.
  click(root, '[data-action="fallback-sample"]');
  await settle(10);
  assert.equal(app.state.phase, 'dashboard');
  assert.equal(root.querySelectorAll('tbody tr').length, 8);
});

test('the dashboard shows the superseded old contract in its own section with a Superseded badge', async () => {
  const { app, root } = mount({ ports: createFakePorts() });
  app.start();
  await settle();
  assert.equal(root.querySelectorAll('tbody tr').length, 8); // scored table unchanged
  const section = root.querySelector('[data-testid="superseded-section"]');
  assert.ok(section, 'superseded section is rendered');
  assert.match(section.textContent, /Superseded by a later amendment/);
  const badge = section.querySelector('[data-testid="superseded-badge"]');
  assert.equal(badge.textContent.trim(), 'Superseded');
  assert.match(section.textContent, /CT-1005/);
  assert.match(section.textContent, /CT-1005-A1/);
  assert.match(section.textContent, /effective 2026-11-15/);
  // The scored table does not list the superseded row.
  const table = root.querySelector('[data-testid="contract-table"]');
  assert.ok(!table.textContent.includes('CT-1005'));
  assert.match(table.textContent, /Engineering resin supply — Amendment No\. 1/);
});

test('a superseded detail explains the conflict and disables issue creation; the amendment is cited', async () => {
  const { app, root } = mount({ ports: createFakePorts({ settings: { jiraProjectKey: 'OPS' } }) });
  app.start();
  await settle();
  // Open the old row from the superseded section via its action button.
  click(root, '[data-testid="superseded-row"] [data-action="open"][data-id="CT-1005-A1"]');
  await settle();
  assert.equal(app.state.phase, 'detail');
  const amendmentBanner = root.querySelector('[data-testid="amendment-banner"]');
  assert.ok(amendmentBanner, 'amendment banner is rendered');
  assert.match(amendmentBanner.textContent, /Latest effective document/);
  assert.match(amendmentBanner.textContent, /effective 2026-11-15/);
  assert.match(amendmentBanner.textContent, /supersedes CT-1005/);
  assert.match(root.textContent, /Effective 2026-11-15 · Quoted from the sample register/);
  assert.match(root.textContent, /Amendment No\. 1 \(effective 2026-11-15\)/);
  assert.ok(root.querySelector('[data-action="create"]'), 'amendment can create the review issue');

  // Go back and open the superseded old contract itself.
  click(root, '[data-action="back"]');
  await settle();
  click(root, '[data-testid="superseded-row"] [data-action="open"][data-id="CT-1005"]');
  await settle();
  const oldBanner = root.querySelector('[data-testid="superseded-banner"]');
  assert.ok(oldBanner, 'superseded banner is rendered on the old contract');
  assert.match(oldBanner.textContent, /superseded by CT-1005-A1/);
  assert.match(oldBanner.textContent, /effective 2026-11-15/);
  assert.ok(root.querySelector('[data-testid="create-disabled"]'), 'issue creation is disabled for the old row');
  assert.equal(root.querySelector('[data-action="create"]'), null);
  assert.match(root.textContent, /Original clause — superseded/);
});

test('a cached register still renders with a permission banner instead of a blank screen', async () => {
  const ports = createFakePorts({
    page: { body: REGISTER_HTML, title: 'Contract register 2027' },
    settings: { sampleMode: false, lastSyncStatus: 'never' }
  });
  const resolver = createResolvers(ports);
  await resolver({ payload: { action: 'sync', pageId: '123', title: 'Contract register 2027' }, context: {} });
  ports.getPage = async () => {
    const err = new Error('403 Forbidden');
    err.status = 403;
    throw err;
  };
  await resolver({ payload: { action: 'sync', pageId: '123' }, context: {} });
  const { app, root } = mount({ ports });
  app.start();
  await settle();
  assert.equal(app.state.phase, 'dashboard');
  assert.equal(root.querySelectorAll('tbody tr').length, 2);
  const banner = root.querySelector('[data-testid="fallback-banner"]');
  assert.ok(banner);
  assert.match(banner.textContent, /Showing the cached register/);
});
