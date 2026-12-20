import test from 'node:test';
import assert from 'node:assert/strict';

import { evaluateContract } from '../src/domain/rules.js';
import { assessContract, gradeOf, summarize, sortAssessments } from '../src/domain/risk.js';
import { normalizeContract, withIncidents } from '../src/domain/contracts.js';

const asOf = '2026-12-14';

function contract(overrides = {}) {
  return withIncidents(
    normalizeContract({
      id: 'C1',
      vendor: 'Acme',
      item: 'Pumps',
      currentUnitPrice: '1,000,000',
      newUnitPrice: '1,050,000',
      currentTermMonths: '12',
      newTermMonths: '12',
      renewalDate: '2027-03-01',
      noticeDeadline: '2027-02-01',
      autoRenew: 'N',
      penaltyRate: '0%',
      soleSource: 'N',
      alternativeSuppliers: '2',
      ...overrides
    }),
    {}
  );
}

const points = (findings) => Object.fromEntries(findings.map((f) => [f.id, f.points]));

test('R1 boundary: 7 / 30 / 60 days', () => {
  const cases = [
    ['2026-12-21', 25],
    ['2026-12-22', 15],
    ['2027-01-13', 15],
    ['2027-01-14', 8],
    ['2027-02-12', 8],
    ['2027-02-13', 0]
  ];
  for (const [deadline, expected] of cases) {
    const f = evaluateContract(contract({ noticeDeadline: deadline }), { asOf }).find((x) => x.id === 'R1');
    assert.equal(f.points, expected, `notice ${deadline}`);
  }
});

test('R1 marks an overdue notice deadline as a hit, not a negative number', () => {
  const f = evaluateContract(contract({ noticeDeadline: '2026-12-01' }), { asOf }).find((x) => x.id === 'R1');
  assert.equal(f.status, 'hit');
  assert.equal(f.points, 25);
  assert.match(f.detail, /passed 13 day/);
});

test('R2 boundaries: 5% / 10% / 20% and a price drop', () => {
  const cases = [
    ['1,000,000', '1,050,000', 5],
    ['1,000,000', '1,100,000', 12],
    ['1,000,000', '1,200,000', 20],
    ['1,000,000', '1,000,000', 0],
    ['1,000,000', '900,000', 0]
  ];
  for (const [current, next, expected] of cases) {
    const f = evaluateContract(contract({ currentUnitPrice: current, newUnitPrice: next }), { asOf }).find((x) => x.id === 'R2');
    assert.equal(f.points, expected, `${current} -> ${next}`);
  }
});

test('R3: 2x and 3x term extensions', () => {
  assert.equal(evaluateContract(contract({ newTermMonths: '24' }), { asOf }).find((f) => f.id === 'R3').points, 8);
  assert.equal(evaluateContract(contract({ newTermMonths: '36' }), { asOf }).find((f) => f.id === 'R3').points, 15);
  assert.equal(evaluateContract(contract({ newTermMonths: '18' }), { asOf }).find((f) => f.id === 'R3').points, 0);
});

test('R5 counts penalty in months of the current price', () => {
  assert.equal(evaluateContract(contract({ penaltyRate: '25%' }), { asOf }).find((f) => f.id === 'R5').points, 10);
  assert.equal(evaluateContract(contract({ penaltyRate: '8%' }), { asOf }).find((f) => f.id === 'R5').points, 5);
  assert.equal(evaluateContract(contract({ penaltyRate: '0%' }), { asOf }).find((f) => f.id === 'R5').points, 0);
});

test('R6 needs sole source AND zero alternatives', () => {
  const sole = evaluateContract(contract({ soleSource: 'Y', alternativeSuppliers: '0' }), { asOf }).find((f) => f.id === 'R6');
  const withAlternative = evaluateContract(contract({ soleSource: 'Y', alternativeSuppliers: '1' }), { asOf }).find((f) => f.id === 'R6');
  assert.equal(sole.points, 10);
  assert.equal(withAlternative.points, 0);
});

test('R7 needs two incident issues', () => {
  const one = withIncidents(contract(), { acme: { count: 1, keys: ['OPS-1'] } });
  const two = withIncidents(contract(), { acme: { count: 2, keys: ['OPS-1', 'OPS-2'] } });
  assert.equal(evaluateContract(one, { asOf }).find((f) => f.id === 'R7').points, 0);
  const r7 = evaluateContract(two, { asOf }).find((f) => f.id === 'R7');
  assert.equal(r7.points, 8);
  assert.deepEqual(r7.sources.map((s) => s.key), ['OPS-1', 'OPS-2']);
});

test('missing input is reported, never scored as safe', () => {
  const f = evaluateContract(contract({ noticeDeadline: '' }), { asOf }).find((x) => x.id === 'R1');
  assert.equal(f.status, 'needs-input');
  assert.equal(f.points, 0);
  const a = assessContract(contract({ noticeDeadline: '' }), { asOf });
  assert.equal(a.needsChecking, true);
  assert.deepEqual(a.missingInputs, ['noticeDeadline']);
});

test('score is the plain sum of the rules and never exceeds 100', () => {
  const worst = contract({
    noticeDeadline: '2026-12-15',
    newUnitPrice: '2,000,000',
    newTermMonths: '36',
    autoRenew: 'Y',
    penaltyRate: '50%',
    soleSource: 'Y',
    alternativeSuppliers: '0'
  });
  const a = assessContract(withIncidents(worst, { acme: { count: 3, keys: ['a', 'b', 'c'] } }), { asOf });
  // Every rule at its maximum: 25 + 20 + 15 + 10 + 10 + 10 + 8 = 98.
  assert.equal(a.score, 98);
  assert.ok(a.score <= 100);
  assert.equal(a.grade, 'warning');
});

test('grades follow the thresholds', () => {
  assert.equal(gradeOf(0), 'safe');
  assert.equal(gradeOf(29), 'safe');
  assert.equal(gradeOf(30), 'watch');
  assert.equal(gradeOf(59), 'watch');
  assert.equal(gradeOf(60), 'warning');
  assert.equal(gradeOf(100), 'warning');
  assert.equal(gradeOf(35, { watch: 36, warning: 80 }), 'safe');
});

test('sorting puts warnings first, then score, then the nearest deadline', () => {
  const list = [
    { grade: 'safe', score: 0, daysToNotice: 5 },
    { grade: 'warning', score: 70, daysToNotice: 40 },
    { grade: 'warning', score: 70, daysToNotice: 3 },
    { grade: 'watch', score: 40, daysToNotice: 10 }
  ];
  const sorted = sortAssessments(list).map((x) => `${x.grade}:${x.score}:${x.daysToNotice}`);
  assert.deepEqual(sorted, ['warning:70:3', 'warning:70:40', 'watch:40:10', 'safe:0:5']);
});

test('summarize counts what the dashboard header shows', () => {
  const list = [
    assessContract(contract({ noticeDeadline: '2026-12-20', newUnitPrice: '1,250,000', autoRenew: 'Y', penaltyRate: '30' }), { asOf }),
    assessContract(contract({ noticeDeadline: '2027-06-01' }), { asOf }),
    assessContract(contract({ noticeDeadline: '' }), { asOf })
  ];
  const s = summarize(list, { asOf });
  assert.equal(s.total, 3);
  assert.equal(s.needsChecking, 1);
  assert.equal(s.dueIn30Days, 1);
  assert.equal(s.warning + s.watch + s.safe, 3);
});

test('the same contract always produces the same score (determinism)', () => {
  const c = contract({ noticeDeadline: '2027-01-04', newUnitPrice: '1,200,000', newTermMonths: '24', autoRenew: 'Y', penaltyRate: '35%' });
  const runs = [1, 2, 3].map(() => JSON.stringify(assessContract(c, { asOf }).findings));
  assert.equal(new Set(runs).size, 1);
});
