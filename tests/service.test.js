import test from 'node:test';
import assert from 'node:assert/strict';

import { getDashboard, getContract, sync, createReviewIssue, UserFacingError } from '../src/service.js';
import { createFakePorts, REGISTER_HTML } from './helpers/fakePorts.js';

test('first run shows the eight sample contracts with a spread of grades', async () => {
  const ports = createFakePorts();
  const dash = await getDashboard(ports);
  assert.equal(dash.ok, true);
  assert.equal(dash.asOf, '2026-12-14');
  assert.equal(dash.sync.source, 'sample');
  assert.equal(dash.rows.length, 8);
  assert.deepEqual(dash.summary, {
    total: 8,
    warning: 2,
    watch: 3,
    safe: 3,
    needsChecking: 1,
    dueIn30Days: 5,
    overdueNotice: 0,
    asOf: '2026-12-14'
  });
  // Worst first, and the rows carry what the table needs.
  assert.equal(dash.rows[0].grade, 'warning');
  assert.ok(dash.rows[0].score >= dash.rows[dash.rows.length - 1].score);
  assert.equal(dash.rows.find((r) => r.contractId === 'CT-1006').needsChecking, true);
});

test('two hand-checked contracts score exactly as worked out on paper', async () => {
  const ports = createFakePorts();
  const dash = await getDashboard(ports);
  const byId = Object.fromEntries(dash.rows.map((r) => [r.contractId, r]));
  // CT-1004: notice 6d (25) + 9.76% (5) + 3x term (15) + auto-renew (10) + 0.96 month penalty (5) + 2 incidents (8) = 68
  assert.equal(byId['CT-1004'].score, 68);
  assert.equal(byId['CT-1004'].grade, 'warning');
  // CT-1003: notice 45d (8) + 3% (5) + sole source with no alternative (10) = 23
  assert.equal(byId['CT-1003'].score, 23);
  assert.equal(byId['CT-1003'].grade, 'safe');
});

test('a contract with empty cells is flagged, not called safe', async () => {
  const ports = createFakePorts();
  const dash = await getDashboard(ports);
  const detail = await getContract(ports, { contractId: 'CT-1006' });
  assert.equal(detail.assessment.needsChecking, true);
  assert.deepEqual(detail.assessment.missingInputs.sort(), ['newUnitPrice', 'noticeDeadline']);
  assert.equal(detail.assessment.score, 38);
  const unclear = detail.assessment.findings.filter((f) => f.status === 'needs-input').map((f) => f.id);
  assert.deepEqual(unclear, ['R1', 'R2']);
  assert.ok(dash.rows.some((r) => r.contractId === 'CT-1006' && r.needsChecking));
});

test('sync reads a register table, stores it and reports the unreadable row', async () => {
  const ports = createFakePorts({ page: { body: REGISTER_HTML, title: 'Contract register 2027' } });
  const result = await sync(ports, { pageId: '123' });
  assert.equal(result.contracts.length, 2);
  assert.equal(result.unreadable.length, 1);
  assert.equal(result.unreadable[0].row, 5);
  assert.equal(result.status, 'partial');
  assert.match(result.message, /2 contract\(s\)/);
  const settings = await ports.getSettings();
  assert.equal(settings.registerPageId, '123');
  assert.equal(settings.sampleMode, false);
  assert.equal(settings.lastSyncStatus, 'partial');

  const dash = await getDashboard(ports);
  assert.equal(dash.sync.source, 'register');
  assert.equal(dash.rows.length, 2);
  assert.equal(dash.unreadable.length, 1);
  // Register prices carry thousands separators; they must arrive as numbers.
  const second = dash.rows.find((r) => r.contractId === 'CT-2002');
  assert.equal(second.score, 71);
});

test('sync without a register and without sample mode asks for one', async () => {
  const ports = createFakePorts({ settings: { sampleMode: false } });
  await assert.rejects(() => sync(ports, {}), (err) => err instanceof UserFacingError && err.code === 'no-register');
});

test('an unreadable page becomes a readable error, not a stack trace', async () => {
  const ports = createFakePorts({ failPage: true, settings: { sampleMode: false, registerPageId: '9' } });
  await assert.rejects(() => sync(ports, { pageId: '9' }), (err) => err.code === 'page-unreadable');
  assert.equal((await ports.getSettings()).lastSyncStatus, 'error');
});

test('unknown contract id is reported', async () => {
  const ports = createFakePorts();
  await assert.rejects(() => getContract(ports, { contractId: 'nope' }), (err) => err.code === 'not-found');
});

test('creating a review issue writes the numbers, the label and the due date', async () => {
  const ports = createFakePorts();
  const res = await createReviewIssue(ports, { contractId: 'CT-1004', projectKey: 'OPS' });
  assert.equal(res.created, true);
  assert.equal(res.issue.key, 'OPS-9999');
  const draft = res.issue.draft;
  assert.equal(draft.projectKey, 'OPS');
  assert.match(draft.summary, /^\[Renewal\] SK Networks — .*\(warning, 68\)$/);
  assert.ok(draft.labels.includes('renewal-desk-CT-1004-2027'));
  assert.ok(draft.labels.includes('risk-warning'));
  assert.equal(draft.duedate, '2026-12-20');
  assert.equal(draft.description.type, 'doc');
  assert.match(draft.descriptionText, /CT-1004|Risk score 68\/100/);
  assert.equal((await ports.getSettings()).jiraProjectKey, 'OPS');
});

test('a second click returns the existing issue instead of a duplicate', async () => {
  const existing = { key: 'OPS-1234', url: 'https://example.atlassian.net/browse/OPS-1234' };
  const ports = createFakePorts({ existingIssue: existing, settings: { jiraProjectKey: 'OPS' } });
  const res = await createReviewIssue(ports, { contractId: 'CT-1001' });
  assert.equal(res.created, false);
  assert.equal(res.existing.key, 'OPS-1234');
});

test('creating without a project key stops before writing anything', async () => {
  const ports = createFakePorts({ settings: { jiraProjectKey: null } });
  await assert.rejects(() => createReviewIssue(ports, { contractId: 'CT-1001' }), (err) => err.code === 'no-project');
});
