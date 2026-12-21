/**
 * Contract normalisation.
 *
 * The register (a Confluence page) holds one row per contract as free text.
 * Everything downstream — rules, issue text, MCP tools — works on the shape
 * produced here, and every value that cannot be read stays `null` instead of
 * being guessed. A null is rendered as "needs checking", never as zero.
 */

/** Canonical field list with the register column aliases that feed it. */
export const FIELD_ALIASES = {
  id: ['contract id', 'contract no', 'contract number', '계약번호', 'id'],
  vendor: ['vendor', 'supplier', 'counterparty', '공급사', '협력사', '거래처'],
  item: ['item', 'item/service', 'service', '품목', '품명', '대상'],
  currentUnitPrice: ['current unit price', 'current price', '기존단가', '현재단가'],
  newUnitPrice: ['new unit price', 'new price', 'renewal price', '신규단가', '갱신단가'],
  currentTermMonths: ['current term', 'current term (months)', '기존기간', '현재기간'],
  newTermMonths: ['new term', 'new term (months)', '신규기간', '갱신기간'],
  renewalDate: ['renewal date', '갱신일', '갱신일자'],
  noticeDeadline: ['notice deadline', 'notice date', '통지기한', '통보기한'],
  effectiveDate: ['effective date', 'effective', '발효일', '시행일'],
  supersedes: ['supersedes', 'amends', 'amendment to', 'addendum to', 'supersedes contract', '구계약', '개정대상'],
  autoRenew: ['auto renew', 'auto-renew', 'automatic renewal', '자동연장'],
  penaltyRate: ['penalty rate', 'termination penalty', '위약금률', '해지위약금'],
  soleSource: ['sole source', 'sole-source', '단일공급사', '독점'],
  alternativeSuppliers: ['alternative suppliers', 'alternatives', '대체공급사'],
  clause: ['clause', 'contract clause', 'key clause', '계약조항', '주요조항', '특약']
};

/** Fields the seven rules need. A null here is reported, not defaulted. */
export const RULE_INPUTS = [
  'noticeDeadline',
  'currentUnitPrice',
  'newUnitPrice',
  'currentTermMonths',
  'newTermMonths',
  'autoRenew',
  'penaltyRate',
  'soleSource',
  'alternativeSuppliers'
];

const TRUE_WORDS = ['y', 'yes', 'true', 'o', '예', '유', '1'];
const FALSE_WORDS = ['n', 'no', 'false', 'x', '아니오', '무', '0'];

/** "1,800,000" | "₩ 1,800,000" | "1800000 KRW" -> 1800000 */
export function parseNumber(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cleaned = String(value)
    .replace(/[₩$€,\s]/g, '')
    .replace(/(krw|usd|eur|원)/gi, '');
  if (cleaned === '' || cleaned === '-') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** "12%" | "0.12" | "12 %" -> 0.12 */
export function parseRate(value) {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).trim();
  const isPercent = text.includes('%');
  const n = parseNumber(text.replace('%', ''));
  if (n === null) return null;
  return isPercent || n > 1 ? n / 100 : n;
}

/** "Y"/"N"/"예"/"아니오" -> true/false; anything else -> null (unknown). */
export function parseFlag(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  const text = String(value).trim().toLowerCase();
  if (TRUE_WORDS.includes(text)) return true;
  if (FALSE_WORDS.includes(text)) return false;
  return null;
}

/** ISO date, or null. Accepts "2026-12-20", "2026.12.20", "2026/12/20". */
export function parseDate(value) {
  if (!value) return null;
  const m = String(value)
    .trim()
    .match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
  if (!m) return null;
  const [, y, mo, d] = m;
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : iso;
}

/**
 * Turn one register row into a contract.
 * @param {Record<string, unknown>} raw row keyed by canonical field name
 * @param {{index?: number, pageId?: string, pageUrl?: string}} meta
 */
export function normalizeContract(raw, meta = {}) {
  const { index = 0, pageId = null, pageUrl = null } = meta;
  const contract = {
    id: raw.id ? String(raw.id).trim() : `row-${index + 1}`,
    vendor: raw.vendor ? String(raw.vendor).trim() : null,
    item: raw.item ? String(raw.item).trim() : null,
    currency: raw.currency ? String(raw.currency).trim().toUpperCase() : 'KRW',
    currentUnitPrice: parseNumber(raw.currentUnitPrice),
    newUnitPrice: parseNumber(raw.newUnitPrice),
    currentTermMonths: parseNumber(raw.currentTermMonths),
    newTermMonths: parseNumber(raw.newTermMonths),
    renewalDate: parseDate(raw.renewalDate),
    noticeDeadline: parseDate(raw.noticeDeadline),
    effectiveDate: parseDate(raw.effectiveDate),
    supersedes: raw.supersedes ? String(raw.supersedes).trim() : null,
    autoRenew: parseFlag(raw.autoRenew),
    penaltyRate: parseRate(raw.penaltyRate),
    soleSource: parseFlag(raw.soleSource),
    alternativeSuppliers: parseNumber(raw.alternativeSuppliers),
    clause: raw.clause ? String(raw.clause).trim() : null,
    source: { kind: 'confluence', pageId, url: pageUrl },
    incidents: { count: 0, keys: [] }
  };
  contract.missingInputs = RULE_INPUTS.filter((f) => contract[f] === null);
  return contract;
}

/** Attach the Jira incident history to a contract (matched on vendor name). */
export function withIncidents(contract, incidentsByVendor) {
  const key = (contract.vendor || '').toLowerCase();
  const found = incidentsByVendor[key] || { count: 0, keys: [] };
  return { ...contract, incidents: found };
}

/**
 * Resolve old-contract vs amendment conflicts inside one register.
 *
 * An amendment row (an addendum / 부속합의서) names the contract it replaces in
 * its `supersedes` column. Both rows join the same family; inside a family the
 * document with the latest `effectiveDate` is the one that counts (ties: the
 * later row). Every other row in the family is marked `superseded` with a
 * pointer to the winning document, so the UI can show a 'Superseded' badge and
 * the score / ROI totals never count the old terms twice.
 *
 * Nothing is guessed: an amendment with no effectiveDate cannot supersede a
 * dated contract, and a `supersedes` id that is not in the register is left
 * alone. Idempotent — running it on already-marked contracts gives the same
 * result.
 */
export function applySupersession(contracts) {
  const list = contracts.map((c) => ({
    ...c,
    isAmendment: Boolean(c.supersedes),
    superseded: false,
    supersededBy: null,
    supersededByEffectiveDate: null
  }));

  const idIndex = new Map();
  list.forEach((c, i) => {
    const key = String(c.id || '').trim().toLowerCase();
    if (key && !idIndex.has(key)) idIndex.set(key, i);
  });

  // Union-find over supersedes links (row i -> the row it amends).
  const parent = list.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  list.forEach((c, i) => {
    if (!c.supersedes) return;
    const target = idIndex.get(String(c.supersedes).trim().toLowerCase());
    if (target !== undefined && target !== i) union(i, target);
  });

  const families = new Map();
  list.forEach((_, i) => {
    const root = find(i);
    if (!families.has(root)) families.set(root, []);
    families.get(root).push(i);
  });

  for (const members of families.values()) {
    if (members.length < 2) continue;
    let winner = -1;
    for (const i of members) {
      const date = list[i].effectiveDate;
      if (!date) continue;
      if (winner === -1) {
        winner = i;
        continue;
      }
      const current = list[winner].effectiveDate;
      if (date > current || (date === current && i > winner)) winner = i;
    }
    // No dated document in the family -> the conflict cannot be resolved.
    if (winner === -1) continue;
    for (const i of members) {
      if (i === winner) continue;
      list[i].superseded = true;
      list[i].supersededBy = list[winner].id;
      list[i].supersededByEffectiveDate = list[winner].effectiveDate;
    }
  }

  return list;
}

/** Merge duplicate rows and drop exact repeats; keeps first occurrence order. */
export function dedupeContracts(contracts) {
  const seen = new Map();
  for (const c of contracts) {
    const key = `${c.id}|${c.vendor}|${c.renewalDate}`;
    if (!seen.has(key)) seen.set(key, c);
  }
  return [...seen.values()];
}
