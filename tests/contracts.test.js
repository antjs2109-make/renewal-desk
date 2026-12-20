import test from 'node:test';
import assert from 'node:assert/strict';

import { parseNumber, parseRate, parseFlag, parseDate, normalizeContract, dedupeContracts } from '../src/domain/contracts.js';

test('parseNumber handles register formatting', () => {
  assert.equal(parseNumber('1,800,000'), 1800000);
  assert.equal(parseNumber('₩ 1,800,000'), 1800000);
  assert.equal(parseNumber('1800000 KRW'), 1800000);
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('n/a'), null);
  assert.equal(parseNumber(0), 0);
  assert.equal(parseNumber(undefined), null);
});

test('parseRate reads percent and fraction forms', () => {
  assert.equal(parseRate('10%'), 0.1);
  assert.equal(parseRate('35 %'), 0.35);
  assert.equal(parseRate('0.25'), 0.25);
  assert.equal(parseRate('0'), 0);
  assert.equal(parseRate(''), null);
});

test('parseFlag only accepts explicit words', () => {
  assert.equal(parseFlag('Y'), true);
  assert.equal(parseFlag('n'), false);
  assert.equal(parseFlag('예'), true);
  assert.equal(parseFlag('아니오'), false);
  assert.equal(parseFlag('maybe'), null);
  assert.equal(parseFlag(null), null);
});

test('parseDate normalises the three separators and rejects nonsense', () => {
  assert.equal(parseDate('2026-12-20'), '2026-12-20');
  assert.equal(parseDate('2026.1.4'), '2026-01-04');
  assert.equal(parseDate('2026/12/31'), '2026-12-31');
  assert.equal(parseDate('31/12/2026'), null);
  assert.equal(parseDate(''), null);
});

test('normalizeContract lists every rule input it could not read', () => {
  const c = normalizeContract({ id: 'X1', vendor: 'Acme', item: 'Pumps', currentUnitPrice: '1,000' });
  assert.equal(c.currentUnitPrice, 1000);
  assert.equal(c.newUnitPrice, null);
  assert.equal(c.noticeDeadline, null);
  assert.deepEqual(c.missingInputs, [
    'noticeDeadline',
    'newUnitPrice',
    'currentTermMonths',
    'newTermMonths',
    'autoRenew',
    'penaltyRate',
    'soleSource',
    'alternativeSuppliers'
  ]);
});

test('normalizeContract gives a stable id when the register has none', () => {
  assert.equal(normalizeContract({ vendor: 'Acme' }, { index: 4 }).id, 'row-5');
});

test('dedupeContracts keeps the first of an exact repeat', () => {
  const a = { id: 'A', vendor: 'V', renewalDate: '2027-01-01' };
  const out = dedupeContracts([a, { ...a, newUnitPrice: 1 }]);
  assert.equal(out.length, 1);
  assert.equal(out[0].newUnitPrice, undefined);
});
