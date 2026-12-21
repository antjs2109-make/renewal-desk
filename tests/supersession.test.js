/**
 * Old contract vs amendment (부속합의서) — the Superseded edge case.
 *
 * A register can hold the original contract and a later addendum for the same
 * counterparty. Where the two conflict, the document with the latest
 * effectiveDate is the one cited; the old row gets a separate 'Superseded'
 * badge and is excluded from scores, ROI totals and issue creation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeContract, withIncidents, applySupersession } from '../src/domain/contracts.js';
import { assessContract, sortAssessments, summarize, roiSummary, toRow } from '../src/domain/risk.js';
import { buildDescription, buildIssueDraft } from '../src/domain/issue.js';
import { parseRegisterTable, headerToField } from '../src/domain/register.js';
import { getDashboard, getContract, createReviewIssue, sync, UserFacingError } from '../src/service.js';
import { listUpcomingRenewals, getRenewalRisk } from '../src/mcp/tools.js';
import { createFakePorts } from './helpers/fakePorts.js';

const asOf = '2026-12-14';

function contract(raw, index = 0) {
  return withIncidents(normalizeContract(raw, { index }), {});
}

test('sample register: CT-1005 is superseded by its later-effective amendment CT-1005-A1', async () => {
  const dash = await getDashboard(createFakePorts());
  assert.equal(dash.rows.length, 8); // scored contracts — unchanged
  assert.equal(dash.superseded.count, 1);
  const old = dash.superseded.rows[0];
  assert.equal(old.contractId, 'CT-1005');
  assert.equal(old.superseded, true);
  assert.equal(old.supersededBy, 'CT-1005-A1');
  assert.equal(old.supersededByEffectiveDate, '2026-11-15');
  // The amendment takes CT-1005's place among the scored rows, not a duplicate of it.
  const amendment = dash.rows.find((r) => r.contractId === 'CT-1005-A1');
  assert.ok(amendment);
  assert.equal(amendment.superseded, false);
  assert.equal(amendment.supersedes, 'CT-1005');
  assert.equal(amendment.effectiveDate, '2026-11-15');
  assert.equal(amendment.grade, 'safe');
  assert.ok(!dash.rows.some((r) => r.contractId === 'CT-1005'));
  // The ROI banner is untouched: the superseded row is neither counted nor quoted.
  assert.equal(dash.roi.topClause.contractId, 'CT-1002');
  assert.equal(dash.roi.atRiskArr, 34600000);
  assert.equal(dash.summary.total, 8);
});

test('the latest effectiveDate wins regardless of row order in the register', () => {
  const amendment = {
    id: 'CT-1-A1',
    vendor: 'Acme',
    item: 'Pumps',
    effectiveDate: '2026-10-01',
    supersedes: 'CT-1',
    clause: 'Amendment clause — notice 30 days.'
  };
  const old = {
    id: 'CT-1',
    vendor: 'Acme',
    item: 'Pumps',
    effectiveDate: '2025-01-01',
    supersedes: '',
    clause: 'Original clause — notice 60 days.'
  };
  // Amendment listed BEFORE the old contract: effectiveDate, not row order, decides.
  const resolved = applySupersession([contract(amendment, 0), contract(old, 1)]);
  const byId = Object.fromEntries(resolved.map((c) => [c.id, c]));
  assert.equal(byId['CT-1'].superseded, true);
  assert.equal(byId['CT-1'].supersededBy, 'CT-1-A1');
  assert.equal(byId['CT-1-A1'].superseded, false);
  // Idempotent: running it again on its own output changes nothing.
  const again = applySupersession(resolved);
  assert.deepEqual(
    again.map((c) => [c.id, c.superseded, c.supersededBy]),
    resolved.map((c) => [c.id, c.superseded, c.supersededBy])
  );
});

test('an amendment without an effectiveDate cannot supersede a dated contract', () => {
  const old = contract({ id: 'CT-2', vendor: 'Acme', item: 'Pumps', effectiveDate: '2025-01-01', supersedes: '' }, 0);
  const undated = contract({ id: 'CT-2-A1', vendor: 'Acme', item: 'Pumps', effectiveDate: '', supersedes: 'CT-2' }, 1);
  const resolved = applySupersession([old, undated]);
  const byId = Object.fromEntries(resolved.map((c) => [c.id, c]));
  // The dated original stays the cited document; the undated row cannot win.
  assert.equal(byId['CT-2'].superseded, false);
  assert.equal(byId['CT-2-A1'].superseded, true);
  assert.equal(byId['CT-2-A1'].supersededBy, 'CT-2');
  // A supersedes id that is not in the register is left alone as well.
  const orphan = applySupersession([contract({ id: 'CT-3-A1', vendor: 'Acme', effectiveDate: '2026-01-01', supersedes: 'MISSING' }, 0)]);
  assert.equal(orphan[0].superseded, false);
});

test('a chain A <- B <- C resolves to the latest document C and supersedes both earlier rows', () => {
  const a = contract({ id: 'A', vendor: 'Acme', effectiveDate: '2024-01-01', supersedes: '' }, 0);
  const b = contract({ id: 'B', vendor: 'Acme', effectiveDate: '2025-06-01', supersedes: 'A' }, 1);
  const c = contract({ id: 'C', vendor: 'Acme', effectiveDate: '2026-09-01', supersedes: 'B' }, 2);
  const resolved = applySupersession([a, b, c]);
  const byId = Object.fromEntries(resolved.map((x) => [x.id, x]));
  assert.equal(byId.C.superseded, false);
  assert.equal(byId.A.supersededBy, 'C');
  assert.equal(byId.B.supersededBy, 'C');
});

test('conflicting old contract vs amendment: the amendment is cited and the old terms are counted once', () => {
  const base = {
    vendor: 'Daehan Logistics',
    item: 'Inland transport',
    currentUnitPrice: '100',
    newUnitPrice: '150',
    currentTermMonths: '12',
    newTermMonths: '36',
    renewalDate: '2027-01-15',
    noticeDeadline: '2026-12-20',
    autoRenew: 'Y',
    penaltyRate: '35%',
    soleSource: 'N',
    alternativeSuppliers: '2'
  };
  const incidents = { 'daehan logistics': { count: 2, keys: ['OPS-1', 'OPS-2'] } };
  const old = withIncidents(
    normalizeContract(
      { ...base, id: 'CT-9', effectiveDate: '2025-02-01', supersedes: '', clause: 'Original: auto-renews 36 months; notice 60 days.' },
      { index: 0 }
    ),
    incidents
  );
  const amendment = withIncidents(
    normalizeContract(
      {
        ...base,
        id: 'CT-9-A1',
        effectiveDate: '2026-11-01',
        supersedes: 'CT-9',
        clause: 'Amendment No. 2: notice period is 30 days; early-termination penalty capped at 15%.'
      },
      { index: 1 }
    ),
    incidents
  );
  const resolved = applySupersession([old, amendment]);
  const assessments = sortAssessments(resolved.map((c) => assessContract(c, { asOf })));

  // Both score the same warning grade, but only the amendment is counted.
  assert.equal(assessments.find((a) => a.contractId === 'CT-9').superseded, true);
  assert.equal(assessments[assessments.length - 1].contractId, 'CT-9'); // superseded always last
  const summary = summarize(assessments, { asOf });
  assert.equal(summary.total, 1);
  assert.equal(summary.warning, 1);

  const roi = roiSummary(assessments, { asOf });
  assert.equal(roi.atRiskCount, 1);
  assert.equal(roi.atRiskArr, 50); // 150 × 12 / 36 — counted once, not doubled
  assert.equal(roi.topClause.contractId, 'CT-9-A1');
  assert.match(roi.topClause.clause, /^Amendment No\. 2/);
  assert.equal(roi.escalate.contractId, 'CT-9-A1');

  // toRow carries the badge fields to the UI.
  const oldRow = toRow(assessments.find((a) => a.contractId === 'CT-9'));
  assert.equal(oldRow.superseded, true);
  assert.equal(oldRow.supersededBy, 'CT-9-A1');
  assert.equal(oldRow.supersededByEffectiveDate, '2026-11-01');
});

test('review issue: the superseded row is refused, the amendment is accepted with its document line', async () => {
  const ports = createFakePorts({ settings: { jiraProjectKey: 'OPS' } });
  const detail = await getContract(ports, { contractId: 'CT-1005' });
  assert.equal(detail.assessment.superseded, true);
  assert.equal(detail.contract.supersededBy, 'CT-1005-A1');

  await assert.rejects(
    () => createReviewIssue(ports, { contractId: 'CT-1005' }),
    (err) => err instanceof UserFacingError && err.code === 'superseded' && /CT-1005-A1/.test(err.message)
  );

  const res = await createReviewIssue(ports, { contractId: 'CT-1005-A1' });
  assert.equal(res.created, true);
  assert.ok(res.issue.draft.labels.includes('renewal-desk-CT-1005-A1-2027'));
  assert.match(res.issue.draft.descriptionText, /Document: amendment effective 2026-11-15 — supersedes CT-1005\./);
  assert.match(res.issue.draft.descriptionText, /Amendment No\. 1 \(effective 2026-11-15\)/);

  const oldAssessment = detail.assessment;
  const oldDraft = buildIssueDraft(oldAssessment, { asOf, projectKey: 'OPS' });
  assert.match(buildDescription(oldAssessment, { asOf }), /Superseded: this row is superseded by CT-1005-A1 \(effective 2026-11-15\)/);
  assert.equal(oldDraft.duedate, '2027-03-10');
});

test('MCP: the old row says SUPERSEDED and points to the amendment; list notes the excluded row', async () => {
  const ports = createFakePorts();
  const oldRisk = await getRenewalRisk(ports, { contractId: 'CT-1005' });
  assert.match(oldRisk, /SUPERSEDED by CT-1005-A1 \(effective 2026-11-15\)/);
  assert.match(oldRisk, /excluded from the score/);
  assert.doesNotMatch(oldRisk, /CT-1005: 0\/100/);

  const amendmentRisk = await getRenewalRisk(ports, { contractId: 'CT-1005-A1' });
  assert.match(amendmentRisk, /Kolon Plastics/);
  assert.match(amendmentRisk, /Document: amendment effective 2026-11-15 — supersedes CT-1005\./);
  assert.match(amendmentRisk, /Amendment No\. 1 \(effective 2026-11-15\)/);

  const list = await listUpcomingRenewals(ports, { days: 30 });
  assert.match(list, /Note: 1 superseded register row\(s\) are excluded/);
  assert.ok(!list.split('\n').some((l) => l.startsWith('- ') && l.includes('CT-1005')));
});

test('the register parser reads Effective Date and Supersedes columns (and no longer aliases effective date to renewal date)', async () => {
  assert.equal(headerToField('Effective Date'), 'effectiveDate');
  assert.equal(headerToField('Amends'), 'supersedes');
  assert.equal(headerToField('Addendum To'), 'supersedes');
  assert.equal(headerToField('발효일'), 'effectiveDate');
  assert.notEqual(headerToField('Effective Date'), 'renewalDate');

  const html = `<table>
    <tr><th>Contract ID</th><th>Vendor</th><th>Item</th><th>Current Unit Price</th><th>New Unit Price</th>
      <th>Notice Deadline</th><th>Effective Date</th><th>Supersedes</th><th>Clause</th></tr>
    <tr><td>OLD-1</td><td>Acme</td><td>Pumps</td><td>100</td><td>110</td><td>2027-01-01</td><td>2025-01-01</td><td></td>
      <td>Original: notice 60 days.</td></tr>
    <tr><td>OLD-1-A1</td><td>Acme</td><td>Pumps</td><td>100</td><td>110</td><td>2027-01-01</td><td>2026-10-01</td><td>OLD-1</td>
      <td>Amendment: notice 30 days.</td></tr>
  </table>`;
  const parsed = parseRegisterTable(html, { pageId: '9', pageUrl: 'https://example.atlassian.net/wiki/pages/9' });
  assert.equal(parsed.contracts.length, 2);
  assert.equal(parsed.contracts[0].effectiveDate, '2025-01-01');
  assert.equal(parsed.contracts[0].supersedes, null);
  assert.equal(parsed.contracts[1].effectiveDate, '2026-10-01');
  assert.equal(parsed.contracts[1].supersedes, 'OLD-1');

  // End to end through sync: the old row is marked, the amendment is scored.
  const ports = createFakePorts({
    settings: { sampleMode: false, lastSyncStatus: 'never' },
    page: { body: html, title: 'Contract register 2027' }
  });
  await sync(ports, { pageId: '9' });
  const dash = await getDashboard(ports);
  assert.equal(dash.rows.length, 1);
  assert.equal(dash.rows[0].contractId, 'OLD-1-A1');
  assert.equal(dash.superseded.count, 1);
  assert.equal(dash.superseded.rows[0].contractId, 'OLD-1');
  assert.equal(dash.superseded.rows[0].supersededBy, 'OLD-1-A1');
  assert.match(dash.roi.topClause.clause, /^Amendment: notice 30 days/);
});
