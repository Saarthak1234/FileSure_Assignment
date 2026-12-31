// Lookup tables only. Evidence for each code is in docs/RULES.md.

const state = (name) => ({ state: name });
const office = (name, city) => ({ state: name, office: city });

export const STATES = {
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

// Codes used for these places elsewhere (GST, ISO) but not found in any real CIN.
export const WRONG_STATES = {
  CG: 'CT',
  LA: 'LH',
};

// closed: a private-type company, which cannot be listed on a stock exchange.
export const TYPES = {
  PTC: { name: 'Private limited', closed: true },
  PLC: { name: 'Public limited' },
  OPC: { name: 'One-person company', closed: true },
  NPL: { name: 'Not-for-profit (Section 8)' },
  GOI: { name: 'Central government company' },
  SGC: { name: 'State government company' },
  FTC: { name: 'Private, foreign-owned subsidiary', closed: true },
  FLC: {
    name: 'Public (FLC)',
    note: 'Guides disagree on FLC: some say a public subsidiary of a foreign company, others a financial lease company.',
  },
  GAP: { name: 'Public, limited by guarantee' },
  GAT: { name: 'Private, limited by guarantee', closed: true },
  ULL: { name: 'Public, unlimited liability' },
  ULT: { name: 'Private, unlimited liability', closed: true },
};
