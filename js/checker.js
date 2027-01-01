// CHECKER: all the rules for reading a CIN or LLPIN. It knows nothing about the page,
// so tests/checker.test.js can test it on its own.
//
// Flow for a pasted list:
//   app.js run() -> checkList() -> split()      cut the text into separate numbers
//                               -> check()      once for each number
//                                  -> tidy()        remove spaces, hyphens and labels
//                                  -> checkCin()    if it is about as long as a CIN
//                                     -> readPart()     once for each of the six parts
//                                  -> checkLlpin()  if it is about as long as an LLPIN
// Results go back to app.js, which draws them, and to csv.js for the download.
import { STATES, WRONG_STATES, TYPES } from './codes.js';

// The earliest year we accept. Used by: readPart().
const FIRST_YEAR = 1850; // India's first company registration law
// Characters that are easily mistyped for each other, such as O and 0.
// Used only to SUGGEST a fix. They never change what the user entered.
// LETTER_FOR is used by toKnownCodes(), DIGIT_FOR by toDigits().
const LETTER_FOR = { 0: ['O', 'D'], 1: ['I', 'L'], 2: ['Z'], 5: ['S'], 6: ['G'], 8: ['B'] };
const DIGIT_FOR = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' };

// The six parts of a CIN, in order, with the length of each.
// Used by: splitCin() and splitUneven() to cut up a number, and readPart() for the wording.
const PARTS = [
  { key: 'listing', label: 'Listing', name: 'listing letter', size: 1 },
  { key: 'industry', label: 'Industry code', name: 'industry code', size: 5, digits: true },
  { key: 'state', label: 'State', name: 'state code', size: 2 },
  { key: 'year', label: 'Year', name: 'year', size: 4, digits: true },
  { key: 'type', label: 'Company type', name: 'company type', size: 3 },
  { key: 'number', label: 'Registration no.', name: 'registration number', size: 6, digits: true },
];

// The correct length of a CIN. Used by: checkCin().
const CIN_LENGTH = 21;
// Wording helpers for error messages.
// plural(): "1 digit" or "2 digits". quote(): puts text in quotes and shortens it if long.
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const quote = (text) => `“${text.length > 24 ? text.slice(0, 24) + '…' : text}”`;

// STEP 2: clean up one entry before checking it.
// In order: turns full-width letters into normal ones, removes invisible characters, treats every
// kind of dash as a hyphen, removes quotes, brackets and bullets around the number, then a list
// number such as "1.", then a label such as "CIN:", then all spaces and hyphens, then uses capitals.
// Anything else, such as "/" or "_" inside a number, is kept and reported as a mistake.
// It never swaps a letter or digit for another, because fixes must be the user's choice.
// Only a to z become capitals, so a foreign letter is not quietly turned into an English one.
// Used by: check(), so "l17110 mh 1973..." and "L17110MH1973..." are read the same way.
export function tidy(raw) {
  return raw
    .normalize('NFKC')
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .trim()
    .replace(/^["'`“”‘’(\[{|•·*\s]+|(?<!["'`“”‘’)\]}|.\s])["'`“”‘’)\]}|.\s]+$/g, '')
    .replace(/^\d{1,5}[.)]\s+/, '')
    .replace(/^(?:CIN|LLPIN)(?:\s*(?:NO\.?|NUMBER))?\s*(?:[:#-]\s*|\s+)/i, '')
    .replace(/[\s-]+/g, '')
    .replace(/[a-z]/g, (c) => c.toUpperCase());
}

// True if the text is made only of digits 0 to 9. Used by: all the digit checks below.
const onlyDigits = (text) => /^[0-9]+$/.test(text);
// Swaps look-alike letters for digits, for example "12O4" to "1204".
// Used by: readPart() and checkLlpin(), only to build a suggestion.
const toDigits = (text) => [...text].map((c) => DIGIT_FOR[c] ?? c).join('');

// Finds which real codes a mistyped code could be, for example "0R" to "OR".
// known: the list of accepted codes, from STATES or TYPES.
// Used by: readPart(), which suggests a fix only when exactly one code fits.
function toKnownCodes(text, known) {
  let options = [''];
  for (const c of text) {
    const choices = LETTER_FOR[c] ?? [c];
    options = options.flatMap((start) => choices.map((choice) => start + choice));
  }
  return options.filter((code) => known.includes(code));
}

// Writes the error for a part that should be all digits, naming the wrong characters.
// Used by: readPart() for CINs and checkLlpin() for LLPINs.
function digitProblem(text, label) {
  const wrong = [...new Set([...text].filter((c) => !onlyDigits(c)))];
  return `The ${label} ${quote(text)} must be all digits, but has ${wrong.map(quote).join(' and ')}.`;
}

// Cuts a 21-character CIN into its six parts by position.
// Used by: checkCin(), which then sends each part to readPart().
function splitCin(id) {
  let at = 0;
  return PARTS.map((part) => {
    const text = id.slice(at, at + part.size);
    at += part.size;
    return { ...part, text };
  });
}

// Cuts up a CIN of the WRONG length by its pattern of letters and digits instead.
// This lets us say which part is short, not only "1 character is missing".
// Returns null if the pattern is unclear. Used by: checkCin().
function splitUneven(id) {
  const match = id.match(/^([A-Z])([0-9]*)([A-Z]{2})([0-9]*)([A-Z]{3})([0-9]*)$/);
  return match && PARTS.map((part, i) => ({ ...part, text: match[i + 1] }));
}

// Checks ONE part of a CIN, such as the state code. This is where most rules live.
// Returns { meaning } if it is right, or { problem } if it is wrong.
// Adds { fix } when there is one clear correction.
// Uses: STATES, WRONG_STATES and TYPES from codes.js. Used by: checkCin(), once per part.
function readPart({ key, name, text, digits }, thisYear) {
  if (digits && !onlyDigits(text)) return { problem: digitProblem(text, name), fix: toDigits(text) };

  if (key === 'listing') {
    if (text === 'L') return { meaning: 'Listed' };
    if (text === 'U') return { meaning: 'Unlisted' };
    return {
      problem: `The first character is ${quote(text)}. It must be L (listed) or U (unlisted).`,
      fix: text === '1' || text === 'I' ? 'L' : undefined,
    };
  }
  if (key === 'state') {
    const found = STATES[text];
    if (found) return { meaning: found.office ? `${found.state} (${found.office} office)` : found.state };
    if (WRONG_STATES[text]) {
      const right = WRONG_STATES[text];
      return { problem: `${quote(text)} is not a known CIN state code. ${STATES[right].state} uses ${right}.`, fix: right };
    }
    const codes = toKnownCodes(text, Object.keys(STATES));
    return {
      problem: `${quote(text)} (characters 7 and 8) is not a known state code.`,
      fix: codes.length === 1 ? codes[0] : undefined,
    };
  }
  if (key === 'year') {
    const year = Number(text);
    if (year > thisYear) return { problem: `The year ${text} is in the future.` };
    if (year < FIRST_YEAR) return { problem: `The year ${text} is too early. India began registering companies in ${FIRST_YEAR}.` };
    return { meaning: 'Year of incorporation' };
  }
  if (key === 'type') {
    if (TYPES[text]) return { meaning: TYPES[text].name };
    const codes = toKnownCodes(text, Object.keys(TYPES));
    return {
      problem: `${quote(text)} (characters 13 to 15) is not a known company type.`,
      fix: codes.length === 1 ? codes[0] : undefined,
    };
  }
  return { meaning: key === 'industry' ? 'Business activity' : 'Given by the registrar' };
}

// STEP 3a: checks a whole CIN and collects EVERY problem, not only the first.
// 1. Wrong length: report it, and name the short or long part if we can.
// 2. Right length: send each of the six parts to readPart().
// 3. Any problem: suggest a corrected number, but only if that number passes every check.
// 4. No problem: fill in listing, state, year and type, then add warnings for odd combinations.
// Used by: check().
function checkCin(id, thisYear) {
  const result = { kind: 'Company', id, problems: [], warnings: [], parts: [] };

  if (id.length !== CIN_LENGTH) {
    const gap = CIN_LENGTH - id.length;
    result.problems.push(
      `A CIN has ${CIN_LENGTH} characters. This has ${id.length}, so ${plural(Math.abs(gap), 'character')} ${Math.abs(gap) === 1 ? 'is' : 'are'} ${gap > 0 ? 'missing' : 'extra'}.`,
    );
    const uneven = splitUneven(id);
    if (!uneven) return result;
    result.parts = uneven.map((part) => {
      if (part.text.length === part.size) {
        const { problem, meaning } = readPart(part, thisYear);
        if (problem) result.problems.push(problem);
        return { label: part.label, text: part.text, meaning: meaning ?? 'Not valid', ok: !problem };
      }
      const found = part.text.length;
      result.problems.push(`The ${part.name} has ${plural(found, 'digit')}. It needs ${part.size}.`);
      return { label: part.label, text: part.text, meaning: `Needs ${part.size} digits`, ok: false };
    });
    return result;
  }

  const values = {};
  let corrected = '';
  result.parts = splitCin(id).map((part) => {
    const { meaning, problem, fix } = readPart(part, thisYear);
    if (problem) result.problems.push(problem);
    else values[part.key] = part.text;
    corrected += fix ?? part.text;
    return { label: part.label, text: part.text, meaning: meaning ?? 'Not valid', ok: !problem };
  });

  if (result.problems.length) {
    if (corrected !== id && checkCin(corrected, thisYear).problems.length === 0) result.suggestion = corrected;
    return result;
  }

  const type = TYPES[values.type];
  const place = STATES[values.state];
  Object.assign(result, {
    listing: values.listing === 'L' ? 'Listed' : 'Unlisted',
    state: place.state,
    office: place.office,
    year: Number(values.year),
    type: type.name,
  });
  if (values.listing === 'L' && type.closed) {
    result.warnings.push('It says both listed and private. A private company cannot be listed, so check the first letter and the company type.');
  }
  if (values.number === '000000') result.warnings.push('The registration number is all zeros, which is unusual.');
  if (type.note) result.warnings.push(type.note);
  return result;
}

// STEP 3b: checks an LLPIN, which is three letters and four digits.
// It never sets a state, year or listing status, because an LLPIN does not contain them.
// Used by: check().
function checkLlpin(id) {
  const result = { kind: 'LLP', id, problems: [], warnings: [], parts: [] };
  if (id.length !== 7) {
    result.problems.push(`An LLPIN has 3 letters and 4 digits, 7 characters in all. This has ${id.length}.`);
    return result;
  }
  const letters = id.slice(0, 3);
  const digits = id.slice(3);
  const lettersOk = /^[A-Z]{3}$/.test(letters);
  const digitsOk = onlyDigits(digits);
  if (!lettersOk) result.problems.push(`The first three characters ${quote(letters)} must all be letters.`);
  if (!digitsOk) result.problems.push(digitProblem(digits, 'last four characters'));
  result.parts = [
    { label: 'Letters', text: letters, meaning: lettersOk ? 'Series, no other meaning' : 'Must be 3 letters', ok: lettersOk },
    { label: 'Digits', text: digits, meaning: digitsOk ? 'Serial number' : 'Must be 4 digits', ok: digitsOk },
  ];
  if (!result.problems.length) {
    result.id = `${letters}-${digits}`;
    result.type = 'Limited liability partnership';
    return result;
  }
  // A misread letter could be several letters, so only digits get a suggestion.
  const fixed = toDigits(digits);
  if (lettersOk && onlyDigits(fixed)) result.suggestion = `${letters}-${fixed}`;
  return result;
}

// Other Indian ID numbers that people may paste by mistake, with a helpful message for each.
// Used by: check(), before it tries to read the entry as a CIN or LLPIN.
const OTHER_NUMBERS = [
  [/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'This looks like a PAN, not a CIN or LLPIN.'],
  [/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/, 'This looks like a GSTIN, not a CIN or LLPIN.'],
  [/^F[0-9]{5}$/, 'This looks like an FCRN, the number for foreign companies. It is not a CIN or LLPIN.'],
  [/^[0-9]{8}$/, 'This looks like a DIN, the number for directors. It is not a CIN or LLPIN.'],
];

// Checks ONE entry from start to finish. This is the main function of this file.
// It tidies the text, decides whether it looks like another ID, a CIN, an LLPIN or none of
// these, and sends it to the right checker. It then sets the final status:
//   invalid = has a problem, warning = valid but something looks odd, valid = all good.
// thisYear can be passed in so that tests do not depend on today's date.
// Used by: checkList(), and by drawExample() in app.js for the "How to read a CIN" example.
export function check(raw, { thisYear = new Date().getFullYear() } = {}) {
  const id = tidy(raw);
  const other = OTHER_NUMBERS.find(([pattern]) => pattern.test(id));
  const digitCount = (id.match(/[0-9]/g) ?? []).length;
  let result;

  if (other) {
    result = { problems: [other[1]] };
  } else if (id.length >= 15 && id.length <= 27 && digitCount >= 6) {
    result = checkCin(id, thisYear);
  } else if (id.length >= 5 && id.length <= 9 && digitCount >= 2 && /^[A-Z0-9]{2}/.test(id) && /[A-Z]/.test(id)) {
    result = checkLlpin(id);
  } else {
    result = {
      problems: ['This is not a CIN or an LLPIN. A CIN has 21 characters, like L17110MH1973PLC019786. An LLPIN looks like AAA-1234.'],
    };
  }

  result = { kind: null, id, warnings: [], parts: [], ...result, raw };
  result.status = result.problems.length ? 'invalid' : result.warnings.length ? 'warning' : 'valid';
  return result;
}

// The shape of a complete CIN or LLPIN. Used by: split(), to spot several on one line.
const COMPLETE = /^(?:[A-Z0-9]{21}|[A-Z]{3}-?[0-9]{4})$/i;

// STEP 1: cuts pasted text into separate entries at new lines, commas, semicolons and tabs.
// Remembers each entry's line number, shown in the results, and its position in the text,
// which applyFix() in app.js needs to replace the right entry.
// Used by: checkList().
export function split(text) {
  const found = [];
  let line = 1;
  let lineStart = 0;
  for (const chunk of text.matchAll(/[^\n\r,;\t]+/g)) {
    for (let i = lineStart; i < chunk.index; i++) if (text[i] === '\n') line++;
    lineStart = chunk.index;
    const words = [...chunk[0].matchAll(/\S+/g)];
    if (!words.length) continue;
    // Several complete numbers separated only by spaces are separate entries.
    if (words.length > 1 && words.every(([word]) => COMPLETE.test(word))) {
      for (const word of words) found.push({ raw: word[0], start: chunk.index + word.index, line });
    } else {
      const raw = chunk[0].trim();
      found.push({ raw, start: chunk.index + words[0].index, line });
    }
  }
  return found;
}

// THE WAY IN: checks everything the user pasted.
// Runs split(), then check() on each entry. A number entered more than once becomes ONE result.
// Repeats are compared after tidy(), so "aaa 1234" and "AAA-1234" are the same number.
// Each result has copies: the line and position of every time it was entered, first one first.
// applyFix() in app.js uses copies to correct them all, and csv.js lists their lines.
// Used by: run() in app.js. Returns the list of results that the whole page is drawn from.
export function checkList(text, options) {
  const seen = new Map();
  for (const entry of split(text)) {
    const key = tidy(entry.raw) || entry.raw;
    if (seen.has(key)) seen.get(key).copies.push(entry);
    else seen.set(key, { ...entry, ...check(entry.raw, options), copies: [entry] });
  }
  return [...seen.values()];
}
