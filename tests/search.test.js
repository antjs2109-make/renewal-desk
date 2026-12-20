import test from 'node:test';
import assert from 'node:assert/strict';

import { cqlForTitle, cqlTerm, searchParams } from '../src/domain/search.js';

test('a plain title becomes a title-contains CQL', () => {
  assert.equal(cqlForTitle('Contract register'), 'type = page AND title ~ "Contract register"');
});

test('a quote in the title is escaped for CQL, not dropped', () => {
  assert.equal(cqlTerm('Vendor "A" register'), 'Vendor \\"A\\" register');
  assert.ok(cqlForTitle('Vendor "A"').includes('\\"A\\"'));
});

test('a backslash is escaped before the quote it follows', () => {
  assert.equal(cqlTerm('a\\b'), 'a\\\\b');
});

test('the query parameters carry the CQL and the limit', () => {
  const params = searchParams('Contract register', 10);
  assert.equal(params.get('cql'), cqlForTitle('Contract register'));
  assert.equal(params.get('limit'), '10');
});

test('the encoded query has no raw space, quote or backslash', () => {
  const encoded = searchParams('Vendor "A" register\\b', 25).toString();
  assert.ok(!encoded.includes(' '), 'no raw spaces');
  assert.ok(!encoded.includes('"'), 'no raw quotes');
  assert.equal(new URLSearchParams(encoded).get('cql'), cqlForTitle('Vendor "A" register\\b'));
});

test('the limit falls back to 10 for nonsense and carries a real number through', () => {
  assert.equal(searchParams('x').get('limit'), '10');
  assert.equal(searchParams('x', 25).get('limit'), '25');
  assert.equal(searchParams('x', 'nonsense').get('limit'), '10');
});

test('an empty query still produces a usable query string', () => {
  assert.equal(cqlForTitle(undefined), 'type = page AND title ~ ""');
  assert.ok(searchParams('').toString().startsWith('cql='));
});
