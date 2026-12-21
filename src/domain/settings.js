/** App settings: defaults, validation and the register target. */

export const DEFAULT_SETTINGS = {
  registerPageId: null,
  registerPageUrl: null,
  registerTitle: null,
  jiraProjectKey: null,
  watchThreshold: 30,
  warningThreshold: 60,
  noticeLookaheadDays: 90,
  sampleMode: true,
  lastSyncAt: null,
  lastSyncStatus: 'never', // never | ok | partial | error | permission-denied
  lastSyncMessage: null
};

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Unknown keys are dropped; bad numbers fall back to the default, not to 0. */
export function normalizeSettings(input = {}) {
  const merged = { ...DEFAULT_SETTINGS, ...(input || {}) };
  const watch = clampInt(merged.watchThreshold, 1, 99, DEFAULT_SETTINGS.watchThreshold);
  const warning = clampInt(merged.warningThreshold, watch + 1, 100, Math.max(watch + 1, DEFAULT_SETTINGS.warningThreshold));
  return {
    registerPageId: merged.registerPageId ? String(merged.registerPageId) : null,
    registerPageUrl: merged.registerPageUrl ? String(merged.registerPageUrl) : null,
    registerTitle: merged.registerTitle ? String(merged.registerTitle) : null,
    jiraProjectKey: merged.jiraProjectKey ? String(merged.jiraProjectKey).toUpperCase() : null,
    watchThreshold: watch,
    warningThreshold: warning,
    noticeLookaheadDays: clampInt(merged.noticeLookaheadDays, 7, 365, DEFAULT_SETTINGS.noticeLookaheadDays),
    sampleMode: Boolean(merged.sampleMode),
    lastSyncAt: merged.lastSyncAt || null,
    lastSyncStatus: ['never', 'ok', 'partial', 'error', 'permission-denied'].includes(merged.lastSyncStatus)
      ? merged.lastSyncStatus
      : 'never',
    lastSyncMessage: merged.lastSyncMessage || null
  };
}

export function thresholdsOf(settings) {
  return { watch: settings.watchThreshold, warning: settings.warningThreshold };
}
