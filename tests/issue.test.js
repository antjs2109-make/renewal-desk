import test from 'node:test';
import assert from 'node:assert/strict';

import { buildIssueDraft, buildDescription, toAdf, CHECKLIST, dedupeLabel } from '../src/domain/issue.js';
import { assessContract } from '../src/domain/risk.js';
import { normalizeContract, withIncidents } from '../src/domain/contracts.js';

const asOf = '2026-12-14';

function assessment(overrides = {}, incidents = { count: 2, keys: ['OPS-1', 'OPS-2'] }) {
  const c = withIncidents(
    normalizeContract({
      id: 'CT-9',
      vendor: 'Daehan Logistics',
      item: 'Inland transport',
      currentUnitPrice: '42000000',
      newUnitPrice: '51200000',
      currentTermMonths: '12',
      newTermMonths: '24',
      renewalDate: '2027-02-01',
      noticeDeadline: '2027-01-04',
      autoRenew: 'Y',
      penaltyRate: '35%',
      soleSource: 'N',
      alternativeSuppliers: '2',
      ...overrides
    }),
    { 'daehan logistics': incidents }
  );
  return assessContract(c, { asOf });
}

test('description carries the score, every hit with its formula and the checklist', () => {
  const a = assessment();
  const text = buildDescription(a, { asOf, registerUrl: 'https://example.atlassian.net/wiki/pages/1' });
  assert.match(text, /Risk score 71\/100 — WARNING/);
  assert.match(text, /R1 Notice deadline is close: \+15/);
  assert.match(text, /days_to_notice/);
  assert.match(text, /Checklist:/);
  for (const item of CHECKLIST.warning) assert.ok(text.includes(item));
  assert.match(text, /OPS-1/);
  assert.match(text, /Contract register: https/);
});

test('description quotes the contract clause from the register when one is recorded', () => {
  const a = assessment({ clause: 'Auto-renews for 24 months; early termination 35% of remaining value.' });
  const text = buildDescription(a, { asOf });
  assert.match(text, /Contract clause \(Confluence register\): "Auto-renews for 24 months; early termination 35% of remaining value\."/);
  // A contract without a clause gets no empty line.
  assert.doesNotMatch(buildDescription(assessment(), { asOf }), /Contract clause/);
});

test('an unevaluated rule is described as skipped, with the missing field named', () => {
  const a = assessment({ noticeDeadline: '' });
  const text = buildDescription(a, { asOf });
  assert.match(text, /Needs checking: noticeDeadline/);
  assert.match(text, /Not evaluated:/);
  assert.doesNotMatch(text, /all seven rules could be evaluated/i);
});

test('ADF is a valid doc with a bullet list per hit and no empty paragraphs', () => {
  const adf = toAdf(assessment(), { asOf });
  assert.equal(adf.type, 'doc');
  assert.equal(adf.version, 1);
  assert.ok(adf.content.length > 3);
  const bullets = adf.content.filter((n) => n.type === 'bulletList');
  assert.ok(bullets.length >= 2);
  for (const node of adf.content) {
    if (node.type === 'paragraph') assert.ok(node.content[0].text.trim().length > 0);
  }
});

test('the issue draft is trimmed, labelled and dated', () => {
  const draft = buildIssueDraft(assessment(), { asOf, projectKey: 'OPS', registerUrl: null, assigneeId: 'acc-1' });
  assert.equal(draft.projectKey, 'OPS');
  assert.equal(draft.issueType, 'Task');
  assert.equal(draft.duedate, '2027-01-04');
  assert.equal(draft.assigneeId, 'acc-1');
  assert.ok(draft.labels.includes('renewal'));
  assert.ok(draft.labels.includes('risk-warning'));
  assert.ok(draft.summary.length <= 255);
});

test('dedupe labels are stable and URL-safe', () => {
  assert.equal(dedupeLabel('CT-1004', '2027'), 'renewal-desk-CT-1004-2027');
  assert.equal(dedupeLabel('row 3/2', '2027'), 'renewal-desk-row-3-2-2027');
});
