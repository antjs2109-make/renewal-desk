/**
 * Sample mode data: eight contracts that between them cover every rule,
 * every grade, and the 'needs checking' path (CT-1006 has two empty cells).
 * Percent strings and 'Y'/'N' flags are intentionally raw — they go through
 * the same normaliser as a Confluence table row.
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
    "alternativeSuppliers": 3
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
    "alternativeSuppliers": 2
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
    "alternativeSuppliers": 0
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
    "alternativeSuppliers": 4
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
    "autoRenew": "N",
    "penaltyRate": "0%",
    "soleSource": "Y",
    "alternativeSuppliers": 1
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
    "alternativeSuppliers": 0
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
    "alternativeSuppliers": 2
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
    "alternativeSuppliers": 0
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
