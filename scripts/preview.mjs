/**
 * Writes a static HTML preview of the dashboard and one detail screen using
 * the real render functions, so the design can be reviewed in a browser
 * without installing the app on a site.
 *
 *   node scripts/preview.mjs   ->  static/preview.html
 */
import { writeFile } from 'node:fs/promises';
import { getDashboard, getContract, sync } from '../src/service.js';
import { createFakePorts } from '../tests/helpers/fakePorts.js';
import { render } from '../ui/app.js';
import { readFile } from 'node:fs/promises';

const asOf = '2026-12-14';
const ports = createFakePorts({ today: asOf, settings: { jiraProjectKey: 'OPS' } });
const dash = await getDashboard(ports);
const detail = await getContract(ports, { contractId: 'CT-1004' });
const supersededDetail = await getContract(ports, { contractId: 'CT-1005' });
const amendmentDetail = await getContract(ports, { contractId: 'CT-1005-A1' });

const dashboardHtml = render({ phase: 'dashboard', dash, notice: null });
const detailHtml = render({ phase: 'detail', detail, issue: null, error: null, busy: false });
const supersededHtml = render({ phase: 'detail', detail: supersededDetail, issue: null, error: null, busy: false });
const amendmentHtml = render({ phase: 'detail', detail: amendmentDetail, issue: null, error: null, busy: false });
const wizardHtml = render({ phase: 'wizard', wizardStep: 1, pages: [{ id: '123', title: 'Contract register 2027' }], settings: {} });

// Confluence permission fallback scene: the page is not shared with this account.
const deniedPorts = createFakePorts({
  today: asOf,
  settings: { sampleMode: false, lastSyncStatus: 'never' },
  permissionDenied: true,
  recentIncidents: [
    { key: 'OPS-2311', summary: 'Inland transport delay — Daehan Logistics' },
    { key: 'OPS-2388', summary: 'Laptop lease delivery shortfall — SK Networks' }
  ]
});
const deniedSync = await sync(deniedPorts, { pageId: '123', title: 'Contract register 2027' });
const fallbackHtml = render({ phase: 'permission-fallback', fallback: deniedSync.fallback, access: null });

const css = await readFile(new URL('../ui/styles.css', import.meta.url), 'utf8');

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Renewal Desk — static preview</title>
<style>${css}
  .preview-note { max-width: 1080px; margin: 24px auto 0; padding: 0 24px; font: 13px/1.5 sans-serif; color: #6b778c; }
  .preview-sep { height: 1px; background: #dfe1e6; margin: 32px 0; }
</style></head>
<body>
<p class="preview-note">Static preview — rendered by the app's own render functions with the sample register (as of ${asOf}). Buttons are inert here; in Forge they call the resolver.</p>
${dashboardHtml}
<div class="preview-sep"></div>
${detailHtml}
<div class="preview-sep"></div>
${supersededHtml}
<div class="preview-sep"></div>
${amendmentHtml}
<div class="preview-sep"></div>
${fallbackHtml}
<div class="preview-sep"></div>
${wizardHtml}
</body></html>`;

await writeFile(new URL('../static/preview.html', import.meta.url), page);
console.log(`wrote static/preview.html — ${dash.rows.length} scored contracts + ${dash.superseded.count} superseded row, detail for CT-1004, superseded detail CT-1005, amendment detail CT-1005-A1, permission fallback, wizard step 1`);
