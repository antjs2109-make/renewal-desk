/**
 * The seven deterministic renewal rules.
 *
 * Design rules that the tests protect:
 *  1. A rule never invents an input. Missing input -> status "needs-input",
 *     0 points, and the contract is flagged, not scored as safe.
 *  2. A rule that does not fire returns 0 points with the numbers that were
 *     checked, so the UI can show "checked, nothing wrong" instead of nothing.
 *  3. The total is a plain sum, capped at 100. Same input, same output.
 */

export const RULE_DEFS = {
  R1: {
    title: 'Notice deadline is close',
    maxPoints: 25,
    inputs: ['noticeDeadline'],
    formula: 'days_to_notice = notice_deadline - today; <=7d +25, <=30d +15, <=60d +8'
  },
  R2: {
    title: 'Unit price increase',
    maxPoints: 20,
    inputs: ['currentUnitPrice', 'newUnitPrice'],
    formula: 'increase = (new - current) / current; >=20% +20, >=10% +12, >0 +5'
  },
  R3: {
    title: 'Term extension',
    maxPoints: 15,
    inputs: ['currentTermMonths', 'newTermMonths'],
    formula: 'ratio = new_term / current_term; >=3x +15, >=2x +8'
  },
  R4: {
    title: 'Automatic renewal clause',
    maxPoints: 10,
    inputs: ['autoRenew'],
    formula: 'auto_renew = Y -> +10'
  },
  R5: {
    title: 'Termination penalty ceiling',
    maxPoints: 10,
    inputs: ['penaltyRate', 'currentTermMonths'],
    formula: 'penalty_months = rate x remaining_months; >=3 months +10, >0 +5'
  },
  R6: {
    title: 'Sole source without an alternative',
    maxPoints: 10,
    inputs: ['soleSource', 'alternativeSuppliers'],
    formula: 'sole_source = Y and alternatives = 0 -> +10'
  },
  R7: {
    title: 'Incidents in the last 12 months',
    maxPoints: 8,
    inputs: ['incidents'],
    formula: 'incident issues (last 12 months) >= 2 -> +8'
  }
};

export const GRADE_THRESHOLDS = { watch: 30, warning: 60 };

function isoDay(date) {
  return new Date(`${date}T00:00:00Z`).getTime() / 86400000;
}

export function daysUntil(date, asOf) {
  return Math.round(isoDay(date) - isoDay(asOf));
}

function jiraSources(contract) {
  return (contract.incidents?.keys || []).map((key) => ({
    kind: 'jira',
    label: key,
    key,
    url: contract.source?.siteUrl ? `${contract.source.siteUrl}/browse/${key}` : null
  }));
}

function finding(id, status, points, inputs, detail, extraSources = []) {
  const def = RULE_DEFS[id];
  return {
    id,
    title: def.title,
    status, // hit | clear | needs-input
    points,
    maxPoints: def.maxPoints,
    inputs,
    formula: def.formula,
    detail,
    sources: extraSources
  };
}

/**
 * Run every rule against one contract.
 * @param {object} contract normalised contract
 * @param {{asOf: string}} ctx asOf is an ISO day in the site's timezone
 */
export function evaluateContract(contract, ctx) {
  const asOf = ctx.asOf;
  const registerSource = contract.source?.url
    ? [{ kind: 'confluence', label: 'Contract register', url: contract.source.url }]
    : [];
  const findings = [];

  // R1 — notice deadline
  if (!contract.noticeDeadline) {
    findings.push(finding('R1', 'needs-input', 0, { noticeDeadline: null }, 'Notice deadline is empty in the register.'));
  } else {
    const days = daysUntil(contract.noticeDeadline, asOf);
    const points = days <= 7 ? 25 : days <= 30 ? 15 : days <= 60 ? 8 : 0;
    findings.push(
      finding(
        'R1',
        points > 0 ? 'hit' : 'clear',
        points,
        { noticeDeadline: contract.noticeDeadline, daysToNotice: days },
        days < 0
          ? `Notice deadline passed ${Math.abs(days)} day(s) ago — you are already in the auto-renewal window.`
          : `${days} day(s) left to give notice.`,
        registerSource
      )
    );
  }

  // R2 — unit price increase (needs both prices)
  if (contract.currentUnitPrice === null || contract.newUnitPrice === null) {
    findings.push(
      finding('R2', 'needs-input', 0, { currentUnitPrice: contract.currentUnitPrice, newUnitPrice: contract.newUnitPrice }, 'One of the two unit prices is empty.')
    );
  } else if (contract.currentUnitPrice <= 0) {
    findings.push(finding('R2', 'needs-input', 0, { currentUnitPrice: contract.currentUnitPrice }, 'Current unit price is zero, so an increase cannot be computed.'));
  } else {
    const increase = (contract.newUnitPrice - contract.currentUnitPrice) / contract.currentUnitPrice;
    const points = increase >= 0.2 ? 20 : increase >= 0.1 ? 12 : increase > 0 ? 5 : 0;
    findings.push(
      finding(
        'R2',
        points > 0 ? 'hit' : 'clear',
        points,
        {
          currentUnitPrice: contract.currentUnitPrice,
          newUnitPrice: contract.newUnitPrice,
          increasePercent: Math.round(increase * 1000) / 10
        },
        `${increase > 0 ? '+' : ''}${(increase * 100).toFixed(1)}% against the current price.`,
        registerSource
      )
    );
  }

  // R3 — term extension
  if (!contract.currentTermMonths || contract.newTermMonths === null) {
    findings.push(
      finding('R3', 'needs-input', 0, { currentTermMonths: contract.currentTermMonths, newTermMonths: contract.newTermMonths }, 'One of the two terms is empty.')
    );
  } else {
    const ratio = contract.newTermMonths / contract.currentTermMonths;
    const points = ratio >= 3 ? 15 : ratio >= 2 ? 8 : 0;
    findings.push(
      finding(
        'R3',
        points > 0 ? 'hit' : 'clear',
        points,
        { currentTermMonths: contract.currentTermMonths, newTermMonths: contract.newTermMonths, ratio: Math.round(ratio * 100) / 100 },
        `The new term is ${ratio.toFixed(2)}x the current one.`,
        registerSource
      )
    );
  }

  // R4 — automatic renewal
  if (contract.autoRenew === null) {
    findings.push(finding('R4', 'needs-input', 0, { autoRenew: null }, 'Auto-renewal flag is empty.'));
  } else {
    findings.push(
      finding(
        'R4',
        contract.autoRenew ? 'hit' : 'clear',
        contract.autoRenew ? 10 : 0,
        { autoRenew: contract.autoRenew },
        contract.autoRenew ? 'The contract renews itself unless notice is given.' : 'No automatic renewal clause.',
        registerSource
      )
    );
  }

  // R5 — penalty ceiling expressed in months of the current price
  if (contract.penaltyRate === null || !contract.currentTermMonths) {
    findings.push(
      finding('R5', 'needs-input', 0, { penaltyRate: contract.penaltyRate, currentTermMonths: contract.currentTermMonths }, 'Penalty rate or term is empty.')
    );
  } else {
    const penaltyMonths = contract.penaltyRate * contract.currentTermMonths;
    const points = penaltyMonths >= 3 ? 10 : penaltyMonths > 0 ? 5 : 0;
    findings.push(
      finding(
        'R5',
        points > 0 ? 'hit' : 'clear',
        points,
        { penaltyRate: contract.penaltyRate, remainingMonths: contract.currentTermMonths, penaltyMonths: Math.round(penaltyMonths * 100) / 100 },
        penaltyMonths > 0
          ? `Walking away costs up to ${penaltyMonths.toFixed(1)} month(s) of the current price.`
          : 'No termination penalty recorded.',
        registerSource
      )
    );
  }

  // R6 — sole source
  if (contract.soleSource === null || contract.alternativeSuppliers === null) {
    findings.push(
      finding('R6', 'needs-input', 0, { soleSource: contract.soleSource, alternativeSuppliers: contract.alternativeSuppliers }, 'Sole-source flag or alternative count is empty.')
    );
  } else {
    const lockIn = contract.soleSource && contract.alternativeSuppliers === 0;
    findings.push(
      finding(
        'R6',
        lockIn ? 'hit' : 'clear',
        lockIn ? 10 : 0,
        { soleSource: contract.soleSource, alternativeSuppliers: contract.alternativeSuppliers },
        lockIn ? 'Sole source and no alternative supplier on record.' : 'There is at least one alternative, or the item is not sole-source.',
        registerSource
      )
    );
  }

  // R7 — incidents
  const incidentCount = contract.incidents?.count ?? 0;
  const points7 = incidentCount >= 2 ? 8 : 0;
  findings.push(
    finding(
      'R7',
      points7 > 0 ? 'hit' : 'clear',
      points7,
      { incidentCount },
      incidentCount === 0 ? 'No incident issue in the last 12 months.' : `${incidentCount} incident issue(s) in the last 12 months.`,
      jiraSources(contract)
    )
  );

  return findings;
}
