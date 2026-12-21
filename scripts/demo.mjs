/**
 * Runs the engine over the sample register and prints what the app shows.
 * Useful for a quick sanity check before recording the demo video, and it is
 * the same code path the global page uses.
 *
 *   node scripts/demo.mjs
 *   node scripts/demo.mjs CT-1004
 */
import { getDashboard, getContract } from '../src/service.js';
import { createFakePorts } from '../tests/helpers/fakePorts.js';
import { roiLine } from '../src/mcp/tools.js';

const asOf = process.argv[3] || new Date().toISOString().slice(0, 10);
const ports = createFakePorts({ today: asOf });

if (process.argv[2] && !['--list', 'list'].includes(process.argv[2])) {
  const detail = await getContract(ports, { contractId: process.argv[2] });
  const a = detail.assessment;
  console.log(`${a.vendor} — ${a.item}`);
  if (a.superseded) {
    console.log(`SUPERSEDED by ${a.supersededBy} (effective ${a.supersededByEffectiveDate}) — this old row is excluded from the score; cite ${a.supersededBy}.`);
  } else if (a.effectiveDate || a.supersedes) {
    console.log(a.supersedes ? `Amendment — effective ${a.effectiveDate || 'not recorded'}, supersedes ${a.supersedes}.` : `Effective date: ${a.effectiveDate}.`);
  }
  console.log(`${a.score}/100  ${a.grade.toUpperCase()}${a.needsChecking ? '  (needs checking)' : ''}   as of ${detail.asOf}\n`);
  for (const f of a.findings) {
    const mark = f.status === 'hit' ? `+${f.points}` : f.status === 'needs-input' ? '—' : ' 0';
    console.log(`${f.id} ${mark.padStart(3)}  ${f.title}`);
    console.log(`        ${f.detail}`);
    console.log(`        ${f.formula}`);
    const src = (f.sources || []).map((s) => s.key || s.label).join(', ');
    if (src) console.log(`        source: ${src}`);
  }
  process.exit(0);
}

const dash = await getDashboard(ports);
const s = dash.summary;
console.log(`Renewal Desk — ${dash.sync.source} — as of ${dash.asOf}`);
console.log(roiLine(dash.roi));
console.log(`${s.total} contracts | ${s.warning} warning | ${s.watch} watch | ${s.safe} safe | ${s.needsChecking} needs checking | ${s.dueIn30Days} notices inside 30 days\n`);
const header = ['ID', 'VENDOR', 'NOTICE', 'DAYS', 'SCORE', 'GRADE'];
console.log(header.join('\t'));
for (const r of dash.rows) {
  console.log(
    [
      r.contractId,
      `${r.vendor} — ${r.item}`.slice(0, 46),
      r.noticeDeadline || 'not recorded',
      r.daysToNotice === null ? '?' : String(r.daysToNotice),
      `${r.score}/100`,
      r.grade.toUpperCase() + (r.needsChecking ? '*' : '')
    ].join('\t')
  );
}
console.log('\n* needs checking: a rule input is empty, so that rule was not scored.');
if (dash.superseded?.count) {
  console.log(`\nSuperseded by a later amendment (excluded from scores and ROI) — ${dash.superseded.count}:`);
  for (const r of dash.superseded.rows) {
    console.log(
      `${r.contractId}\t${r.vendor} — ${r.item}`.slice(0, 70) +
        `\tSUPERSEDED by ${r.supersededBy} (effective ${r.supersededByEffectiveDate})`
    );
  }
}
