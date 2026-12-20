/**
 * Three MCP tools. Each one calls the same service as the UI, so an agent and
 * a human reading the same contract see the same number, the same evidence and
 * the same grade. Return values are plain text because that is what an agent
 * reads back to the user.
 */

import { getDashboard, getContract, createReviewIssue, UserFacingError } from '../service.js';

function clampDays(value, fallback = 90) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(365, Math.max(1, Math.round(n)));
}

function line(row) {
  const notice = row.noticeDeadline ? `${row.noticeDeadline} (${row.daysToNotice}d)` : 'notice deadline not recorded';
  return `${row.contractId} | ${row.vendor} — ${row.item} | ${row.grade.toUpperCase()} ${row.score}/100 | notice ${notice}`;
}

/** list-upcoming-renewals */
export async function listUpcomingRenewals(ports, payload = {}) {
  const days = clampDays(payload.days);
  const grade = payload.grade ? String(payload.grade).toLowerCase() : null;
  const dash = await getDashboard(ports);
  const undated = dash.rows.filter((r) => r.daysToNotice === null).length;
  let rows = dash.rows.filter((r) => r.daysToNotice !== null && r.daysToNotice <= days);
  if (grade) rows = rows.filter((r) => r.grade === grade);
  const tail = undated ? `\n${undated} contract(s) have no notice deadline in the register and are not listed here — they show as "needs checking" in the app.` : '';
  if (!rows.length) {
    return `No renewal${grade ? ` graded ${grade}` : ''} with a notice deadline inside ${days} days, as of ${dash.asOf}.${tail}`;
  }
  const header = `${rows.length} renewal(s) inside ${days} days, as of ${dash.asOf}:`;
  const body = rows.map((r) => `- ${line(r)}${r.needsChecking ? ' | needs checking' : ''}`).join('\n');
  return `${header}\n${body}${tail}\n\nSource: ${dash.sync.source === 'sample' ? 'sample data (no register connected)' : dash.sync.message}`;
}

/** get-renewal-risk */
export async function getRenewalRisk(ports, payload = {}) {
  const contractId = payload.contractId;
  if (!contractId) return 'Missing contractId. Call list-upcoming-renewals first and pass one of the ids it returns.';
  try {
    const detail = await getContract(ports, { contractId });
    const a = detail.assessment;
    const hits = a.findings.filter((f) => f.status === 'hit');
    const unsure = a.findings.filter((f) => f.status === 'needs-input');
    const parts = [
      `${a.vendor} — ${a.item}: ${a.score}/100 (${a.grade.toUpperCase()}), as of ${detail.asOf}.`,
      hits.length ? 'Why:' : 'No rule fired.',
      ...hits.map((f) => `- ${f.id} ${f.title}: +${f.points} — ${f.detail} [${f.formula}]`),
      unsure.length ? `Not evaluated (missing input): ${a.missingInputs.join(', ')}.` : '',
      detail.existingIssue ? `A review issue already exists: ${detail.existingIssue.key}` : '',
      detail.contract.source?.url ? `Register: ${detail.contract.source.url}` : ''
    ].filter(Boolean);
    return parts.join('\n');
  } catch (err) {
    if (err instanceof UserFacingError) return err.message;
    throw err;
  }
}

/** create-review-issue */
export async function createRenewalReviewIssue(ports, payload = {}) {
  const { contractId, projectKey, assigneeId } = payload;
  if (!contractId) return 'Missing contractId.';
  try {
    const result = await createReviewIssue(ports, { contractId, projectKey, assigneeId });
    if (result.created) return `Created ${result.issue.key}: ${result.issue.url}`;
    return `A review issue for this renewal already exists: ${result.existing.key} — ${result.existing.url}`;
  } catch (err) {
    if (err instanceof UserFacingError) return err.message;
    throw err;
  }
}
