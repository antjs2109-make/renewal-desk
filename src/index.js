/**
 * Forge entry point. Handler names match manifest.yml:
 *   resolver      -> Custom UI resolver (global page + issue panel)
 *   mcpList       -> rovo action: list-upcoming-renewals
 *   mcpRisk       -> rovo action: get-renewal-risk
 *   mcpCreate     -> rovo action: create-review-issue
 */

import { createForgePorts } from './adapters/forgePorts.js';
import { createResolvers } from './resolvers/index.js';
import { listUpcomingRenewals, getRenewalRisk, createRenewalReviewIssue } from './mcp/tools.js';

export async function resolver(req) {
  const ports = createForgePorts(req.context);
  return createResolvers(ports)(req);
}

export async function mcpList(req) {
  return listUpcomingRenewals(createForgePorts(req.context), req.payload || {});
}

export async function mcpRisk(req) {
  return getRenewalRisk(createForgePorts(req.context), req.payload || {});
}

export async function mcpCreate(req) {
  return createRenewalReviewIssue(createForgePorts(req.context), req.payload || {});
}
