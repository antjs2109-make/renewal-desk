import test from 'node:test';
import assert from 'node:assert/strict';

import { listUpcomingRenewals, getRenewalRisk, createRenewalReviewIssue } from '../src/mcp/tools.js';
import { createFakePorts } from './helpers/fakePorts.js';

test('list tool returns the worst renewals inside the window, with days left', async () => {
  const ports = createFakePorts();
  const text = await listUpcomingRenewals(ports, { days: 30 });
  assert.match(text, /as of 2026-12-14/);
  assert.match(text, /CT-1004/);
  assert.match(text, /WARNING 68\/100/);
  assert.doesNotMatch(text, /CT-1005/); // notice in 86 days, outside a 30 day window
  const lines = text.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(lines.length, 5);
});

test('list tool filters by grade and clamps silly windows', async () => {
  const ports = createFakePorts();
  const text = await listUpcomingRenewals(ports, { days: 9999, grade: 'warning' });
  const lines = text.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(lines.length, 2);
  assert.ok(lines.every((l) => l.includes('WARNING')));
});

test('risk tool explains one contract rule by rule', async () => {
  const ports = createFakePorts();
  const text = await getRenewalRisk(ports, { contractId: 'CT-1002' });
  assert.match(text, /Daehan Logistics/);
  assert.match(text, /71\/100 \(WARNING\)/);
  assert.match(text, /R7 Incidents in the last 12 months: \+8/);
});

test('risk tool asks for an id when it has none', async () => {
  const ports = createFakePorts();
  assert.match(await getRenewalRisk(ports, {}), /Missing contractId/);
  assert.match(await getRenewalRisk(ports, { contractId: 'CT-9999' }), /No contract with id/);
});

test('create tool reports the new issue, and the existing one on the second try', async () => {
  const ports = createFakePorts({ settings: { jiraProjectKey: 'OPS' } });
  const first = await createRenewalReviewIssue(ports, { contractId: 'CT-1008' });
  assert.match(first, /Created OPS-9999/);

  const second = createFakePorts({
    settings: { jiraProjectKey: 'OPS' },
    existingIssue: { key: 'OPS-4242', url: 'https://example.atlassian.net/browse/OPS-4242' }
  });
  assert.match(await createRenewalReviewIssue(second, { contractId: 'CT-1008' }), /already exists: OPS-4242/);
});

test('create tool explains a missing project instead of failing silently', async () => {
  const ports = createFakePorts();
  assert.match(await createRenewalReviewIssue(ports, { contractId: 'CT-1008' }), /project/i);
});

test('every MCP answer leads with the same ROI banner line as the dashboard', async () => {
  const ports = createFakePorts();
  const list = await listUpcomingRenewals(ports, { days: 30 });
  const first = list.split('\n')[0];
  assert.match(first, /^RENEWAL DESK ROI — at-risk ARR ₩34\.6M across 2 warning contract\(s\)/);
  assert.match(first, /watch ₩30\.6M/);
  assert.match(first, /next renewal D-22 2027-01-05 \(CT-1004 SK Networks\)/);
  assert.match(first, /next notice D-5 2026-12-19 \(CT-1001\)/);
  assert.match(first, /clause CT-1002: "Auto-renews for a further 24 months/);
  assert.match(first, /create-review-issue with contractId CT-1002/);

  const risk = await getRenewalRisk(ports, { contractId: 'CT-1004' });
  assert.match(risk.split('\n')[0], /^RENEWAL DESK ROI/);
  assert.match(risk, /Clause \(Sample register\): "Auto-renews for 36 months/);

  const create = await createRenewalReviewIssue(createFakePorts({ settings: { jiraProjectKey: 'OPS' } }), { contractId: 'CT-1002' });
  assert.match(create.split('\n')[0], /^RENEWAL DESK ROI/);
  assert.match(create, /Created OPS-9999/);
});

test('list tool explains a permission fallback instead of returning an empty list', async () => {
  const ports = createFakePorts({
    settings: { sampleMode: false, lastSyncStatus: 'permission-denied', registerPageId: '123', registerTitle: 'Contract register 2027' },
    recentIncidents: [{ key: 'OPS-2311', summary: 'Inland transport delay' }]
  });
  const text = await listUpcomingRenewals(ports, { days: 30 });
  assert.match(text, /^PERMISSION NEEDED/);
  assert.match(text, /didn't share the contract register/);
  assert.match(text, /Request access: https:\/\/example\.atlassian\.net\/wiki\/pages\/123/);
  assert.match(text, /Alternative evidence \(no Confluence access needed\)/);
  assert.match(text, /OPS-2311/);
  assert.match(text, /Cached register: none yet/);
});
