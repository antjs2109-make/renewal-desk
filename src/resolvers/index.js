/**
 * Resolver for the Custom UI. One entry point, a small action switch.
 * Errors are returned as data ({ok:false, error}) so the UI can show a real
 * message instead of an empty iframe.
 */

import { getDashboard, getContract, sync, createReviewIssue, findRegisters, requestAccess, UserFacingError } from '../service.js';
import { normalizeSettings } from '../domain/settings.js';

export function createResolvers(ports) {
  const actions = {
    getDashboard: () => getDashboard(ports),
    getContract: (payload) => getContract(ports, { contractId: payload.contractId }),
    sync: (payload) => sync(ports, { pageId: payload.pageId, title: payload.title }),
    findRegisters: (payload) => findRegisters(ports, { query: payload.query }),
    requestAccess: () => requestAccess(ports),
    createReviewIssue: (payload) =>
      createReviewIssue(ports, { contractId: payload.contractId, projectKey: payload.projectKey, assigneeId: payload.assigneeId }),
    getSettings: async () => ({ ok: true, settings: normalizeSettings(await ports.getSettings()) }),
    saveSettings: async (payload) => ({ ok: true, settings: normalizeSettings(await ports.saveSettings(payload.settings || {})) })
  };

  return async function resolver(req = {}) {
    const { payload = {} } = req;
    const action = payload.action || 'getDashboard';
    const handler = actions[action];
    if (!handler) return { ok: false, error: { code: 'unknown-action', message: `Unknown action: ${action}` } };
    try {
      return await handler(payload);
    } catch (err) {
      const code = err instanceof UserFacingError ? err.code : 'internal';
      const message =
        err instanceof UserFacingError
          ? err.message
          : 'Something went wrong while talking to Jira or Confluence. Try the sync again.';
      console.error(`[renewal-desk] ${action} failed:`, err);
      return { ok: false, error: { code, message } };
    }
  };
}
