/**
 * Register parser: Confluence storage format -> contract rows.
 *
 * Confluence pages are HTML. We only need tables, so this reads <table>,
 * <tr>, <td>/<th>, strips tags and decodes entities. Anything it cannot map
 * is reported with the row number and the reason — the app shows "could not
 * read 2 rows" instead of silently dropping them.
 */

import { FIELD_ALIASES, normalizeContract } from './contracts.js';

const ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' '
};

export function stripTags(html) {
  return String(html)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

function cellsOf(rowHtml) {
  const cells = [];
  const re = /<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(rowHtml)) !== null) cells.push(stripTags(m[2]));
  return cells;
}

/** Map a header text to a canonical field, or null. */
export function headerToField(text) {
  const t = String(text).toLowerCase().replace(/\s+/g, ' ').trim();
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    if (aliases.includes(t)) return field;
  }
  return null;
}

export function parseTables(html) {
  const tables = [];
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let t;
  while ((t = tableRe.exec(String(html))) !== null) {
    const rows = [];
    const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let r;
    while ((r = rowRe.exec(t[1])) !== null) rows.push(cellsOf(r[1]));
    if (rows.length) tables.push(rows);
  }
  return tables;
}

/**
 * @param {string} html storage-format body
 * @param {{pageId?: string, pageUrl?: string}} meta
 */
export function parseRegisterTable(html, meta = {}) {
  const tables = parseTables(html);
  if (!tables.length) {
    return {
      contracts: [],
      unreadable: [],
      error: 'no-table',
      message: 'No table found on the page. Expected one row per contract.',
      headers: [],
      missingColumns: []
    };
  }

  // Pick the table with the most recognised headers, so a layout table earlier
  // on the page does not win.
  let best = null;
  for (const rows of tables) {
    const headers = rows[0].map(headerToField);
    const score = headers.filter(Boolean).length;
    if (!best || score > best.score) best = { rows, headers, score };
  }

  const { rows, headers } = best;
  const missingColumns = ['vendor', 'item', 'noticeDeadline', 'currentUnitPrice', 'newUnitPrice'].filter((f) => !headers.includes(f));
  if (!headers.some(Boolean)) {
    return {
      contracts: [],
      unreadable: [],
      error: 'unrecognised-headers',
      message: 'The table has no column names this app recognises.',
      headers: rows[0],
      missingColumns
    };
  }

  const contracts = [];
  const unreadable = [];
  rows.slice(1).forEach((cells, i) => {
    if (cells.every((c) => c === '')) return;
    const raw = {};
    headers.forEach((field, col) => {
      if (field) raw[field] = cells[col] ?? '';
    });
    if (!raw.vendor) {
      unreadable.push({ row: i + 2, reason: 'No vendor in the row.', cells });
      return;
    }
    contracts.push(normalizeContract(raw, { ...meta, index: contracts.length }));
  });

  return {
    contracts,
    unreadable,
    error: null,
    message: `Read ${contracts.length} contract(s)${unreadable.length ? `, ${unreadable.length} row(s) unreadable` : ''}.`,
    headers: rows[0],
    missingColumns
  };
}
