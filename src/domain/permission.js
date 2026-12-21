/**
 * Confluence permission fallback.
 *
 * A judge installing the app on their own site may point the wizard at a page
 * the app (or the installed user) cannot read. That is not a crash: the sync
 * classification lives here so the service, the UI and the MCP tools all show
 * the same guidance and the same alternative evidence.
 */

/** True for 401/403-style errors, whatever layer raised them. */
export function isPermissionError(err) {
  if (!err) return false;
  if (err.code === 'permission-denied' || err.status === 401 || err.status === 403) return true;
  const message = String(err.message || '');
  return /\b(401|403)\b|forbidden|unauthori[sz]ed|access denied|not permitted|permission/i.test(message);
}

/**
 * Guidance shown when the register page cannot be read.
 * @param {{pageUrl?: string|null, pageId?: string|null, title?: string|null}} target
 */
export function accessGuidance({ pageUrl = null, pageId = null, title = null } = {}) {
  const name = title ? `"${title}"` : pageId ? `page ${pageId}` : 'the contract register page';
  const requestUrl = pageUrl || null;
  const requestMessage = requestUrl
    ? `Hi — could you give me (and the Renewal Desk app) view access to this Confluence contract register page? ${requestUrl}`
    : `Hi — could you give me (and the Renewal Desk app) view access to the Confluence contract register page ${name}?`;
  return {
    code: 'permission-denied',
    title: "Confluence didn't share the contract register with you",
    message:
      `Renewal Desk could not read the register page ${name} (HTTP 403). ` +
      'The page (or its space) is not shared with this account, so the app will not guess contract values. ' +
      'Ask the page owner for view access, then press Sync again.',
    requestUrl,
    requestMessage,
    steps: [
      `Open the Confluence page ${name} and use "Request access", or send the page owner the message below.`,
      'If the page is restricted by a space admin, ask them to grant view access to you (and the app).',
      'Meanwhile, use the cached register or the Jira incident history shown below — they need no Confluence access.'
    ]
  };
}
