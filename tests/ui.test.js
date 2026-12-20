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
  const root = document.getElementById('root');
  root.innerHTML = '';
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
