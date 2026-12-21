/**
 * Application service: the only place that knows the order of operations.
 * Everything outside (Forge API, storage, Jira) arrives through `ports`, so
 * the flows below run in tests against fakes without a site.
 */

import { withIncidents, dedupeContracts, normalizeContract, applySupersession } from './domain/contracts.js';
import { assessContract, sortAssessments, summarize, roiSummary, toRow } from './domain/risk.js';
import { normalizeSettings, thresholdsOf, DEFAULT_SETTINGS } from './domain/settings.js';
import { parseRegisterTable } from './domain/register.js';
import { buildIssueDraft, dedupeLabel, renewalYear } from './domain/issue.js';
import { isPermissionError, accessGuidance } from './domain/permission.js';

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

function pageUrlFor(ports, settings, pageId) {
  if (settings.registerPageUrl) return settings.registerPageUrl;
  const site = typeof ports.siteUrl === 'function' ? ports.siteUrl() : '';
  return site && pageId ? `${site}/wiki/pages/${pageId}` : null;
}

/**
 * Graceful fallback when Confluence refuses the register page (403/401):
 * guidance to request access plus evidence that needs no Confluence access —
 * the cached register (if any) and recent Jira incident issues.
 */
async function buildPermissionFallback(ports, { pageId, pageTitle } = {}) {
  const settings = normalizeSettings(await ports.getSettings());
  const cached = await readCache(ports);
  const id = pageId || settings.registerPageId;
  const guidance = accessGuidance({ pageUrl: pageUrlFor(ports, settings, id), pageId: id, title: pageTitle || settings.registerTitle });
  let recentIncidents = [];
  if (typeof ports.getRecentIncidents === 'function') {
    try {
      recentIncidents = (await ports.getRecentIncidents()) || [];
    } catch {
      recentIncidents = [];
    }
  }
  const cachedInfo =
    cached && Array.isArray(cached.contracts) && cached.contracts.length
      ? { count: cached.contracts.length, syncedAt: cached.syncedAt || settings.lastSyncAt || null, source: cached.source || 'register' }
      : null;
  return {
    code: 'permission-denied',
    message: guidance.message,
    guidance,
    alternative: { cached: cachedInfo, recentIncidents: recentIncidents.slice(0, 10) }
  };
}

/** Sample mode: the sample contracts shipped with the app, including one superseded row. */
async function sampleContracts(ports) {
  const raw = ports.sample.contracts();
  const incidents = ports.sample.incidents();
  const contracts = applySupersession(
    raw.map((row, i) => {
      const normalised = normalizeContract(row, { index: i });
      return withIncidents(
        { ...normalised, source: { kind: 'sample', pageId: null, url: null, label: 'Sample data' } },
        incidents
      );
    })
  );
  return { contracts, unreadable: [], message: `Sample data: ${contracts.length} register rows (${contracts.filter((c) => c.superseded).length} superseded).`, status: 'ok', source: 'sample' };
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
    if (isPermissionError(err)) {
      // Graceful fallback: keep the app usable and never guess contract values.
      const fallback = await buildPermissionFallback(ports, { pageId: String(targetId), pageTitle: title });
      await ports.saveSettings({
        registerPageId: String(targetId),
        registerTitle: title || settings.registerTitle,
        lastSyncAt: ports.today(),
        lastSyncStatus: 'permission-denied',
        lastSyncMessage: fallback.message,
        sampleMode: false
      });
      return {
        ok: true,
        status: 'permission-denied',
        source: 'permission-fallback',
        contracts: [],
        unreadable: [],
        message: fallback.message,
        fallback
      };
    }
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

  const contracts = applySupersession(dedupeContracts(parsed.contracts.map((c) => withIncidents(c, incidents))));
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
  if (cached && cached.contracts) return { ...cached, contracts: applySupersession(cached.contracts) };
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
  const current = assessments.filter((a) => !a.superseded);
  const superseded = assessments.filter((a) => a.superseded);
  let fallback = null;
  if (settings.lastSyncStatus === 'permission-denied' && !settings.sampleMode) {
    fallback = await buildPermissionFallback(ports, { pageId: settings.registerPageId, pageTitle: settings.registerTitle });
    fallback.cachedShown = Boolean(data.contracts && data.contracts.length);
  }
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
    summary: summarize(current, { asOf }),
    roi: roiSummary(current, { asOf }),
    rows: current.map(toRow),
    superseded: { count: superseded.length, rows: superseded.map(toRow) },
    fallback,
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
  if (contract.superseded) {
    throw new UserFacingError(
      `${contract.id} is superseded by ${contract.supersededBy} (effective ${contract.supersededByEffectiveDate}). Create the review issue for the latest effective document instead.`,
      'superseded'
    );
  }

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

/** Guidance + copy-ready request message for a register page the app cannot read. */
export async function requestAccess(ports) {
  const settings = normalizeSettings(await ports.getSettings());
  const guidance = accessGuidance({
    pageUrl: pageUrlFor(ports, settings, settings.registerPageId),
    pageId: settings.registerPageId,
    title: settings.registerTitle
  });
  return { ok: true, guidance, requestUrl: guidance.requestUrl, requestMessage: guidance.requestMessage };
}

export { DEFAULT_SETTINGS };
