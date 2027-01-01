# CIN and LLPIN rules

Researched 30 December 2026. We found no official MCA document that specifies the
full format. Rules marked **seen** are backed by a real company number; rules marked
**guides only** appear in secondary guides, with no real number found.
Company numbers below come mostly from third-party company-data sites, not the MCA portal.

## Clean-up before checking

Done by `split()` and `tidy()` in `js/checker.js`, in this order.

| Step | What happens |
|---|---|
| Separate | New lines, commas, semicolons and tabs start a new entry. So do spaces between two complete numbers |
| Normalise | Full-width characters become normal ones, and every kind of dash becomes a hyphen |
| Remove invisible characters | Zero-width spaces, soft hyphens, text direction marks and the byte order mark |
| Trim the ends | Spaces, quotes, brackets, bullets, `\|`, and full stops at the end |
| Remove a list number | `12.` or `3)` followed by a space |
| Remove a label | `CIN`, `CIN:`, `CIN No.`, `LLPIN Number` and similar |
| Remove inside the number | Spaces and hyphens |
| Capitals | `a` to `z` become `A` to `Z` |
| Join repeats | Entries that are the same after clean-up become one result |

Everything else is kept and reported as a mistake, including `/`, `_`, `#`, letters from other alphabets, and swaps such as `O` for `0`.

## CIN: 21 characters

`L 17110 MH 1973 PLC 019786`

| Position | Part | Rule |
|---|---|---|
| 1 | Listing | `L` listed, `U` unlisted |
| 2-6 | Industry code | 5 digits |
| 7-8 | State or registrar code | See below |
| 9-12 | Year of incorporation | 4 digits, not in the future |
| 13-15 | Company type | See below |
| 16-21 | Registration number | 6 digits |

No check digit was described in any source, so a mistyped digit can still look valid.

## State codes that need care

| Place | Codes to accept | Evidence |
|---|---|---|
| Odisha | `OR`, `OD` | seen: [U15312OR2005PTC008024](https://www.credhive.in/ind/corporate/U15312OR2005PTC008024/LAXMINARAYAN%20AGRO%20FOODS%20PRIVATE%20LIMITED/overview), [U22209OD2023PTC042377](https://www.tofler.in/paprican-india-private-limited/company/U22209OD2023PTC042377) |
| Uttarakhand | `UR`, `UT` | seen: [U74999UR2015PTC001645](https://www.indiafilings.com/business/company-details/uttarakhand.-premier-league-private-limited-cin-U74999UR2015PTC001645), [U26515UT2023PTC015618](https://www.registerkaro.in/company/sagarmaatha-aerospace-private-limited-U26515UT2023PTC015618) |
| Telangana | `TG`, `TS` | seen: [L85195TG1984PLC004393](https://www.zaubacorp.com/NEULAND-LABORATORIES-LTD-L85195TG1984PLC004393), [U62090TS2024PTC181234](https://www.falconebiz.com/company/TKS-ENTERPRISE-PRIVATE-LIMITED-U62090TS2024PTC181234) |
| Chhattisgarh | `CT` | seen: [U72200CT2020PTC010423](https://www.thecompanycheck.com/company/os-ventures-private-limited/U72200CT2020PTC010423). Also [U40108CT2003SGC015822](https://www.zaubacorp.com/company/CHHATTISGARH-STATE-POWER-DISTRIBUTION-COMPANY-LIMITED/U40108CT2003SGC015822) and [U27104CT2025PTC017395](https://www.indiafilings.com/search/ccpl-industries-private-limited-cin-U27104CT2025PTC017395). `CG` is in one guide only; no real number found |
| Ladakh | `LH` | seen: [U15490LH2022PTC011306](https://www.falconebiz.com/company/LADAKH-BITES-PRIVATE-LIMITED-U15490LH2022PTC011306). `LA` not found |
| Dadra and Nagar Haveli | `DN` | seen: [U40101DN2022PLC005707](https://www.zaubacorp.com/company/DADRA-AND-NAGAR-HAVELI-AND-DAMAN-AND-DIU-POWER-DISTRIBUTION-CORPORATION-LIMITED/U40101DN2022PLC005707) |
| Daman and Diu | `DD` | seen: [U64200DD2021OPC009907](https://www.filesure.in/company/daman-i-net-opc-private-limited/U64200DD2021OPC009907) |

### Codes for a registrar office, not a state

| Code | Office and state | Evidence |
|---|---|---|
| `PN` | Pune, Maharashtra | seen: [L72300PN1990PLC056696](https://nsearchives.nseindia.com/annual_reports/AR_24157_PERSISTENT_2023_2024_20062024202121.pdf) (annual report on the NSE site) |
| `TZ` | Coimbatore, Tamil Nadu | seen: [U80900TZ2020PTC033353](https://www.indiafilings.com/search/coimbatore-college-of-commerce-private-limited-cin-U80900TZ2020PTC033353) |
| `DC` | Delhi II, Delhi | seen: [U47594DC2026PTC472736](https://olaw.in/company-incorporation/mr-wala-private-limited-u47594dc2026ptc472736) |
| `MR` | Mumbai II, Maharashtra | seen: [U28192MR2026PTC473804](https://tracxn.com/d/legal-entities/india/enventil-private-limited/__9Ig2PfrKAu1__jgwzV-t86hSSiOi2M5z6Oxc0McyF-0) |
| `ME` | Nagpur, Maharashtra | seen: [U78100ME2026PTC473752](https://www.falconebiz.com/company/GIGOE-PRIVATE-LIMITED-U78100ME2026PTC473752) |
| `UW` | Uttar Pradesh II, Uttar Pradesh | seen: [U62020UW2026PTC256589](https://tracxn.com/d/legal-entities/india/xcentic-technologies-private-limited/__cdBr0ordeuaYvnIB6MbrDqizEqtzXq4zqO-W7eRMy8c) |
| `WR` | Kolkata II, West Bengal | seen: [U62090WR2026PTC292761](https://www.registerkaro.in/company/grow-2-digital-private-limited-U62090WR2026PTC292761) |

The five 2026 offices come from MCA notification
[S.O. 4850(E)](https://ibclaw.in/establishment-of-rocs-under-companies-act-2013-mca-notification-no-so-4850e-dated-23-10-2025/),
reported as [deferred to 16 February 2026](https://taxguru.in/corporate-law/mca-defers-llp-registrar-companies-reorganisation-16th-february-2026.html).

### Other codes

AN Andaman and Nicobar, AP Andhra Pradesh, AR Arunachal Pradesh, AS Assam, BR Bihar,
CH Chandigarh, DL Delhi, GA Goa, GJ Gujarat, HP Himachal Pradesh, HR Haryana,
JH Jharkhand, JK Jammu and Kashmir, KA Karnataka, KL Kerala, LD Lakshadweep,
MH Maharashtra, ML Meghalaya, MN Manipur, MP Madhya Pradesh, MZ Mizoram, NL Nagaland,
PB Punjab, PY Puducherry, RJ Rajasthan, SK Sikkim, TN Tamil Nadu, TR Tripura,
UP Uttar Pradesh, WB West Bengal.
Source: [Falcon eBiz code table](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html).
Not checked one by one against real numbers.

## Company types

| Code | Meaning | Evidence |
|---|---|---|
| `PTC` | Private limited | seen |
| `PLC` | Public limited | seen |
| `OPC` | One-person company | seen |
| `NPL` | Not-for-profit (Section 8) | seen: [U91990OR2021NPL036045](https://www.zaubacorp.com/STARTUP-ODISHA-U91990OR2021NPL036045) |
| `GOI` | Central government company | seen: [U40100DN2012GOI000405](https://www.thecompanycheck.com/company/dnh-and-dd-power-corporation-limited/U40100DN2012GOI000405) |
| `SGC` | State government company | seen: [U45203OR1962SGC000438](https://tofler.in/odisha-construction-corporation-limited/company/U45203OR1962SGC000438) |
| `FTC` | Private subsidiary of a foreign company | seen: [U72900KA2021FTC148020](https://www.instafinancials.com/company/ftpl-india-private-limited-U72900KA2021FTC148020) |
| `GAP` | Public, limited by guarantee | seen: [U91990WB1914GAP002567](https://www.recurclub.com/company/calcutta-club-limited). Some guides say "general association" |
| `GAT` | Private, limited by guarantee | seen: [U80300MH1986GAT039148](https://blog.instafinancials.com/2019/01/08/know-different-types-of-company-registrations-in-india/). Same wording conflict |
| `ULT` | Private, unlimited liability | seen: [U18204WB2013ULT196730](https://www.zaubacorp.com/companies-list/companytype-ULT-company.html) |
| `ULL` | Public, unlimited liability | guides only |
| `FLC` | Disputed: public subsidiary of a foreign company, or financial lease company | guides only |

## LLPIN

Three letters, an optional hyphen, four digits: `AAA-1234`.
Seen in lists attributed to MCA: [ACA-1656](https://www.scribd.com/document/694239554/Monthly-Company-Indian-and-Foreign-and-LLPs-March-20230406),
[ACL-1879](https://www.taxcaller.com/new-llps/2024-12/).

An LLPIN does not contain a state, a year or a listing status.

## Compared with a published guide

We compared our codes with the [CS Pratik K Shah guide](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/)
on 1 January 2027. The format, the LLPIN rules and all 12 company type codes match.

- **Conflict:** it lists `CG` for Chhattisgarh. We use `CT`, which real numbers from 2003, 2020 and 2025 all use.
- **Missing from the guide:** `LH`, `OD`, `TS`, `UR`, `PN`, `TZ`, `DC`, `MR`, `ME`, `UW` and `WR`. We accept them because real numbers use them.

## Still unconfirmed

- **FLLPIN (foreign LLPs):** [MCA's form guide](https://www.mca.gov.in/content/dam/mca-aem-forms/instructionkits/Instruction_Kit_LLP_Form_No_31.pdf) mentions it, but we found no published format.
- **Industry code version:** guides say new companies use NIC 2008 and older ones may use NIC 2004. The same digits can mean different things in each, so naming the industry risks being wrong.
- **`FLC` and `ULL`:** no real company number found.
- **`CG` and `LA`:** no real company number found. This does not prove none exist.
- **Existing companies after February 2026:** sources disagree on whether any CINs changed.

## What "valid" can and cannot mean

These rules check the format only. They cannot show that a company exists, is active,
or still has the details in its number.
