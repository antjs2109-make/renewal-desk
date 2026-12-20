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
    renewalDate: contract.renewalDate,
    noticeDeadline: contract.noticeDeadline
  };
}

const GRADE_ORDER = { warning: 0, watch: 1, safe: 2 };

/** Sort: worst grade first, then score, then nearest notice deadline. */
export function sortAssessments(list) {
  return [...list].sort((a, b) => {
    const g = GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade];
    if (g !== 0) return g;
    if (b.score !== a.score) return b.score - a.score;
    const da = a.daysToNotice === null ? Number.POSITIVE_INFINITY : a.daysToNotice;
    const db = b.daysToNotice === null ? Number.POSITIVE_INFINITY : b.daysToNotice;
    return da - db;
  });
}

/** Header numbers for the dashboard. */
export function summarize(assessments, ctx) {
  const counts = { warning: 0, watch: 0, safe: 0 };
  for (const a of assessments) counts[a.grade] += 1;
  return {
    total: assessments.length,
    warning: counts.warning,
    watch: counts.watch,
    safe: counts.safe,
    needsChecking: assessments.filter((a) => a.needsChecking).length,
    dueIn30Days: assessments.filter((a) => a.daysToNotice !== null && a.daysToNotice <= 30 && a.daysToNotice >= 0).length,
    overdueNotice: assessments.filter((a) => a.daysToNotice !== null && a.daysToNotice < 0).length,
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
    renewalDate: a.renewalDate
  };
}
