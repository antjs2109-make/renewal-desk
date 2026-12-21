/**
 * Sample mode data: eight scored contracts (covering every rule, every grade and
 * the 'needs checking' path — CT-1006 has two empty cells) plus one superseded
 * row (CT-1005) that is replaced by its amendment CT-1005-A1 with a later
 * effectiveDate. Percent strings and 'Y'/'N' flags are intentionally raw — they
 * go through the same normaliser as a Confluence table row.
 */

export const sampleContracts = [
  {
    "id": "CT-1001",
    "vendor": "Hanwha Office Solutions",
    "item": "Office printer rental (48 units)",
    "currency": "KRW",
    "currentUnitPrice": 1800000,
    "newUnitPrice": 2020000,
    "currentTermMonths": 12,
    "newTermMonths": 12,
    "renewalDate": "2027-01-15",
    "noticeDeadline": "2026-12-19",
    "autoRenew": "Y",
    "penaltyRate": "10%",
    "soleSource": "N",
    "alternativeSuppliers": 3,
    "clause": "Auto-renews for 12 months unless written notice is given 15 days before expiry; early termination: 10% of remaining rental fees."
  },
  {
    "id": "CT-1002",
    "vendor": "Daehan Logistics",
    "item": "Inland transport, Gyeonggi–Busan lane",
    "currency": "KRW",
    "currentUnitPrice": 42000000,
    "newUnitPrice": 51200000,
    "currentTermMonths": 12,
    "newTermMonths": 24,
    "renewalDate": "2027-02-01",
    "noticeDeadline": "2027-01-04",
    "autoRenew": "Y",
    "penaltyRate": "35%",
    "soleSource": "N",
    "alternativeSuppliers": 2,
    "clause": "Auto-renews for a further 24 months unless written notice is given 30 days before expiry. Early termination: 35% of the remaining contract value. Price review capped at 15% per renewal."
  },
  {
    "id": "CT-1003",
    "vendor": "Precision Tools Co.",
    "item": "CNC spindle maintenance",
    "currency": "KRW",
    "currentUnitPrice": 9600000,
    "newUnitPrice": 9888000,
    "currentTermMonths": 12,
    "newTermMonths": 12,
    "renewalDate": "2027-03-10",
    "noticeDeadline": "2027-01-28",
    "autoRenew": "N",
    "penaltyRate": "0%",
    "soleSource": "Y",
    "alternativeSuppliers": 0,
    "clause": "Sole-source maintenance; renewal price indexed to CPI + 2%. No early termination without cause."
  },
  {
    "id": "CT-1004",
    "vendor": "SK Networks",
    "item": "Laptop and monitor leasing (120 seats)",
    "currency": "KRW",
    "currentUnitPrice": 24600000,
    "newUnitPrice": 27000000,
    "currentTermMonths": 12,
    "newTermMonths": 36,
    "renewalDate": "2027-01-05",
    "noticeDeadline": "2026-12-20",
    "autoRenew": "Y",
    "penaltyRate": "8%",
    "soleSource": "N",
    "alternativeSuppliers": 4,
    "clause": "Auto-renews for 36 months unless written notice is given 15 days before expiry. Early termination penalty: 8% of remaining contract value. Device refresh schedule attached as Annex B."
  },
  {
    "id": "CT-1005",
    "vendor": "Kolon Plastics",
    "item": "Engineering resin supply",
    "currency": "KRW",
    "currentUnitPrice": 74000000,
    "newUnitPrice": 72520000,
    "currentTermMonths": 12,
    "newTermMonths": 12,
    "renewalDate": "2027-04-01",
    "noticeDeadline": "2027-03-10",
    "effectiveDate": "2025-12-01",
    "supersedes": "",
    "autoRenew": "N",
    "penaltyRate": "0%",
    "soleSource": "Y",
    "alternativeSuppliers": 1,
    "clause": "12-month supply at a fixed volume; price renegotiated every 12 months; no auto-renewal."
  },
  {
    "id": "CT-1005-A1",
    "vendor": "Kolon Plastics",
    "item": "Engineering resin supply — Amendment No. 1",
    "currency": "KRW",
    "currentUnitPrice": 74000000,
    "newUnitPrice": 72520000,
    "currentTermMonths": 12,
    "newTermMonths": 12,
    "renewalDate": "2027-04-01",
    "noticeDeadline": "2027-03-10",
    "effectiveDate": "2026-11-15",
    "supersedes": "CT-1005",
    "autoRenew": "N",
    "penaltyRate": "3%",
    "soleSource": "Y",
    "alternativeSuppliers": 1,
    "clause": "Amendment No. 1 (effective 2026-11-15): the annual price review in the original agreement is replaced by a fixed 12-month price with a 3% cap, and the notice period is 30 days from expiry. This addendum supersedes the corresponding clause of the original supply agreement; all other terms stay in force."
  },
  {
    "id": "CT-1006",
    "vendor": "Cleanroom Services Ltd.",
    "item": "Cleanroom maintenance, Fab 3",
    "currency": "KRW",
    "currentUnitPrice": 15000000,
    "newUnitPrice": "",
    "currentTermMonths": 12,
    "newTermMonths": 12,
    "renewalDate": "2027-02-20",
    "noticeDeadline": "",
    "autoRenew": "Y",
    "penaltyRate": "50%",
    "soleSource": "Y",
    "alternativeSuppliers": 0,
    "clause": "Auto-renews annually; 50% termination penalty; sole-source provider for Fab 3. Notice deadline is recorded in the side letter (not in this register)."
  },
  {
    "id": "CT-1007",
    "vendor": "Lab Equipment Partners",
    "item": "Metrology calibration service",
    "currency": "KRW",
    "currentUnitPrice": 5400000,
    "newUnitPrice": 6210000,
    "currentTermMonths": 12,
    "newTermMonths": 12,
    "renewalDate": "2027-02-10",
    "noticeDeadline": "2027-01-12",
    "autoRenew": "N",
    "penaltyRate": "0%",
    "soleSource": "N",
    "alternativeSuppliers": 2,
    "clause": "Annual calibration service; 15% rate increase at renewal; no auto-renewal."
  },
  {
    "id": "CT-1008",
    "vendor": "Pacific Packaging",
    "item": "Corrugated cartons, monthly lot",
    "currency": "KRW",
    "currentUnitPrice": 12800000,
    "newUnitPrice": 13568000,
    "currentTermMonths": 12,
    "newTermMonths": 12,
    "renewalDate": "2027-01-20",
    "noticeDeadline": "2026-12-27",
    "autoRenew": "Y",
    "penaltyRate": "25%",
    "soleSource": "Y",
    "alternativeSuppliers": 0,
    "clause": "Auto-renews monthly with a 25% termination fee; sole-source carton supplier for the Hwaseong plant."
  }
];

export const sampleIncidents = {
  "hanwha office solutions": {
    "count": 0,
    "keys": []
  },
  "daehan logistics": {
    "count": 3,
    "keys": [
      "OPS-2311",
      "OPS-2459",
      "OPS-2601"
    ]
  },
  "precision tools co.": {
    "count": 1,
    "keys": [
      "OPS-2510"
    ]
  },
  "sk networks": {
    "count": 2,
    "keys": [
      "OPS-2388",
      "OPS-2577"
    ]
  },
  "kolon plastics": {
    "count": 0,
    "keys": []
  },
  "cleanroom services ltd.": {
    "count": 2,
    "keys": [
      "OPS-2402",
      "OPS-2620"
    ]
  },
  "lab equipment partners": {
    "count": 0,
    "keys": []
  },
  "pacific packaging": {
    "count": 1,
    "keys": [
      "OPS-2471"
    ]
  }
};
