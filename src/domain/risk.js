/**
 * Score aggregation, grading and the dashboard summary.
 * The score is a sum, capped at 100. Nothing else adjusts it.
 */

import { evaluateContract, daysUntil, GRADE_THRESHOLDS } from './rules.js';

export function gradeOf(score, thresholds = GRADE_THRESHOLDS) {
  if (score >= thresholds.warning) return 'warning';
  if (score >= thresholds.watch) return 'watch';
  return 'safe';
}

/**
 * Annualised contract value: the renewal price for the whole term scaled to
 * twelve months (new price first, current price when the new one is missing).
 * A 36-month lease at 27,000,000 is 9,000,000 a year. Null when there is no
 * price to annualise — never guessed.
 */
export function annualValueOf(contract) {
  const price = contract.newUnitPrice ?? contract.currentUnitPrice;
  const term = contract.newTermMonths ?? contract.currentTermMonths;
  if (price === null || price === undefined) return null;
  if (term && term > 0) return Math.round(price * (12 / term));
  return Math.round(price);
}

/** Compact money for the ROI banner: ₩34.6M, $1.2M, ₩980K. */
export function formatMoney(value, currency = 'KRW') {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  const symbol =
    currency === 'KRW' ? '₩' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : `${currency} `;
  const n = Number(value);
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${symbol}${(n / 1e9).toFixed(abs >= 1e10 ? 0 : 1)}B`;
  if (abs >= 1e6) return `${symbol}${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${symbol}${Math.round(n / 1e3)}K`;
  return `${symbol}${n.toLocaleString('en-US')}`;
}

/**
 * @param {object} contract
 * @param {{asOf: string, thresholds?: object}} ctx
 */
export function assessContract(contract, ctx) {
  const thresholds = { ...GRADE_THRESHOLDS, ...(ctx.thresholds || {}) };
  const findings = evaluateContract(contract, { asOf: ctx.asOf });
  const rawScore = findings.reduce((sum, f) => sum + f.points, 0);
  const score = Math.min(100, rawScore);
  const needsChecking = findings.some((f) => f.status === 'needs-input');
  const missingInputs = findings.filter((f) => f.status === 'needs-input').flatMap((f) => f.inputs ? Object.keys(f.inputs).filter((k) => f.inputs[k] === null) : []);
  return {
    contractId: contract.id,
    vendor: contract.vendor,
    item: contract.item,
    score,
    grade: gradeOf(score, thresholds),
    needsChecking,
    missingInputs: [...new Set(missingInputs)],
    findings,
    checkedRules: findings.filter((f) => f.status !== 'needs-input').length,
    totalRules: findings.length,
    daysToNotice: contract.noticeDeadline ? daysUntil(contract.noticeDeadline, ctx.asOf) : null,
    daysToRenewal: contract.renewalDate ? daysUntil(contract.renewalDate, ctx.asOf) : null,
    renewalDate: contract.renewalDate,
    noticeDeadline: contract.noticeDeadline,
    effectiveDate: contract.effectiveDate || null,
    supersedes: contract.supersedes || null,
    isAmendment: Boolean(contract.isAmendment || contract.supersedes),
    superseded: Boolean(contract.superseded),
    supersededBy: contract.supersededBy || null,
    supersededByEffectiveDate: contract.supersededByEffectiveDate || null,
    annualValue: annualValueOf(contract),
    currency: contract.currency || 'KRW',
    clause: contract.clause || null,
    source: contract.source || null
  };
}

const GRADE_ORDER = { warning: 0, watch: 1, safe: 2 };

/** Sort: worst grade first, then score, then nearest notice deadline. Superseded rows always last. */
export function sortAssessments(list) {
  return [...list].sort((a, b) => {
    const sup = (a.superseded ? 1 : 0) - (b.superseded ? 1 : 0);
    if (sup !== 0) return sup;
    const g = GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade];
    if (g !== 0) return g;
    if (b.score !== a.score) return b.score - a.score;
    const da = a.daysToNotice === null ? Number.POSITIVE_INFINITY : a.daysToNotice;
    const db = b.daysToNotice === null ? Number.POSITIVE_INFINITY : b.daysToNotice;
    return da - db;
  });
}

/** Header numbers for the dashboard. Superseded rows are excluded from the counts. */
export function summarize(assessments, ctx) {
  const active = assessments.filter((a) => !a.superseded);
  const counts = { warning: 0, watch: 0, safe: 0 };
  for (const a of active) counts[a.grade] += 1;
  return {
    total: active.length,
    warning: counts.warning,
    watch: counts.watch,
    safe: counts.safe,
    needsChecking: active.filter((a) => a.needsChecking).length,
    dueIn30Days: active.filter((a) => a.daysToNotice !== null && a.daysToNotice <= 30 && a.daysToNotice >= 0).length,
    overdueNotice: active.filter((a) => a.daysToNotice !== null && a.daysToNotice < 0).length,
    asOf: ctx.asOf
  };
}

/** One line per contract, used by both the UI table and the MCP list tool. */
export function toRow(a) {
  return {
    contractId: a.contractId,
    vendor: a.vendor,
    item: a.item,
    score: a.score,
    grade: a.grade,
    needsChecking: a.needsChecking,
    noticeDeadline: a.noticeDeadline,
    daysToNotice: a.daysToNotice,
    renewalDate: a.renewalDate,
    daysToRenewal: a.daysToRenewal,
    annualValue: a.annualValue,
    clause: a.clause || null,
    effectiveDate: a.effectiveDate || null,
    supersedes: a.supersedes || null,
    superseded: Boolean(a.superseded),
    supersededBy: a.supersededBy || null,
    supersededByEffectiveDate: a.supersededByEffectiveDate || null
  };
}

/**
 * ROI banner numbers for the top of the dashboard and the Rovo tool output.
 * At-risk ARR is the annualised value of contracts graded warning; the banner
 * also carries the nearest notice deadline, the nearest renewal date and the
 * clause quote from the worst contract that has one in the register.
 * `assessments` is expected worst-first (sortAssessments).
 */
export function roiSummary(assessments, { asOf } = {}) {
  // Superseded old contracts never count and never get quoted: the latest
  // effective-date amendment is the document that binds the renewal.
  const active = assessments.filter((a) => !a.superseded);
  const warning = active.filter((a) => a.grade === 'warning');
  const watch = active.filter((a) => a.grade === 'watch');
  const atRiskArr = warning.reduce((sum, a) => sum + (a.annualValue || 0), 0);
  const watchArr = watch.reduce((sum, a) => sum + (a.annualValue || 0), 0);
  const currencies = [...new Set(warning.map((a) => a.currency || 'KRW'))];
  const currency = currencies.length === 1 ? currencies[0] : currencies.length === 0 ? 'KRW' : 'MIXED';

  const notices = active.filter((a) => a.daysToNotice !== null).sort((a, b) => a.daysToNotice - b.daysToNotice);
  const nearestNotice = notices[0] || null;
  const renewals = active.filter((a) => a.daysToRenewal !== null).sort((a, b) => a.daysToRenewal - b.daysToRenewal);
  const nearestRenewal = renewals[0] || null;

  const clauseRow = active.find((a) => a.clause) || null;
  const escalateRow = warning[0] || active[0] || null;

  return {
    asOf: asOf || null,
    currency,
    atRiskArr,
    atRiskCount: warning.length,
    atRiskArrText: formatMoney(atRiskArr, currency),
    watchArr,
    watchArrText: formatMoney(watchArr, currency === 'MIXED' ? 'KRW' : currency),
    nextNotice: nearestNotice
      ? {
          contractId: nearestNotice.contractId,
          vendor: nearestNotice.vendor,
          noticeDeadline: nearestNotice.noticeDeadline,
          daysToNotice: nearestNotice.daysToNotice
        }
      : null,
    nextRenewal: nearestRenewal
      ? {
          contractId: nearestRenewal.contractId,
          vendor: nearestRenewal.vendor,
          renewalDate: nearestRenewal.renewalDate,
          daysToRenewal: nearestRenewal.daysToRenewal
        }
      : null,
    topClause: clauseRow
      ? {
          contractId: clauseRow.contractId,
          vendor: clauseRow.vendor,
          clause: clauseRow.clause,
          sourceLabel: clauseRow.source?.kind === 'confluence' ? 'Confluence contract register' : 'Sample register',
          sourceUrl: clauseRow.source?.url || null
        }
      : null,
    escalate: escalateRow
      ? {
          contractId: escalateRow.contractId,
          vendor: escalateRow.vendor,
          score: escalateRow.score,
          grade: escalateRow.grade,
          clause: escalateRow.clause || null
        }
      : null
  };
}
