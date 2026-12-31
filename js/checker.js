// All checking rules. No page code here, so it can be tested on its own.
import { STATES, WRONG_STATES, TYPES } from './codes.js';

const FIRST_YEAR = 1850; // India's first company registration law
const LETTER_FOR = { 0: ['O', 'D'], 1: ['I', 'L'], 2: ['Z'], 5: ['S'], 6: ['G'], 8: ['B'] };
const DIGIT_FOR = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' };

const PARTS = [
  { key: 'listing', label: 'Listing', name: 'listing letter', size: 1 },
  { key: 'industry', label: 'Industry code', name: 'industry code', size: 5, digits: true },
  { key: 'state', label: 'State', name: 'state code', size: 2 },
  { key: 'year', label: 'Year', name: 'year', size: 4, digits: true },
  { key: 'type', label: 'Company type', name: 'company type', size: 3 },
  { key: 'number', label: 'Registration no.', name: 'registration number', size: 6, digits: true },
];

const CIN_LENGTH = 21;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const quote = (text) => `“${text.length > 24 ? text.slice(0, 24) + '…' : text}”`;

/** Remove labels, spaces and case differences. Never changes a letter or digit. */
export function tidy(raw) {
  return raw
    .normalize('NFKC')
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .trim()
    .replace(/^["'(\[]+|["')\].]+$/g, '')
    .replace(/^\d{1,5}[.)]\s+/, '')
    .replace(/^(?:CIN|LLPIN)(?:\s*(?:NO\.?|NUMBER))?\s*(?:[:#-]\s*|\s+)/i, '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

const onlyDigits = (text) => /^[0-9]+$/.test(text);
const toDigits = (text) => [...text].map((c) => DIGIT_FOR[c] ?? c).join('');

/** Every way to read look-alike digits as letters that gives a known code. */
function toKnownCodes(text, known) {
  let options = [''];
  for (const c of text) {
    const choices = LETTER_FOR[c] ?? [c];
    options = options.flatMap((start) => choices.map((choice) => start + choice));
  }
  return options.filter((code) => known.includes(code));
}

function digitProblem(text, label) {
  const wrong = [...new Set([...text].filter((c) => !onlyDigits(c)))];
  return `The ${label} ${quote(text)} must be all digits, but has ${wrong.map(quote).join(' and ')}.`;
}

function splitCin(id) {
  let at = 0;
  return PARTS.map((part) => {
    const text = id.slice(at, at + part.size);
    at += part.size;
    return { ...part, text };
  });
}

/** For a CIN of the wrong length, find which part is short or long. */
function splitUneven(id) {
  const match = id.match(/^([A-Z])([0-9]*)([A-Z]{2})([0-9]*)([A-Z]{3})([0-9]*)$/);
  return match && PARTS.map((part, i) => ({ ...part, text: match[i + 1] }));
}

/** Returns { meaning } or { problem }, plus { fix } when one correction is clear. */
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

const OTHER_NUMBERS = [
  [/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'This looks like a PAN, not a CIN or LLPIN.'],
  [/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/, 'This looks like a GSTIN, not a CIN or LLPIN.'],
  [/^F[0-9]{5}$/, 'This looks like an FCRN, the number for foreign companies. It is not a CIN or LLPIN.'],
  [/^[0-9]{8}$/, 'This looks like a DIN, the number for directors. It is not a CIN or LLPIN.'],
];

/** Check one number. thisYear can be passed in so tests do not depend on the date. */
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

const COMPLETE = /^(?:[A-Z0-9]{21}|[A-Z]{3}-?[0-9]{4})$/i;

/** Split pasted text into numbers, remembering where each one sits in the text. */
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

/** Check everything in a pasted list, marking repeats of an earlier entry. */
export function checkList(text, options) {
  const firstSeen = new Map();
  return split(text).map((entry) => {
    const result = { ...entry, ...check(entry.raw, options) };
    if (firstSeen.has(result.id)) result.duplicateOf = firstSeen.get(result.id);
    else firstSeen.set(result.id, entry.line);
    return result;
  });
}
