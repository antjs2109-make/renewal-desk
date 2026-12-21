/**
 * The review issue: summary, plain text, ADF body, labels, checklist.
 * The same numbers the app shows land in the issue, so a reviewer never has
 * to reopen the app to know why the ticket exists.
 */

export const CHECKLIST = {
  warning: [
    'Confirm the notice deadline in writing with the vendor today',
    'Get one competing quote for the same scope before signing',
    'Check the penalty ceiling and the remaining term at the old price',
    'Escalate the price increase to the budget owner with the numbers below'
  ],
  watch: [
    'Confirm the notice deadline in writing with the vendor',
    'Ask the vendor for the price breakdown behind the increase',
    'Decide whether to renew, renegotiate or let it lapse'
  ],
  safe: [
    'Confirm the renewal date is still correct in the register',
    'File the signed copy after renewal'
  ]
};

export function dedupeLabel(contractId, renewalYear) {
  return `renewal-desk-${String(contractId).replace(/[^a-zA-Z0-9-]/g, '-')}-${renewalYear}`;
}

export function renewalYear(assessment) {
  const date = assessment.renewalDate || assessment.noticeDeadline;
  return date ? date.slice(0, 4) : 'unknown';
}

function num(value, suffix = '') {
  if (value === null || value === undefined) return 'not recorded';
  return `${value}${suffix}`;
}

/** Human-readable body. Kept plain so it can also be pasted into email. */
export function buildDescription(assessment, { asOf, registerUrl } = {}) {
  const hit = assessment.findings.filter((f) => f.status === 'hit');
  const unclear = assessment.findings.filter((f) => f.status === 'needs-input');
  const lines = [
    `Risk score ${assessment.score}/100 — ${assessment.grade.toUpperCase()} (as of ${asOf}).`,
    assessment.needsChecking
      ? `Needs checking: ${assessment.missingInputs.join(', ')} — those rules were skipped, not scored as safe.`
      : 'All seven rules could be evaluated.',
    ...(assessment.superseded
      ? [`Superseded: this row is superseded by ${assessment.supersededBy} (effective ${assessment.supersededByEffectiveDate}); cite the latest effective document.`]
      : assessment.effectiveDate || assessment.supersedes
        ? [
            assessment.supersedes
              ? `Document: amendment effective ${assessment.effectiveDate || 'not recorded'} — supersedes ${assessment.supersedes}.`
              : `Effective date: ${assessment.effectiveDate}.`
          ]
        : []),
    ...(assessment.clause ? [`Contract clause (Confluence register): "${assessment.clause}"`] : []),
    '',
    'Why:'
  ];
  for (const f of hit) {
    lines.push(`- ${f.id} ${f.title}: +${f.points} — ${f.detail} [${f.formula}]`);
  }
  if (unclear.length) {
    lines.push('');
    lines.push('Not evaluated:');
    for (const f of unclear) lines.push(`- ${f.id} ${f.title}: ${f.detail}`);
  }
  lines.push('');
  lines.push('Checklist:');
  for (const item of CHECKLIST[assessment.grade]) lines.push(`- [ ] ${item}`);
  lines.push('');
  lines.push('Source:');
  if (registerUrl) lines.push(`- Contract register: ${registerUrl}`);
  for (const f of assessment.findings) {
    for (const s of f.sources || []) {
      if (s.kind === 'jira' && s.key) lines.push(`- ${f.id} history: ${s.key}`);
    }
  }
  return lines.join('\n');
}

/** Minimal ADF — headings, bullets and paragraphs, nothing exotic. */
export function toAdf(assessment, opts = {}) {
  const text = buildDescription(assessment, opts).split('\n');
  const content = [];
  let bulletBuffer = [];

  const flushBullets = () => {
    if (bulletBuffer.length) {
      content.push({
        type: 'bulletList',
        content: bulletBuffer.map((t) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }]
        }))
      });
      bulletBuffer = [];
    }
  };

  for (const line of text) {
    if (line.startsWith('- ')) {
      bulletBuffer.push(line.slice(2));
      continue;
    }
    flushBullets();
    if (line.trim() === '') continue;
    content.push({ type: 'paragraph', content: [{ type: 'text', text: line }] });
  }
  flushBullets();
  return { type: 'doc', version: 1, content };
}

export function buildIssueDraft(assessment, { asOf, projectKey, registerUrl, assigneeId = null } = {}) {
  const summary = `[Renewal] ${assessment.vendor || 'Unknown vendor'} — ${assessment.item || 'contract'} (${assessment.grade}, ${assessment.score})`;
  return {
    projectKey,
    issueType: 'Task',
    summary: summary.slice(0, 255),
    labels: ['renewal', 'renewal-desk', `risk-${assessment.grade}`, dedupeLabel(assessment.contractId, renewalYear(assessment))],
    ...(assigneeId ? { assigneeId } : {}),
    ...(assessment.noticeDeadline ? { duedate: assessment.noticeDeadline } : {}),
    description: { type: 'doc', version: 1, content: toAdf(assessment, { asOf, registerUrl }).content },
    descriptionText: buildDescription(assessment, { asOf, registerUrl })
  };
}
