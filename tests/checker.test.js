// TESTS: run with "npm test". They check checker.js, codes.js and csv.js without the page.
// Run them after every rule change, to see at once if something that worked has broken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, checkList, split } from '../js/checker.js';
import { STATES, TYPES } from '../js/codes.js';
import { toCsv } from '../js/csv.js';

// Fixes the year at 2026 so results do not change over time.
// see(): a short way to check one number. Used by most tests below.
const at = { thisYear: 2026 };
const see = (raw) => check(raw, at);

// The most basic check: the CIN in the brief gives the right facts.
test('reads the example from the brief', () => {
  const r = see('L17110MH1973PLC019786');
  assert.equal(r.status, 'valid');
  assert.deepEqual([r.kind, r.listing, r.state, r.year, r.type], ['Company', 'Listed', 'Maharashtra', 1973, 'Public limited']);
});

// Real company numbers; sources are in docs/RULES.md.
const REAL = {
  U15312OR2005PTC008024: 'Odisha', U22209OD2023PTC042377: 'Odisha',
  U74999UR2015PTC001645: 'Uttarakhand', U26515UT2023PTC015618: 'Uttarakhand',
  L85195TG1984PLC004393: 'Telangana', U62090TS2024PTC181234: 'Telangana',
  U72200CT2020PTC010423: 'Chhattisgarh', U15490LH2022PTC011306: 'Ladakh',
  U40101DN2022PLC005707: 'Dadra and Nagar Haveli', U64200DD2021OPC009907: 'Daman and Diu',
  L72300PN1990PLC056696: 'Maharashtra', U80900TZ2020PTC033353: 'Tamil Nadu',
  U47594DC2026PTC472736: 'Delhi', U28192MR2026PTC473804: 'Maharashtra',
  U78100ME2026PTC473752: 'Maharashtra', U62020UW2026PTC256589: 'Uttar Pradesh',
  U62090WR2026PTC292761: 'West Bengal', U91990OR2021NPL036045: 'Odisha',
  U40100DN2012GOI000405: 'Dadra and Nagar Haveli', U45203OR1962SGC000438: 'Odisha',
  U72900KA2021FTC148020: 'Karnataka', U91990WB1914GAP002567: 'West Bengal',
  U80300MH1986GAT039148: 'Maharashtra', U18204WB2013ULT196730: 'West Bengal',
  U40108CT2003SGC015822: 'Chhattisgarh', U27104CT2025PTC017395: 'Chhattisgarh',
};
// One test for each real number above: it must be valid and in the right state.
for (const [cin, state] of Object.entries(REAL)) {
  test(`accepts real CIN ${cin}`, () => {
    const r = see(cin);
    assert.equal(r.status, 'valid', r.problems.join(' '));
    assert.equal(r.state, state);
  });
}

// Every code in codes.js works, so a typing slip in the lists is caught.
test('every state and type code is accepted', () => {
  for (const s of Object.keys(STATES)) assert.equal(see(`U17110${s}2001PLC019786`).problems.length, 0, s);
  for (const t of Object.keys(TYPES)) assert.equal(see(`U17110MH2001${t}019786`).problems.length, 0, t);
});

// An LLPIN is accepted in any style, and never claims facts it does not contain.
test('LLPIN is valid and claims no state, year or listing', () => {
  for (const raw of ['AAA-1234', 'aaa1234', 'ACL-1879', 'LLPIN: AAA-1234', 'AAA – 1234']) {
    const r = see(raw);
    assert.equal(r.status, 'valid', raw);
    assert.equal(r.kind, 'LLP');
    assert.deepEqual([r.state, r.year, r.listing], [undefined, undefined, undefined]);
  }
  assert.equal(see('aaa1234').id, 'AAA-1234');
});

// Harmless differences in how people write a number do not matter.
test('ignores spacing, case and labels', () => {
  for (const raw of ['l17110mh1973plc019786', ' L17110 MH 1973 PLC 019786 ', 'L17110-MH-1973-PLC-019786',
    'CIN: L17110MH1973PLC019786', 'CIN No. L17110MH1973PLC019786', '3. L17110MH1973PLC019786', '"L17110MH1973PLC019786"',
    '\u200BL17110MH1973PLC019786.']) {
    assert.equal(see(raw).id, 'L17110MH1973PLC019786', raw);
    assert.equal(see(raw).status, 'valid', raw);
  }
});

// Each kind of mistake gets its own message. Left: the input. Right: words the message must contain.
test('says exactly what is wrong', () => {
  const cases = [
    ['X17110MH1973PLC019786', /first character.*“X”/],
    ['L17A10MH1973PLC019786', /industry code.*“A”/],
    ['L17110XX1973PLC019786', /“XX”.*state code/],
    ['L17110MH2027PLC019786', /2027 is in the future/],
    ['L17110MH1200PLC019786', /1200 is too early/],
    ['L17110MH1973XYZ019786', /“XYZ”.*company type/],
    ['L17110MH1973PLC01978X', /registration number.*“X”/],
    ['L17110MH1973PLC19786', /registration number has 5 digits. It needs 6/],
    ['L1711MH1973PLC019786', /industry code has 4 digits. It needs 5/],
    ['L17110MH1973PLC0197866', /1 character is extra/],
    ['AAA-123', /7 characters in all. This has 6/],
    ['AAA-12X4', /last four characters.*“X”/],
    ['A1A-1234', /first three characters “A1A”/],
    ['Reliance Industries Limited', /not a CIN or an LLPIN/],
    ['ABCDE1234F', /PAN/], ['27ABCDE1234F1Z5', /GSTIN/], ['F01234', /FCRN/], ['01234567', /DIN/],
    ['!!!', /not a CIN or an LLPIN/],
  ];
  for (const [raw, message] of cases) {
    const r = see(raw);
    assert.equal(r.status, 'invalid', raw);
    assert.match(r.problems.join(' '), message, raw);
  }
});

// Four mistakes in one number give four messages.
test('reports every problem, not only the first', () => {
  assert.equal(see('X17110XX2099XYZ019786').problems.length, 4);
});

// Look-alikes such as O and 0 get a suggestion, but the number still counts as not valid.
test('suggests a fix for look-alikes but never applies it', () => {
  const cases = {
    L1711OMH1973PLC019786: 'L17110MH1973PLC019786',
    '117110MH1973PLC019786': 'L17110MH1973PLC019786',
    L17110MH1973PLCO19786: 'L17110MH1973PLC019786',
    U647000R2005PTC008024: 'U64700OR2005PTC008024',
    U64200DD20210PC009907: 'U64200DD2021OPC009907',
    U72200CG2020PTC010423: 'U72200CT2020PTC010423',
    'AAA-12O4': 'AAA-1204',
  };
  for (const [raw, fix] of Object.entries(cases)) {
    const r = see(raw);
    assert.equal(r.status, 'invalid', raw);
    assert.equal(r.suggestion, fix, raw);
    assert.equal(see(fix).problems.length, 0);
  }
});

// No suggestion when the right answer is not clear.
test('makes no suggestion when it would be a guess', () => {
  for (const raw of ['L17110XX1973PLC019786', 'L17110MH2027PLC019786', 'A1A-1234', 'L17110MH1973PLC19786']) {
    assert.equal(see(raw).suggestion, undefined, raw);
  }
});

// Listed and private together is a warning. Unlisted and private is normal.
test('warns when listed and private contradict', () => {
  assert.equal(see('L01631KA2010PTC096843').status, 'warning');
  assert.equal(see('U01631KA2010PTC096843').status, 'valid');
});

// Cutting up a list: blank lines are skipped, and each entry keeps its line and position.
test('splits lists and keeps line numbers', () => {
  assert.deepEqual(split(''), []);
  assert.deepEqual(split(' \n\n , ;\t'), []);
  const text = 'AAA-1234\r\n\r\nL17110MH1973PLC019786, AAB-1234\nAAC-1234 AAD-1234';
  const found = split(text);
  assert.deepEqual(found.map((f) => f.line), [1, 3, 3, 4, 4]);
  for (const f of found) assert.equal(text.slice(f.start, f.start + f.raw.length), f.raw);
});

// The same number in three styles becomes one result that remembers all three lines.
test('shows a repeated number once, however it was written', () => {
  const list = checkList('AAA-1234\naaa1234\nAAB-1234\n"AAA 1234"', at);
  assert.deepEqual(list.map((r) => r.id), ['AAA-1234', 'AAB-1234']);
  assert.deepEqual(list.map((r) => r.copies.map((c) => c.line)), [[1, 2, 4], [3]]);
});

// Repeated mistakes join too, but a mistyped number never joins the correct one.
test('joins repeated mistakes, but not different ones', () => {
  const list = checkList('L1711OMH1973PLC019786\nL17110MH1973PLC019786\nl1711omh1973plc019786\nhello\nHELLO', at);
  assert.deepEqual(list.map((r) => r.copies.length), [2, 1, 2]);
});

// Every kind of clean-up in tidy(). All of these must read as the same CIN.
test('cleans up harmless characters around and inside a number', () => {
  const same = [
    '  L17110MH1973PLC019786  ', 'l17110mh1973plc019786', 'L17110 MH 1973 PLC 019786', 'L-17110-MH-1973-PLC-019786',
    'L17110–MH—1973‑PLC−019786', '"L17110MH1973PLC019786"', '“L17110MH1973PLC019786”', "'L17110MH1973PLC019786'",
    '(L17110MH1973PLC019786)', '[L17110MH1973PLC019786].', '• L17110MH1973PLC019786', '* L17110MH1973PLC019786',
    '- L17110MH1973PLC019786', '12. L17110MH1973PLC019786', '3) L17110MH1973PLC019786', 'CIN: L17110MH1973PLC019786',
    'CIN No. L17110MH1973PLC019786', '| L17110MH1973PLC019786 |', 'L17110\u00A0MH1973PLC019786', '\uFEFFL17110\u200BMH1973PLC019786',
    '\u202DL17110MH1973PLC019786\u202C', 'L17110\u00ADMH1973PLC019786', 'Ｌ１７１１０ＭＨ１９７３ＰＬＣ０１９７８６',
  ];
  for (const text of same) assert.equal(check(text, at).id, 'L17110MH1973PLC019786', text);
});

// Characters that are not harmless must be reported, including letters from other alphabets.
test('reports other characters instead of removing or swapping them', () => {
  for (const text of ['L17110/MH1973PLC019786', 'L17110_MH1973PLC019786', 'L17110MH1973PLC01978#', 'L17110МН1973PLC019786', 'L17110MH1973PLC01978O', 'AAA/1234', 'ıAA-1234']) {
    assert.equal(check(text, at).status, 'invalid', text);
  }
});

// Very long runs of one character must not freeze the page.
test('long runs of spaces or quotes do not slow the page', () => {
  const started = Date.now();
  for (const c of [' ', '"', '.', '-']) checkList(`A${c.repeat(100000)}B`, at);
  assert.ok(Date.now() - started < 1000);
});

// 20,000 numbers, and one enormous entry, must finish quickly.
test('handles very long input quickly', () => {
  const started = Date.now();
  assert.equal(checkList(Array.from({ length: 20000 }, (_, i) => `U72900KA2010PTC${String(i).padStart(6, '0')}`).join('\n'), at).length, 20000);
  assert.equal(see('9A'.repeat(200000)).status, 'invalid');
  assert.ok(Date.now() - started < 3000);
});

// The download: safe from formulas, and one row for a repeated number with its lines.
test('CSV quotes text and disarms formulas', () => {
  const csv = toCsv(checkList('=HYPERLINK("x")\nAAA-1234', at));
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.equal(csv.split('\r\n').length, 3);
  const repeated = toCsv(checkList('AAA-1234\nAAB-1234\nAAA-1234', at)).split('\r\n');
  assert.equal(repeated.length, 3);
  assert.ok(repeated[1].startsWith('"1, 3",2,AAA-1234'));
});
