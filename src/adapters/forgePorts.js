/**
 * Real Forge ports.
 *
 * Only this file talks to Atlassian. It is intentionally thin: every call is
 * one API request, and every response shape is normalised before it leaves.
 * Tests never import this module; they pass fakes with the same methods.
 */

import { api, route, storage } from '@forge/api';
import { searchParams } from '../domain/search.js';

const SEARCH_LIMIT = 50;

function dayString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

async function asUserJson(request) {
  const res = await request;
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`${res.status} ${res.statusText}: ${body.slice(0, 300)}`);
    err.status = res.status;
    if (res.status === 401 || res.status === 403) err.code = 'permission-denied';
    throw err;
  }
  return res.json();
}

export function createForgePorts(context = {}) {
  const siteUrl = context.siteUrl || '';
  let settingsCache = null;

  return {
    siteUrl: () => siteUrl,
    today: () => dayString(),

    async getSettings() {
      if (settingsCache) return settingsCache;
      settingsCache = (await storage.get('renewalDesk.settings')) || {};
      return settingsCache;
    },

    async saveSettings(patch) {
      const current = await this.getSettings();
      settingsCache = { ...current, ...patch };
      await storage.set('renewalDesk.settings', settingsCache);
      return settingsCache;
    },

    cache: {
      async load(key) {
        return (await storage.get(key)) || null;
      },
      async save(key, value) {
        await storage.set(key, value);
      }
    },

    sample: {
      contracts: () => requireSample('contracts'),
      incidents: () => requireSample('incidents')
    },

    async getPage(pageId) {
      const data = await asUserJson(
        api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`)
      );
      return {
        id: String(data.id),
        title: data.title,
        body: data.body?.storage?.value || '',
        url: `${siteUrl}/wiki${data._links?.webui || `/spaces/${data.spaceId}/pages/${data.id}`}`
      };
    },

    async searchPages(query) {
      // CQL goes through URLSearchParams: route encodes interpolated values, so
      // a hand-built query string would be double-encoded, and a raw one lets a
      // title with a quote in it break the search.
      const data = await asUserJson(
        api.asUser().requestConfluence(route`/wiki/rest/api/search?${searchParams(query, 10)}`)
      );
      return (data.results || []).map((r) => ({
        id: String(r.content?.id || r.id),
        title: r.content?.title || r.title,
        url: `${siteUrl}/wiki${r.url || ''}`
      }));
    },

    /** Incident issues in the last 12 months, grouped by vendor name. */
    async getIncidents(vendors) {
      const result = {};
      for (const vendor of vendors.slice(0, 20)) {
        const name = String(vendor).replace(/"/g, '');
        const jql = `labels = incident AND created >= -365d AND text ~ "${name}" ORDER BY created DESC`;
        try {
          const data = await asUserJson(
            api.asUser().requestJira(route`/rest/api/3/search/jql`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ jql, maxResults: SEARCH_LIMIT, fields: ['summary'] })
            })
          );
          const keys = (data.issues || []).map((i) => i.key);
          result[String(vendor).toLowerCase()] = { count: (data.issues || []).length, keys };
        } catch {
          result[String(vendor).toLowerCase()] = { count: 0, keys: [] };
        }
      }
      return result;
    },

    /**
     * Recent incident issues across vendors, used as alternative evidence when
     * the Confluence register page cannot be read (permission fallback).
     */
    async getRecentIncidents() {
      const jql = 'labels = incident AND created >= -365d ORDER BY created DESC';
      try {
        const data = await asUserJson(
          api.asUser().requestJira(route`/rest/api/3/search/jql`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ jql, maxResults: 10, fields: ['summary'] })
          })
        );
        return (data.issues || []).map((i) => ({
          key: i.key,
          summary: i.fields?.summary || '',
          url: `${siteUrl}/browse/${i.key}`
        }));
      } catch {
        return [];
      }
    },

    async findReviewIssue(label, projectKey) {
      const jql = `project = "${projectKey}" AND labels = "${label}" ORDER BY created DESC`;
      try {
        const data = await asUserJson(
          api.asUser().requestJira(route`/rest/api/3/search/jql`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ jql, maxResults: 1, fields: ['summary', 'status'] })
          })
        );
        const issue = (data.issues || [])[0];
        if (!issue) return null;
        return { key: issue.key, url: `${siteUrl}/browse/${issue.key}`, summary: issue.fields?.summary };
      } catch {
        return null;
      }
    },

    async createIssue(draft, label) {
      const fields = {
        project: { key: draft.projectKey },
        summary: draft.summary,
        issuetype: { name: draft.issueType || 'Task' },
        description: draft.description,
        labels: draft.labels
      };
      if (draft.duedate) fields.duedate = draft.duedate;
      if (draft.assigneeId) fields.assignee = { accountId: draft.assigneeId };
      const data = await asUserJson(
        api.asUser().requestJira(route`/rest/api/3/issue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ fields })
        })
      );
      return { key: data.key, url: `${siteUrl}/browse/${data.key}`, label };
    }
  };
}

/** Sample data is bundled with the function, not fetched at runtime. */
import { sampleContracts, sampleIncidents } from '../../data/sample.js';

function requireSample(kind) {
  return kind === 'contracts' ? sampleContracts : sampleIncidents;
}
