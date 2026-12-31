// The page: reads the box, asks checker.js for results, and draws them.
import { check, checkList } from './checker.js';
import { toCsv } from './csv.js';

const PAGE_SIZE = 100;
const STATUS = {
  valid: 'Valid format',
  warning: 'Valid format, check details',
  invalid: 'Not valid',
};
const EXAMPLES = {
  one: 'L17110MH1973PLC019786',
  llp: 'AAA-1234',
  list: [
    'L17110MH1973PLC019786', 'U72900KA2010PTC086596', 'AAA-1234', 'L1711OMH1973PLC019786',
    'U47594DC2026PTC472736', 'L01631KA2010PTC096843', 'U74999XX2015PTC001645',
    'U64200DD2021OPC009907', 'l17110 mh 1973 plc 019786', 'U40100DN2012GOI00405',
  ].join('\n'),
};

const $ = (id) => document.getElementById(id);
const input = $('input');
const output = $('results');
let results = [];
let filter = 'all';
let shown = PAGE_SIZE;

/** Build an element. Text is always set as text, so pasted input cannot become HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.filter((c) => c !== undefined && c !== null && c !== false));
  return node;
}

const short = (text) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);
const many = (n, word) => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;
const badge = (r) => el('span', { class: `badge ${r.status}` }, STATUS[r.status]);

function parts(r) {
  return el('ul', { class: 'parts' }, ...r.parts.map((p) =>
    el('li', { class: p.ok ? undefined : 'wrong' }, el('code', {}, p.text || '–'), el('span', {}, p.label), el('strong', {}, p.meaning))));
}

function suggestion(r) {
  if (!r.suggestion) return null;
  const plain = r.suggestion.replace('-', '');
  const offset = r.suggestion.length - plain.length;
  const letters = [...r.suggestion].map((c, i) => {
    const before = r.id[offset && i > 3 ? i - offset : i];
    return c === '-' || c === before ? c : el('mark', {}, c);
  });
  return el('div', { class: 'fix' }, 'Did you mean', el('code', {}, ...letters), el('button', { type: 'button', onclick: () => applyFix(r) }, 'Use this'));
}

function applyFix(r) {
  input.value = input.value.slice(0, r.start) + r.suggestion + input.value.slice(r.start + r.raw.length);
  run({ keepView: true });
  output.focus({ preventScroll: true });
  $('announce').textContent = `Changed to ${r.suggestion}.`;
}

function sentence(r) {
  if (r.status === 'invalid') return null;
  if (r.kind === 'LLP') return 'This is a limited liability partnership (LLP). An LLPIN does not contain a state, year or listing status.';
  const office = r.office ? ` (${r.office} office)` : '';
  return `${r.listing} company, ${r.type.charAt(0).toLowerCase()}${r.type.slice(1)}, incorporated in ${r.year} and registered in ${r.state}${office}.`;
}

function drawSingle(r) {
  const text = sentence(r);
  return [
    el('div', { class: 'single-head' }, el('h2', { class: 'id-title' }, short(r.id || r.raw)), badge(r)),
    text && el('p', { class: 'sentence' }, text),
    (r.problems.length || r.warnings.length) ? el('ul', { class: 'notes' },
      ...r.problems.map((p) => el('li', { class: 'bad' }, p)),
      ...r.warnings.map((w) => el('li', { class: 'caution' }, w))) : null,
    suggestion(r),
    r.parts.length ? parts(r) : null,
  ];
}

function row(r) {
  const number = el('td', {},
    el('div', { class: 'id' }, short(r.id || r.raw)),
    r.duplicateOf && el('div', { class: 'dup' }, `Same as line ${r.duplicateOf}`));
  const start = [el('td', { class: 'line-no' }, String(r.line)), number, el('td', {}, badge(r))];

  if (r.status === 'invalid') {
    return el('tr', {}, ...start, el('td', { colspan: 5, class: 'reason' }, ...r.problems.map((p) => el('div', {}, p)), suggestion(r)));
  }
  const cell = (label, value) => el('td', { 'data-label': label, class: value ? undefined : 'not-in-llpin muted' }, value ? String(value) : 'Not in LLPIN');
  const type = el('td', { 'data-label': 'Type' }, el('div', {}, r.type, ...r.warnings.map((w) => el('div', { class: 'muted' }, w))));
  return el('tr', {}, ...start, cell('Kind', r.kind), cell('Listing', r.listing), cell('State', r.state), cell('Year', r.year), type);
}

function bars(title, values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 5);
  const rest = sorted.slice(5).reduce((sum, [, n]) => sum + n, 0);
  if (rest) top.push(['Others', rest]);
  const max = Math.max(...top.map(([, n]) => n));
  return el('div', {}, el('h3', {}, title), el('dl', {}, ...top.flatMap(([name, n]) => [
    el('dt', {}, name),
    el('div', { class: 'bar', style: `width:${(n / max) * 100}%`, 'aria-hidden': 'true' }),
    el('dd', {}, n.toLocaleString('en-IN')),
  ])));
}

function drawList() {
  const counts = { all: results.length, valid: 0, warning: 0, invalid: 0 };
  for (const r of results) counts[r.status]++;
  const names = { all: 'All', valid: 'Valid format', warning: 'Check details', invalid: 'Not valid' };
  const rows = results.filter((r) => filter === 'all' || r.status === filter);
  const companies = results.filter((r) => r.status !== 'invalid' && r.kind === 'Company');
  const usable = results.filter((r) => r.status !== 'invalid');
  const repeats = results.filter((r) => r.duplicateOf).length;

  return [
    el('div', { class: 'list-head' },
      el('div', {}, el('h2', {}, `${many(results.length, 'number')} checked`), repeats > 0 && el('p', {}, `${many(repeats, 'duplicate')} found, marked below.`)),
      el('button', { type: 'button', class: 'main', onclick: download }, 'Download CSV')),
    el('div', { class: 'filters', role: 'group', 'aria-label': 'Filter results' }, ...Object.keys(names).map((key) =>
      el('button', { type: 'button', class: `f-${key}`, id: `filter-${key}`, 'aria-pressed': String(filter === key), onclick: () => setFilter(key) },
        el('b', {}, counts[key].toLocaleString('en-IN')), names[key]))),
    companies.length > 1 ? el('div', { class: 'summary' },
      bars('Companies by state', companies.map((r) => r.state)),
      bars('By type', usable.map((r) => r.type))) : null,
    rows.length ? el('table', {},
      el('thead', {}, el('tr', {}, ...['Line', 'Number', 'Result', 'Kind', 'Listing', 'State', 'Year', 'Type'].map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, ...rows.slice(0, shown).map(row))) : el('p', { class: 'empty' }, 'No numbers in this group.'),
    rows.length > shown ? el('button', { type: 'button', class: 'quiet more', onclick: showMore }, `Show ${Math.min(PAGE_SIZE, rows.length - shown)} more of ${(rows.length - shown).toLocaleString('en-IN')}`) : null,
  ];
}

function drawExample() {
  return [
    el('h2', {}, 'How to read a CIN'),
    el('p', { class: 'sentence' }, 'Every company number is six facts joined together. This is the CIN of Reliance Industries.'),
    parts(check(EXAMPLES.one)),
    el('p', { class: 'sentence' }, 'An LLPIN, such as AAA-1234, is only a serial number. It does not contain a state, year or listing status.'),
  ];
}

function draw() {
  const content = results.length > 1 ? drawList() : results.length === 1 ? drawSingle(results[0]) : drawExample();
  output.replaceChildren(...content.filter(Boolean));
}

function setFilter(key) {
  filter = key;
  shown = PAGE_SIZE;
  draw();
  $(`filter-${key}`).focus();
}

function showMore() {
  shown += PAGE_SIZE;
  draw();
  output.focus({ preventScroll: true });
}

function download() {
  // The first character tells Excel the file is UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(results)], { type: 'text/csv' }));
  el('a', { href: url, download: 'cin-check.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function run({ keepView = false } = {}) {
  results = checkList(input.value);
  if (!keepView) {
    filter = 'all';
    shown = PAGE_SIZE;
  }
  $('clear').hidden = !input.value;
  $('hint').textContent = '';
  $('count').textContent = results.length ? `${many(results.length, 'number')} entered` : 'Nothing you paste leaves your browser.';
  if (results.length === 1) $('announce').textContent = `${STATUS[results[0].status]}.`;
  if (results.length > 1) $('announce').textContent = `${results.length} checked, ${results.filter((r) => r.status === 'invalid').length} not valid.`;
  draw();
}

let timer;
input.addEventListener('input', (event) => {
  clearTimeout(timer);
  $('clear').hidden = !input.value;
  // Check pasted text at once. While typing, only refresh results already on screen.
  if (event.inputType === 'insertFromPaste' || !input.value.trim()) run();
  else if (results.length) timer = setTimeout(run, 400);
});

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(timer);
  run();
  if (!results.length) {
    $('hint').textContent = 'Paste or type at least one CIN or LLPIN first.';
    input.focus();
  } else output.scrollIntoView({ block: 'nearest' });
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) $('form').requestSubmit();
});

$('clear').addEventListener('click', () => {
  input.value = '';
  run();
  input.focus();
});

for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => {
    input.value = EXAMPLES[button.dataset.example];
    run();
  });
}

run();
