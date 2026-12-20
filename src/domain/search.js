/**
 * CQL helpers for the Confluence register lookup.
 *
 * The search endpoint takes CQL in a query string. A register title is often
 * something like `Contract register — FY26 "renewals"`, so the query needs two
 * layers of protection: quotes escaped as CQL, and the whole value encoded as a
 * URL parameter. Forge's `route` tag encodes interpolated *values*, but it does
 * not accept a query string built by hand — passing a `URLSearchParams` is the
 * form the API documents, so that is what this module hands over.
 */

/** Escape a value for use inside a CQL double-quoted term. */
export function cqlTerm(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"');
}

/** The CQL that finds a page whose title contains the query. */
export function cqlForTitle(query) {
  return `type = page AND title ~ "${cqlTerm(query)}"`;
}

/** Query parameters for the Confluence search endpoint (v1). */
export function searchParams(query, limit = 10) {
  const params = new URLSearchParams();
  params.set('cql', cqlForTitle(query));
  params.set('limit', String(Number(limit) || 10));
  return params;
}
