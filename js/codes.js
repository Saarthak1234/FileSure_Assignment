// CODES: lookup tables only, no logic.
// Used by: checker.js, which looks up the state and company type parts of a CIN here.
// To support a new code, add one line here. The evidence for each code is in docs/RULES.md.

// Two small helpers that build the entries in STATES.
// state(): the code stands for a whole state.
// office(): the code stands for one registrar office, so we keep its city as well.
const state = (name) => ({ state: name });
const office = (name, city) => ({ state: name, office: city });

// Every accepted state code (characters 7 and 8 of a CIN).
// Used by: readPart() to check the code, and checkCin() to fill in the state and office.
export const STATES = {
  // Whole states and union territories, from A to Z by code.
  AN: state('Andaman and Nicobar Islands'),
  AP: state('Andhra Pradesh'),
  AR: state('Arunachal Pradesh'),
  AS: state('Assam'),
  BR: state('Bihar'),
  CH: state('Chandigarh'),
  CT: state('Chhattisgarh'),
  DD: state('Daman and Diu'),
  DL: state('Delhi'),
  DN: state('Dadra and Nagar Haveli'),
  GA: state('Goa'),
  GJ: state('Gujarat'),
  HP: state('Himachal Pradesh'),
  HR: state('Haryana'),
  JH: state('Jharkhand'),
  JK: state('Jammu and Kashmir'),
  KA: state('Karnataka'),
  KL: state('Kerala'),
  LD: state('Lakshadweep'),
  LH: state('Ladakh'),
  MH: state('Maharashtra'),
  ML: state('Meghalaya'),
  MN: state('Manipur'),
  MP: state('Madhya Pradesh'),
  MZ: state('Mizoram'),
  NL: state('Nagaland'),
  OD: state('Odisha'),
  OR: state('Odisha'),
  PB: state('Punjab'),
  PY: state('Puducherry'),
  RJ: state('Rajasthan'),
  SK: state('Sikkim'),
  TG: state('Telangana'),
  TN: state('Tamil Nadu'),
  TR: state('Tripura'),
  TS: state('Telangana'),
  UP: state('Uttar Pradesh'),
  UR: state('Uttarakhand'),
  UT: state('Uttarakhand'),
  WB: state('West Bengal'),
  // These name a registrar office rather than a state.
  PN: office('Maharashtra', 'Pune'),
  TZ: office('Tamil Nadu', 'Coimbatore'),
  // Offices opened on 16 February 2026.
  DC: office('Delhi', 'Delhi II'),
  MR: office('Maharashtra', 'Mumbai II'),
  ME: office('Maharashtra', 'Nagpur'),
  UW: office('Uttar Pradesh', 'Uttar Pradesh II'),
  WR: office('West Bengal', 'Kolkata II'),
};

// Codes people may expect from GST or ISO lists, but not found in any real CIN.
// Used by: readPart(), to explain the mistake and suggest the right code.
export const WRONG_STATES = {
  // Chhattisgarh: CG is used elsewhere, but CINs use CT.
  CG: 'CT',
  // Ladakh: LA is used elsewhere, but CINs use LH.
  LA: 'LH',
};

// Every accepted company type (characters 13 to 15 of a CIN).
// closed: a private-type company, which cannot be listed on a stock exchange.
// note: extra text shown as a warning, because sources disagree on the meaning.
// Used by: readPart() to check the code, and checkCin() for the type name and warnings.
export const TYPES = {
  // The most common types.
  PTC: { name: 'Private limited', closed: true },
  PLC: { name: 'Public limited' },
  OPC: { name: 'One-person company', closed: true },
  // Not-for-profit and government companies.
  NPL: { name: 'Not-for-profit (Section 8)' },
  GOI: { name: 'Central government company' },
  SGC: { name: 'State government company' },
  // Companies with foreign owners. FLC has a note because its meaning is not confirmed.
  FTC: { name: 'Private, foreign-owned subsidiary', closed: true },
  FLC: {
    name: 'Public (FLC)',
    note: 'Guides disagree on FLC: some say a public subsidiary of a foreign company, others a financial lease company.',
  },
  // Companies limited by guarantee, then companies with unlimited liability.
  GAP: { name: 'Public, limited by guarantee' },
  GAT: { name: 'Private, limited by guarantee', closed: true },
  ULL: { name: 'Public, unlimited liability' },
  ULT: { name: 'Private, unlimited liability', closed: true },
};
