/**
 * Manifest checks. These are the mistakes that cost a submission: a tool that
 * points at a missing action, an action that points at a missing handler, a
 * resource key that does not exist, or rovo metadata over the documented
 * limits (which blocks deployment from 2027-01-05).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

// src/index.js imports @forge/api, which only resolves inside the Forge runtime,
// so the handler names are checked statically instead of by import.
const entrySource = await readFile(new URL('../src/index.js', import.meta.url), 'utf8');
const exportedHandlers = new Set([...entrySource.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)].map((m) => m[1]));

const manifest = parse(await readFile(new URL('../manifest.yml', import.meta.url), 'utf8'));

test('manifest parses and declares the three contest surfaces', () => {
  assert.ok(manifest.modules);
  assert.ok(manifest.modules['jira:globalPage']?.length === 1);
  assert.ok(manifest.modules['jira:issuePanel']?.length === 1);
  assert.equal(manifest.modules['rovo:mcp']?.length, 1);
});

test('rovo:mcp name and tool keys stay inside the documented limits', () => {
  const mcp = manifest.modules['rovo:mcp'][0];
  assert.ok(mcp.name.length <= 30, 'MCP server name must be 30 characters or fewer');
  assert.ok(mcp.tools.length <= 50);
  for (const tool of mcp.tools) assert.ok(tool.length < 64);
  const actionKeys = manifest.modules.action.map((a) => a.key);
  for (const tool of mcp.tools) assert.ok(actionKeys.includes(tool), `tool ${tool} has no action`);
});

test('every action resolves to a function handler that the code exports', () => {
  const functionKeys = manifest.modules.function.map((f) => f.key);
  for (const action of manifest.modules.action) {
    assert.ok(functionKeys.includes(action.function), `action ${action.key} -> missing function ${action.function}`);
  }
  for (const fn of manifest.modules.function) {
    const [moduleName, exportName] = fn.handler.split('.');
    assert.equal(moduleName, 'index', 'handlers live in src/index.js');
    assert.ok(exportedHandlers.has(exportName), `index.${exportName} is not exported`);
  }
});

test('actions declare the inputs their handlers read', () => {
  const byKey = Object.fromEntries(manifest.modules.action.map((a) => [a.key, a]));
  assert.deepEqual(Object.keys(byKey['get-renewal-risk'].inputs), ['contractId']);
  assert.equal(byKey['get-renewal-risk'].inputs.contractId.required, true);
  assert.deepEqual(Object.keys(byKey['create-review-issue'].inputs).sort(), ['assigneeId', 'contractId', 'projectKey']);
  assert.equal(byKey['create-review-issue'].actionVerb, 'CREATE');
  assert.equal(byKey['list-upcoming-renewals'].actionVerb, 'GET');
});

test('UI modules point at a resource that exists, and the resolver is a function', () => {
  const resourceKeys = manifest.resources.map((r) => r.key);
  for (const moduleName of ['jira:globalPage', 'jira:issuePanel']) {
    for (const mod of manifest.modules[moduleName]) {
      assert.ok(resourceKeys.includes(mod.resource));
      assert.equal(typeof mod.resolver.function, 'string');
      assert.ok(manifest.modules.function.some((f) => f.key === mod.resolver.function));
    }
  }
  const main = manifest.resources.find((r) => r.key === 'main');
  assert.equal(main.path, 'static');
});

test('scopes are the minimum set: read both products, write only Jira issues', () => {
  const scopes = manifest.permissions.scopes;
  // Exactly the APIs the adapter calls: register page body (v2 page API ->
  // read:page:confluence, the granular scope forge lint requires for
  // GET /wiki/api/v2/pages/{id}), register page search (/wiki/rest/api/search),
  // incident JQL, issue create, and app storage. search:confluence is what the
  // search endpoint requires; read:confluence-content.summary was never called.
  assert.deepEqual([...scopes].sort(), [
    'read:confluence-content.all',
    'read:jira-work',
    'read:page:confluence',
    'search:confluence',
    'storage:app',
    'write:jira-work'
  ]);
  assert.ok(!scopes.some((s) => s.startsWith('admin:')), 'no admin scopes');
  assert.equal(scopes.filter((s) => s.startsWith('write:')).length, 1, 'only one write scope');
});

test('every declared function, action and module entry is actually used', () => {
  const usedFunctions = new Set();
  for (const action of manifest.modules.action) usedFunctions.add(action.function);
  for (const moduleName of ['jira:globalPage', 'jira:issuePanel']) {
    for (const mod of manifest.modules[moduleName]) usedFunctions.add(mod.resolver.function);
  }
  for (const fn of manifest.modules.function) {
    assert.ok(usedFunctions.has(fn.key), `function ${fn.key} is declared but never referenced`);
  }
  const actionKeys = manifest.modules.action.map((a) => a.key).sort();
  const toolKeys = [...manifest.modules['rovo:mcp'][0].tools].sort();
  assert.deepEqual(actionKeys, toolKeys, 'every rovo action is exposed as a tool, and nothing else is');
});

test('adapter calls and declared scopes line up one to one', () => {
  const adapter = readFileSync(new URL('../src/adapters/forgePorts.js', import.meta.url), 'utf8');
  const scopes = manifest.permissions.scopes;
  // Confluence v2 page body read -> read:confluence-content.all + granular read:page:confluence
  assert.match(adapter, /\/wiki\/api\/v2\/pages\//);
  assert.ok(scopes.includes('read:confluence-content.all'));
  assert.ok(scopes.includes('read:page:confluence'));
  // Confluence page search -> search:confluence (not content.summary)
  assert.match(adapter, /\/wiki\/rest\/api\/search/);
  assert.ok(scopes.includes('search:confluence'));
  assert.ok(!scopes.includes('read:confluence-content.summary'));
  // Jira JQL search -> read:jira-work, issue create -> write:jira-work
  assert.match(adapter, /\/rest\/api\/3\/search\/jql/);
  assert.match(adapter, /\/rest\/api\/3\/issue`/);
  assert.ok(scopes.includes('read:jira-work'));
  assert.ok(scopes.includes('write:jira-work'));
  // No external fetch endpoint is declared or called.
  assert.doesNotMatch(adapter, /\bfetch\s*\(/);
  assert.ok(!scopes.some((s) => s.includes('external')));
});

test('app.rovo metadata is present and inside its limits', () => {
  const rovo = manifest.app.rovo;
  assert.ok(rovo, 'app.rovo is required for rovo:mcp apps from 2027-01-05');
  assert.ok(rovo.tag.length <= 8, 'tag must be 8 characters or fewer');
  assert.match(rovo.tag, /^[a-z0-9_-]+$/);
  assert.ok(rovo.description.length <= 100, `description is ${rovo.description.length} characters`);
  const keywordLength = rovo.keywords.join('').length;
  assert.ok(keywordLength <= 50, `keywords are ${keywordLength} characters`);
});

test('runtime matches the Forge node runtime and stays small', () => {
  assert.equal(manifest.app.runtime.name, 'nodejs24.x');
  assert.ok(manifest.app.runtime.memoryMB <= 512);
  assert.match(manifest.app.id, /^ari:cloud:ecosystem::app\//);
});

test('Runs on Atlassian: no external egress and no hardcoded secrets in shipped code', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(readme, /Runs on Atlassian/);
  // only scopes — no external permissions block
  assert.deepEqual(Object.keys(manifest.permissions), ['scopes']);
  assert.ok(!manifest.permissions.scopes.some((s) => s.includes('external')));
  const files = [
    '../manifest.yml',
    '../src/index.js',
    '../src/service.js',
    '../src/adapters/forgePorts.js',
    '../src/resolvers/index.js',
    '../src/mcp/tools.js',
    '../ui/app.js',
    '../ui/main.js',
    '../data/sample.js'
  ];
  const patterns = [
    /(?:AKIA|ASIA)[0-9A-Z]{16}/,
    /gh[pousr]_[A-Za-z0-9]{20,}/,
    /github_pat_[A-Za-z0-9_]{20,}/,
    /sk-[A-Za-z0-9]{20,}/,
    /xox[baprs]-[A-Za-z0-9-]{10,}/,
    /AIza[0-9A-Za-z_-]{35}/,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\./,
    /(?:api[_-]?key|secret|token|password|passwd)\s*[:=]\s*['"][A-Za-z0-9_\-]{12,}['"]/i,
    /Bearer\s+[A-Za-z0-9._-]{10,}/
  ];
  for (const rel of files) {
    const text = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /process\.env/, `${rel} reads process.env`);
    assert.doesNotMatch(text, /\bfetch\s*\(/, `${rel} calls fetch`);
    for (const pattern of patterns) assert.doesNotMatch(text, pattern, `${rel} matches ${pattern}`);
  }
});

test('the Forge adapter imports only exports that @forge/api v5 actually provides', () => {
  const adapter = readFileSync(new URL('../src/adapters/forgePorts.js', import.meta.url), 'utf8');
  const api = JSON.parse(readFileSync(new URL('../node_modules/@forge/api/package.json', import.meta.url), 'utf8'));
  // @forge/api is v5: `asUser` is a named export; there is no `api` object.
  // A wrong import fails only at deploy bundling time, never in this test suite,
  // so pin it here.
  assert.match(api.version, /^\^?5\./, `expected @forge/api 5.x, got ${api.version}`);
  assert.doesNotMatch(adapter, /\bapi\.asUser\b/, 'use the named asUser() export, not api.asUser()');
  const importLine = adapter.match(/import\s*\{([^}]+)\}\s*from\s*'@forge\/api'/);
  assert.ok(importLine, 'adapter imports from @forge/api');
  const names = importLine[1].split(',').map((s) => s.trim());
  assert.ok(names.includes('asUser'));
  assert.ok(names.includes('route'));
  assert.ok(names.includes('storage'));
});
