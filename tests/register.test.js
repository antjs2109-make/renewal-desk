import test from 'node:test';
import assert from 'node:assert/strict';

import { parseRegisterTable, parseTables, headerToField, stripTags } from '../src/domain/register.js';
import { REGISTER_HTML } from './helpers/fakePorts.js';

test('stripTags keeps the text and decodes the entities Confluence writes', () => {
  assert.equal(stripTags('<p>Kim &amp; Co<br/>Ltd</p>'), 'Kim & Co Ltd');
  assert.equal(stripTags('<strong>1,800</strong>&nbsp;KRW'), '1,800 KRW');
});

test('headerToField maps English and Korean headers', () => {
  assert.equal(headerToField('Notice Deadline'), 'noticeDeadline');
  assert.equal(headerToField('공급사'), 'vendor');
  assert.equal(headerToField('신규단가'), 'newUnitPrice');
  assert.equal(headerToField('Random'), null);
});

test('parseTables finds every table on the page', () => {
  const html = '<table><tr><th>A</th></tr><tr><td>1</td></tr></table><table><tr><th>B</th></tr></table>';
  assert.equal(parseTables(html).length, 2);
});

test('the register table wins over a layout table above it', () => {
  const html = `<table><tr><td>Header banner</td></tr></table>${REGISTER_HTML}`;
  const parsed = parseRegisterTable(html, { pageId: '1' });
  assert.equal(parsed.contracts.length, 2);
  assert.equal(parsed.contracts[0].vendor, 'Hanwha Office Solutions');
  assert.equal(parsed.contracts[0].newUnitPrice, 2020000);
  assert.equal(parsed.contracts[0].penaltyRate, 0.1);
  assert.equal(parsed.contracts[0].autoRenew, true);
  assert.match(parsed.contracts[0].clause, /Auto-renews unless written notice/);
  assert.deepEqual(parsed.missingColumns, []);
});

test('a page without a table says so instead of returning an empty register', () => {
  const parsed = parseRegisterTable('<p>No table here</p>');
  assert.equal(parsed.error, 'no-table');
  assert.equal(parsed.contracts.length, 0);
  assert.match(parsed.message, /No table/);
});

test('unrecognised headers are rejected with the header list', () => {
  const parsed = parseRegisterTable('<table><tr><th>Foo</th><th>Bar</th></tr><tr><td>1</td><td>2</td></tr></table>');
  assert.equal(parsed.error, 'unrecognised-headers');
  assert.deepEqual(parsed.headers, ['Foo', 'Bar']);
});

test('missing columns are listed, and the rows still load', () => {
  const html = `<table><tr><th>Vendor</th><th>Item</th><th>Notice Deadline</th></tr>
    <tr><td>Acme</td><td>Pumps</td><td>2027-01-04</td></tr></table>`;
  const parsed = parseRegisterTable(html);
  assert.equal(parsed.contracts.length, 1);
  assert.deepEqual(parsed.missingColumns, ['currentUnitPrice', 'newUnitPrice']);
  assert.equal(parsed.contracts[0].newUnitPrice, null);
});
