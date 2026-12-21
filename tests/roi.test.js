/**
 * ROI banner numbers and the Confluence permission fallback classification.
 * Both are pure functions over the same assessments the dashboard uses.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { annualValueOf, formatMoney, roiSummary, assessContract, sortAssessments } from '../src/domain/risk.js';
import { normalizeContract, withIncidents } from '../src/domain/contracts.js';
import { isPermissionError, accessGuidance } from '../src/domain/permission.js';
import { sampleContracts, sampleIncidents } from '../data/sample.js';

const asOf = '2026-12-14';

function sampleAssessments() {
  return sortAssessments(
    sampleContracts.map((row, i) => {
      const normalised = normalizeContract(row, { index: i });
      const c = withIncidents({ ...normalised, source: { kind: 'sample', pageId: null, url: null, label: 'Sample data' } }, sampleIncidents);
      return assessContract(c, { asOf });
    })
  );
}

test('annualValueOf scales the renewal price to twelve months and never guesses', () => {
  assert.equal(annualValueOf({ newUnitPrice: 27000000, newTermMonths: 36, currentUnitPrice: 24600000, currentTermMonths: 12 }), 9000000);
  assert.equal(annualValueOf({ newUnitPrice: null, newTermMonths: 12, currentUnitPrice: 15000000, currentTermMonths: 12 }), 15000000);
  assert.equal(annualValueOf({ newUnitPrice: 1200000, newTermMonths: null, currentUnitPrice: null, currentTermMonths: null }), 1200000);
  assert.equal(annualValueOf({ newUnitPrice: null, newTermMonths: null, currentUnitPrice: null, currentTermMonths: null }), null);
});

test('formatMoney prints compact won and dollar amounts', () => {
  assert.equal(formatMoney(34600000), '₩34.6M');
  assert.equal(formatMoney(34600000, 'USD'), '$34.6M');
  assert.equal(formatMoney(950), '₩950');
  assert.equal(formatMoney(null), '—');
});

test('ROI banner: at-risk ARR total, renewal D-day, notice D-day, clause quote and escalation target', () => {
  const roi = roiSummary(sampleAssessments(), { asOf });
  assert.equal(roi.atRiskCount, 2);
  assert.equal(roi.atRiskArr, 34600000); // 51.2M/24mo = 25.6M + 27.0M/36mo = 9.0M
  assert.equal(roi.atRiskArrText, '₩34.6M');
  assert.equal(roi.watchArr, 30588000);
  assert.equal(roi.watchArrText, '₩30.6M');
  assert.deepEqual(roi.nextNotice, {
    contractId: 'CT-1001',
    vendor: 'Hanwha Office Solutions',
    noticeDeadline: '2026-12-19',
    daysToNotice: 5
  });
  assert.deepEqual(roi.nextRenewal, {
    contractId: 'CT-1004',
    vendor: 'SK Networks',
    renewalDate: '2027-01-05',
    daysToRenewal: 22
  });
  // Worst contract first: CT-1002 (71) carries the clause quote from the register.
  assert.equal(roi.topClause.contractId, 'CT-1002');
  assert.match(roi.topClause.clause, /Auto-renews for a further 24 months/);
  assert.equal(roi.topClause.sourceLabel, 'Sample register');
  assert.equal(roi.escalate.contractId, 'CT-1002');
  assert.equal(roi.escalate.grade, 'warning');
  assert.equal(roi.escalate.score, 71);
});

test('the clause column is parsed from the register table', () => {
  const c = normalizeContract({ id: 'X1', vendor: 'Acme', clause: '  Notice 30 days before expiry.  ' });
  assert.equal(c.clause, 'Notice 30 days before expiry.');
  assert.equal(normalizeContract({ id: 'X2', vendor: 'Acme' }).clause, null);
});

test('isPermissionError recognises 403/401 errors in any shape', () => {
  const e403 = Object.assign(new Error('403 Forbidden'), { status: 403 });
  assert.equal(isPermissionError(e403), true);
  assert.equal(isPermissionError(new Error('401 Unauthorized: token expired')), true);
  assert.equal(isPermissionError(Object.assign(new Error('nope'), { code: 'permission-denied' })), true);
  assert.equal(isPermissionError(new Error('Access denied for user')), true);
  assert.equal(isPermissionError(new Error('500 Internal Server Error')), false);
  assert.equal(isPermissionError(new Error('404 Not Found')), false);
  assert.equal(isPermissionError(null), false);
});

test('accessGuidance gives the page link, a copy-ready message and steps', () => {
  const g = accessGuidance({ pageUrl: 'https://example.atlassian.net/wiki/pages/123', pageId: '123', title: 'Contract register 2027' });
  assert.equal(g.code, 'permission-denied');
  assert.match(g.title, /didn't share/);
  assert.equal(g.requestUrl, 'https://example.atlassian.net/wiki/pages/123');
  assert.match(g.requestMessage, /view access/);
  assert.match(g.requestMessage, /wiki\/pages\/123/);
  assert.equal(g.steps.length, 3);
  assert.match(g.steps[2], /cached register|Jira incident/);
});
