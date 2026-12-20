/**
 * Application service: the only place that knows the order of operations.
 * Everything outside (Forge API, storage, Jira) arrives through `ports`, so
 * the flows below run in tests against fakes without a site.
 */

import { withIncidents, dedupeContracts, normalizeContract } from './domain/contracts.js';
import { assessContract, sortAssessments, summarize, toRow } from './domain/risk.js';
import { normalizeSettings, thresholdsOf, DEFAULT_SETTINGS } from './domain/settings.js';
import { parseRegisterTable } from './domain/register.js';
import { buildIssueDraft, dedupeLabel, renewalYear } from './domain/issue.js';

const CACHE_KEY = 'renewalDesk.cache.v1';

export class UserFacingError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

async function readCache(ports) {
  return (await ports.cache.load(CACHE_KEY)) || null;
}

async function writeCache(ports, value) {
  await ports.cache.save(CACHE_KEY, value);
}

/** Sample mode: the eight contracts shipped with the app. */
async function sampleContracts(ports) {
  const raw = ports.sample.contracts();
  const incidents = ports.sample.incidents();
  const contracts = raw.map((row, i) => {
    const normalised = normalizeContract(row, { index: i });
    return withIncidents(
      { ...normalised, source: { kind: 'sample', pageId: null, url: null, label: 'Sample data' } },
      incidents
    );
  });
  return { contracts, unreadable: [], message: `Sample data: ${contracts.length} contracts.`, status: 'ok', source: 'sample' };
}

/**
 * Load the register and (optionally) the incident history, cache both.
 * @returns {Promise<{contracts: object[], unreadable: object[], message: string, status: string, source: string}>}
 */
export async function sync(ports, { pageId, pageUrl, title } = {}) {
  const settings = normalizeSettings(await ports.getSettings());
  const targetId = pageId || settings.registerPageId;

  if (!targetId) {
    if (settings.sampleMode) {
      const result = await sampleContracts(ports);
      await writeCache(ports, { ...result, syncedAt: ports.today() });
      await ports.saveSettings({ lastSyncAt: ports.today(), lastSyncStatus: 'ok', lastSyncMessage: result.message });
      return result;
    }
    throw new UserFacingError('Choose a contract register page first, or start with sample data.', 'no-register');
  }

  let page;
  try {
    page = await ports.getPage(targetId);
  } catch (err) {
    await ports.saveSettings({ lastSyncStatus: 'error', lastSyncMessage: `Could not open the register page: ${err.message}` });
    throw new UserFacingError('Could not open the register page. Check that the app has access to it.', 'page-unreadable');
  }

  const parsed = parseRegisterTable(page.body, { pageId: String(targetId), pageUrl: page.url });
  if (parsed.error) {
    await ports.saveSettings({ lastSyncStatus: 'error', lastSyncMessage: parsed.message });
    throw new UserFacingError(parsed.message, parsed.error);
  }

  const vendors = parsed.contracts.map((c) => c.vendor).filter(Boolean);
  let incidents = {};
  try {
    incidents = await ports.getIncidents(vendors);
  } catch {
    incidents = {}; // history is an enhancement; the register still counts
  }

  const contracts = dedupeContracts(parsed.contracts.map((c) => withIncidents(c, incidents)));
  const result = {
    contracts,
    unreadable: parsed.unreadable,
    message: `${parsed.message}${parsed.missingColumns.length ? ` Missing columns: ${parsed.missingColumns.join(', ')}.` : ''}`,
    status: parsed.unreadable.length || parsed.missingColumns.length ? 'partial' : 'ok',
    source: 'register'
  };

  await writeCache(ports, { ...result, syncedAt: ports.today() });
  await ports.saveSettings({
    registerPageId: String(targetId),
    registerPageUrl: page.url,
    registerTitle: title || page.title || settings.registerTitle,
    lastSyncAt: ports.today(),
    lastSyncStatus: result.status,
    lastSyncMessage: result.message,
    sampleMode: false
  });
  return result;
}

async function currentDataset(ports) {
  const cached = await readCache(ports);
  if (cached && cached.contracts) return cached;
  const settings = normalizeSettings(await ports.getSettings());
  if (settings.sampleMode) return sampleContracts(ports);
  return { contracts: [], unreadable: [], message: 'No register loaded yet.', status: 'never' };
}

function assessAll(contracts, settings, asOf) {
  return sortAssessments(contracts.map((c) => assessContract(c, { asOf, thresholds: thresholdsOf(settings) })));
}

/** Everything the dashboard needs in one call. */
export async function getDashboard(ports) {
  const settings = normalizeSettings(await ports.getSettings());
  const data = await currentDataset(ports);
  const asOf = ports.today();
  const assessments = assessAll(data.contracts, settings, asOf);
  return {
    ok: true,
    asOf,
    settings,
    sync: {
      status: data.status || settings.lastSyncStatus,
      message: data.message || settings.lastSyncMessage,
      at: data.syncedAt || settings.lastSyncAt,
      source: data.source || 'register'
    },
    unreadable: data.unreadable || [],
    summary: summarize(assessments, { asOf }),
    rows: assessments.map(toRow),
    siteUrl: ports.siteUrl(),
    canCreateIssue: Boolean(settings.jiraProjectKey) || true
  };
}

/** Detail for one contract, including every rule with its evidence. */
export async function getContract(ports, { contractId }) {
  const settings = normalizeSettings(await ports.getSettings());
  const data = await currentDataset(ports);
  const contract = data.contracts.find((c) => c.id === contractId);
  if (!contract) throw new UserFacingError(`No contract with id ${contractId} in the current register.`, 'not-found');
  const asOf = ports.today();
  const assessment = assessContract(contract, { asOf, thresholds: thresholdsOf(settings) });
  return {
    ok: true,
    asOf,
    contract,
    assessment,
    siteUrl: ports.siteUrl(),
    defaultProjectKey: settings.jiraProjectKey,
    existingIssue: settings.jiraProjectKey
      ? await ports.findReviewIssue(dedupeLabel(contract.id, renewalYear(assessment)), settings.jiraProjectKey)
      : null
  };
}

/**
 * Create (or point at) the review issue. Idempotent on the dedupe label:
 * a second click never opens a duplicate.
 */
export async function createReviewIssue(ports, { contractId, projectKey, assigneeId = null }) {
  const settings = normalizeSettings(await ports.getSettings());
  const ticketProject = projectKey || settings.jiraProjectKey;
  if (!ticketProject) throw new UserFacingError('Pick a Jira project for review issues first.', 'no-project');

  const data = await currentDataset(ports);
  const contract = data.contracts.find((c) => c.id === contractId);
  if (!contract) throw new UserFacingError(`No contract with id ${contractId} in the current register.`, 'not-found');

  const asOf = ports.today();
  const assessment = assessContract(contract, { asOf, thresholds: thresholdsOf(settings) });
  const label = dedupeLabel(contract.id, renewalYear(assessment));

  const existing = await ports.findReviewIssue(label, ticketProject);
  if (existing) return { ok: true, created: false, existing, issue: existing, label };

  const draft = buildIssueDraft(assessment, {
    asOf,
    projectKey: ticketProject,
    registerUrl: contract.source?.url,
    assigneeId
  });
  const issue = await ports.createIssue(draft, label);
  await ports.saveSettings({ jiraProjectKey: ticketProject });
  return { ok: true, created: true, issue, label };
}

/** Register page candidates for the setup wizard. */
export async function findRegisters(ports, { query } = {}) {
  const pages = await ports.searchPages(query || 'contract register');
  return { ok: true, pages };
}

export { DEFAULT_SETTINGS };
