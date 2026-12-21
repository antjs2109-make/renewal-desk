/** In-memory stand-ins for the Forge ports. No network, no site. */
import { sampleContracts, sampleIncidents } from '../../data/sample.js';

export function createFakePorts({
  today = '2026-12-14',
  settings = {},
  page = null,
  incidents = sampleIncidents,
  recentIncidents = [],
  existingIssue = null,
  failPage = false,
  permissionDenied = false,
  failCreate = false,
  pages = []
} = {}) {
  const store = new Map();
  let current = { ...settings };

  return {
    siteUrl: () => 'https://example.atlassian.net',
    today: () => today,
    async getSettings() {
      return { ...current };
    },
    async saveSettings(patch) {
      current = { ...current, ...patch };
      return { ...current };
    },
    cache: {
      async load(key) {
        return store.get(key) ? JSON.parse(store.get(key)) : null;
      },
      async save(key, value) {
        store.set(key, JSON.stringify(value));
      }
    },
    sample: {
      contracts: () => sampleContracts,
      incidents: () => incidents
    },
    async getPage(pageId) {
      if (permissionDenied) {
        const err = new Error('403 Forbidden: not permitted to view this page');
        err.status = 403;
        err.code = 'permission-denied';
        throw err;
      }
      if (failPage) throw new Error('500 Internal Server Error');
      if (!page) throw new Error('404 Not Found');
      return { id: String(pageId), title: page.title || 'Contract register', body: page.body, url: `https://example.atlassian.net/wiki/pages/${pageId}` };
    },
    async searchPages() {
      return pages;
    },
    async getIncidents() {
      return incidents;
    },
    async getRecentIncidents() {
      return recentIncidents;
    },
    async findReviewIssue() {
      return existingIssue;
    },
    async createIssue(draft, label) {
      if (failCreate) throw new Error('400 Bad Request');
      return { key: 'OPS-9999', url: 'https://example.atlassian.net/browse/OPS-9999', label, draft };
    },
    _store: store,
    _settings: () => current
  };
}

/** A Confluence storage-format register table matching the sample data. */
export const REGISTER_HTML = `<h2>Contract register 2027</h2>
<p>Maintained by procurement. One row per contract.</p>
<table>
  <tbody>
    <tr>
      <th>Contract ID</th><th>Vendor</th><th>Item</th><th>Current Unit Price</th><th>New Unit Price</th>
      <th>Current Term (months)</th><th>New Term (months)</th><th>Renewal Date</th><th>Notice Deadline</th>
      <th>Auto Renew</th><th>Penalty Rate</th><th>Sole Source</th><th>Alternative Suppliers</th><th>Clause</th>
    </tr>
    <tr>
      <td>CT-2001</td><td>Hanwha Office Solutions</td><td>Printer rental</td><td>1,800,000</td><td>2,020,000</td>
      <td>12</td><td>12</td><td>2027-01-15</td><td>2026-12-19</td><td>Y</td><td>10%</td><td>N</td><td>3</td>
      <td>Auto-renews unless written notice is given 15 days before expiry.</td>
    </tr>
    <tr>
      <td>CT-2002</td><td>Daehan Logistics</td><td>Inland transport</td><td>42,000,000</td><td>51,200,000</td>
      <td>12</td><td>24</td><td>2027-02-01</td><td>2027-01-04</td><td>Y</td><td>35%</td><td>N</td><td>2</td>
      <td>Auto-renews for 24 months; early termination 35% of remaining value.</td>
    </tr>
    <tr>
      <td></td><td></td><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>
    </tr>
    <tr>
      <td></td><td></td><td>Orphan row with no vendor</td><td>1,000</td><td>1,100</td><td>12</td><td>12</td>
      <td>2027-05-01</td><td>2027-04-01</td><td>N</td><td>0</td><td>N</td><td>1</td><td></td>
    </tr>
  </tbody>
</table>`;
