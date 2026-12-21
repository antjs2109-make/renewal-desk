/**
 * Three MCP tools. Each one calls the same service as the UI, so an agent and
 * a human reading the same contract see the same number, the same evidence and
 * the same grade. Return values are plain text because that is what an agent
 * reads back to the user.
 *
 * Every answer opens with the same ROI line the dashboard banner shows:
 * at-risk ARR total, next renewal D-day, next notice deadline and the clause
 * quote from the worst at-risk contract in the Confluence register.
 */

import { getDashboard, getContract, createReviewIssue, UserFacingError } from '../service.js';

function clampDays(value, fallback = 90) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(365, Math.max(1, Math.round(n)));
}

function truncate(text, max = 140) {
  const s = String(text || '');
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

function dday(days) {
  if (days === null || days === undefined) return 'unknown';
  return days >= 0 ? `D-${days}` : `D+${Math.abs(days)} (overdue)`;
}

/** The ROI banner as one text line — first line of every MCP answer. */
export function roiLine(roi) {
  if (!roi) return '';
  const parts = [
    `at-risk ARR ${roi.atRiskArrText} across ${roi.atRiskCount} warning contract(s)`,
    `watch ${roi.watchArrText}`
  ];
  if (roi.nextRenewal) {
    parts.push(`next renewal ${dday(roi.nextRenewal.daysToRenewal)} ${roi.nextRenewal.renewalDate} (${roi.nextRenewal.contractId} ${roi.nextRenewal.vendor})`);
  }
  if (roi.nextNotice) {
    parts.push(`next notice ${dday(roi.nextNotice.daysToNotice)} ${roi.nextNotice.noticeDeadline} (${roi.nextNotice.contractId})`);
  }
  if (roi.topClause) {
    parts.push(`clause ${roi.topClause.contractId}: "${truncate(roi.topClause.clause)}"`);
  }
  if (roi.escalate) {
    parts.push(`1-click escalate: call create-review-issue with contractId ${roi.escalate.contractId}`);
  }
  return `RENEWAL DESK ROI — ${parts.join(' · ')}`;
}

function fallbackText(fallback) {
  if (!fallback) return '';
  const g = fallback.guidance || fallback;
  const lines = [`PERMISSION NEEDED — ${g.title || 'Confluence did not share the contract register'}.`, g.message || ''];
  if (g.requestUrl) lines.push(`Request access: ${g.requestUrl}`);
  if (g.requestMessage) lines.push(`Message to the page owner: ${g.requestMessage}`);
  const alt = fallback.alternative || {};
  lines.push('Alternative evidence (no Confluence access needed):');
  if (alt.cached) lines.push(`- Cached register: ${alt.cached.count} contract(s) from ${alt.cached.syncedAt || 'an earlier sync'}`);
  else lines.push('- Cached register: none yet');
  const incidents = alt.recentIncidents || [];
  if (incidents.length) {
    lines.push(`- Recent Jira incident issues (${incidents.length}):`);
    for (const i of incidents.slice(0, 5)) lines.push(`  - ${i.key} ${i.summary || ''}`.trimEnd());
  } else {
    lines.push('- Recent Jira incident issues: none found');
  }
  lines.push('Press Sync again after access is granted, or run list-upcoming-renewals again.');
  return lines.join('\n');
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
  if (dash.fallback && !dash.rows.length) {
    return fallbackText(dash.fallback);
  }
  const roi = roiLine(dash.roi);
  const undated = dash.rows.filter((r) => r.daysToNotice === null).length;
  const supersededCount = dash.superseded?.count || 0;
  let rows = dash.rows.filter((r) => r.daysToNotice !== null && r.daysToNotice <= days);
  if (grade) rows = rows.filter((r) => r.grade === grade);
  const tail = undated ? `\n${undated} contract(s) have no notice deadline in the register and are not listed here — they show as "needs checking" in the app.` : '';
  const supersededNote = supersededCount
    ? `\nNote: ${supersededCount} superseded register row(s) are excluded — where an old contract and an amendment conflict, the latest effective-date document is the one scored and cited.`
    : '';
  const cachedNote = dash.fallback ? '\nNote: Confluence access is needed — showing the cached register.' : '';
  if (!rows.length) {
    return `${roi}\n\nNo renewal${grade ? ` graded ${grade}` : ''} with a notice deadline inside ${days} days, as of ${dash.asOf}.${tail}${supersededNote}${cachedNote}`;
  }
  const header = `${rows.length} renewal(s) inside ${days} days, as of ${dash.asOf}:`;
  const body = rows.map((r) => `- ${line(r)}${r.needsChecking ? ' | needs checking' : ''}`).join('\n');
  return `${roi}\n\n${header}\n${body}${tail}${supersededNote}${cachedNote}\n\nSource: ${dash.sync.source === 'sample' ? 'sample data (no register connected)' : dash.sync.message}`;
}

/** get-renewal-risk */
export async function getRenewalRisk(ports, payload = {}) {
  const contractId = payload.contractId;
  if (!contractId) return 'Missing contractId. Call list-upcoming-renewals first and pass one of the ids it returns.';
  try {
    const detail = await getContract(ports, { contractId });
    const dash = await getDashboard(ports);
    const a = detail.assessment;
    const hits = a.findings.filter((f) => f.status === 'hit');
    const unsure = a.findings.filter((f) => f.status === 'needs-input');
    const parts = [
      roiLine(dash.roi),
      '',
      a.superseded
        ? `${a.vendor} — ${a.item}: SUPERSEDED by ${a.supersededBy} (effective ${a.supersededByEffectiveDate}). This old row is excluded from the score; call get-renewal-risk with ${a.supersededBy}.`
        : `${a.vendor} — ${a.item}: ${a.score}/100 (${a.grade.toUpperCase()}), as of ${detail.asOf}.`,
      !a.superseded && (a.effectiveDate || a.supersedes)
        ? a.supersedes
          ? `Document: amendment effective ${a.effectiveDate || 'not recorded'} — supersedes ${a.supersedes}.`
          : `Effective date: ${a.effectiveDate}.`
        : '',
      a.clause ? `Clause (${a.source?.kind === 'confluence' ? 'Confluence register' : 'Sample register'}): "${a.clause}"` : '',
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
    const dash = await getDashboard(ports);
    const roi = roiLine(dash.roi);
    if (result.created) return `${roi}\n\nCreated ${result.issue.key}: ${result.issue.url}`;
    return `${roi}\n\nA review issue for this renewal already exists: ${result.existing.key} — ${result.existing.url}`;
  } catch (err) {
    if (err instanceof UserFacingError) return err.message;
    throw err;
  }
}
