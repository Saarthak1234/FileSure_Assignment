// APP: everything the user sees and clicks. The rules are in checker.js, not here.
//
// Flow:
//   paste, type, Check button or switcher -> run() -> checkList() in checker.js
//                                         -> draw() -> drawExample()  nothing entered
//                                                   -> drawSingle()   one number
//                                                   -> drawList()     two or more
import { check, checkList } from './checker.js?v=3';
import { toCsv } from './csv.js?v=3';

// The choices for rows on each page of the table. Used by: pager().
// There is no limit on how many numbers can be entered. Only the rows on the current
// page are drawn, which keeps very long lists fast.
const PAGE_SIZES = [25, 50, 100, 250];
// The wording on each result's badge. Used by: badge() and run().
const STATUS = {
  valid: 'Valid format',
  warning: 'Valid format, check details',
  invalid: 'Not valid',
};
// The numbers behind the example buttons. Used by: select(). EXAMPLES.one is also used by drawExample().
const EXAMPLES = {
  one: 'L17110MH1973PLC019786',
  llp: 'AAA-1234',
  // Mostly real company numbers from docs/RULES.md, with a few deliberate mistakes.
  list: [
    'L17110MH1973PLC019786', 'U72900KA2010PTC086596', 'AAA-1234', 'L1711OMH1973PLC019786',
    'U47594DC2026PTC472736', 'L01631KA2010PTC096843', 'U74999XX2015PTC001645',
    'U64200DD2021OPC009907', 'l17110 mh 1973 plc 019786', 'U40100DN2012GOI00405',
    'L72300PN1990PLC056696', 'U80900TZ2020PTC033353', 'U28192MR2026PTC473804',
    'U78100ME2026PTC473752', 'U62020UW2026PTC256589', 'U62090WR2026PTC292761',
    'ACA-1656', 'U15490LH2022PTC011306', 'U40108CG2003SGC015822', 'U72200CT2020PTC010423',
    'U27104CT2025PTC017395', 'U15312OR2005PTC008024', 'U22209OD2023PTC042377',
    'U74999UR2015PTC001645', 'U26515UT2023PTC015618', 'L85195TG1984PLC004393',
    'U62090TS2024PTC181234', 'ACL-18O9', 'U40101DN2022PLC005707', 'U40100DN2012GOI000405',
    'U45203OR1962SGC000438', 'U72900KA2021FTC148020', 'U91990WB1914GAP002567',
    'U80300MH1986GAT039148', 'U18204WB2013ULT196730', 'U91990OR2021NPL036045',
    'U72900KA2099PTC119974', 'ACL-1879', 'L74140TG1999PLC032156', 'F01234',
  ].join('\n'),
};

// Page elements used throughout this file. $() finds an element by its id.
const $ = (id) => document.getElementById(id);
// The text box, the results area and the four switcher buttons.
const input = $('input');
const output = $('results');
const TABS = [...document.querySelectorAll('[data-tab]')];
// What the page is showing now. run() updates the results. The buttons change the other two.
// results: from checkList(). page and pageSize: which table rows are visible.
// filter: the active filters, such as { status: 'invalid', state: 'Delhi' }.
// expanded: which ranked lists show every row.
let results = [];
let filter = {};
let expanded = {};
let page = 1;
let pageSize = PAGE_SIZES[0];
// The selected switcher button, and the text last seen under each one. Used by: select().
let tab = 'mine';
const saved = {};

// Builds one page element. Every draw function below uses it.
// Text is always added as plain text, so pasted input can never run as code on the page.
function el(tag, props, ...children) {
  return fill(document.createElement(tag), props, children);
}

// The same as el(), but for chart shapes. Used by: ring().
function svg(tag, props, ...children) {
  return fill(document.createElementNS('http://www.w3.org/2000/svg', tag), props, children);
}

// Adds the properties, click actions and contents to a new element. Used by: el() and svg().
function fill(node, props = {}, children) {
  // Names starting with "on", such as onclick, are actions. The rest are attributes.
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  // Skip empty children, so callers can write: condition && el(...).
  node.append(...children.filter((c) => c !== undefined && c !== null && c !== false));
  return node;
}

// Small display helpers for the draw functions.
// short(): cuts very long entries. many(): "1 number" or "2 numbers". badge(): the status label.
const short = (text, most = 40) => (text.length > most ? `${text.slice(0, most)}…` : text);
const many = (n, word) => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;
const badge = (r) => el('span', { class: `badge ${r.status}` }, STATUS[r.status]);

// Draws the part-by-part breakdown, with wrong parts in red.
// Uses r.parts from checker.js. Used by: drawSingle() and drawExample().
function parts(r) {
  return el('ul', { class: 'parts' }, ...r.parts.map((p) =>
    el('li', { class: p.ok ? undefined : 'wrong' }, el('code', {}, p.text || '–'), el('span', {}, p.label), el('strong', {}, p.meaning))));
}

// Draws "Did you mean ..." with the changed characters highlighted, and a "Use this" button.
// Uses r.suggestion from checker.js. The button calls applyFix().
// Used by: drawSingle() for one number and row() for a list.
function suggestion(r) {
  if (!r.suggestion) return null;
  // Compare the suggestion with what was entered, one character at a time.
  // offset allows for the hyphen in an LLPIN, which the entered number has lost.
  const plain = r.suggestion.replace('-', '');
  const offset = r.suggestion.length - plain.length;
  const letters = [...r.suggestion].map((c, i) => {
    const before = r.id[offset && i > 3 ? i - offset : i];
    return c === '-' || c === before ? c : el('mark', {}, c);
  });
  return el('div', { class: 'fix' }, 'Did you mean', el('code', {}, ...letters), el('button', { type: 'button', onclick: () => applyFix(r) }, 'Use this'));
}

// Runs only when the user clicks "Use this". Nothing is ever corrected without that click.
// Replaces every copy of that entry in the box, using the positions saved by split(), then
// checks again. Works from the first copy to the last and joins the pieces.
function applyFix(r) {
  // Keep the text between copies as it is, and swap only the copies themselves.
  const pieces = [];
  let at = 0;
  for (const copy of r.copies) {
    pieces.push(input.value.slice(at, copy.start), r.suggestion);
    at = copy.start + copy.raw.length;
  }
  input.value = pieces.join('') + input.value.slice(at);
  // Check again, and move the keyboard to the results without scrolling.
  run({ keepView: true });
  output.focus({ preventScroll: true });
  $('announce').textContent = `Changed to ${r.suggestion}.`;
}

// Says where else a repeated number was entered, such as "Also on lines 9 and 12".
// Gives only the count when there are many, or when the repeats are on the same line.
// Returns nothing for a number entered once. Used by: drawSingle() and row().
function repeated(r) {
  // The lines this number was entered on. The first is already in the Line column.
  const [first, ...others] = r.copies.map((c) => c.line);
  if (!others.length) return null;
  const separate = new Set([first, ...others]).size === r.copies.length;
  if (others.length > 3 || !separate) return `Entered ${r.copies.length.toLocaleString('en-IN')} times`;
  // Write the lines as a sentence, such as "3, 5 and 9".
  const last = others.pop();
  return others.length ? `Also on lines ${others.join(', ')} and ${last}` : `Also on line ${last}`;
}

// Writes the plain-English summary of a valid number. Used by: drawSingle().
function sentence(r) {
  // A number that is not valid has no facts to describe.
  if (r.status === 'invalid') return null;
  if (r.kind === 'LLP') return 'This is a limited liability partnership (LLP). An LLPIN does not contain a state, year or listing status.';
  // Mention the registrar office only when the code names one.
  const office = r.office ? ` (${r.office} office)` : '';
  return `${r.listing} company, ${r.type.charAt(0).toLowerCase()}${r.type.slice(1)}, incorporated in ${r.year} and registered in ${r.state}${office}.`;
}

// VIEW 1: the result for one number, with its summary, problems, suggestion and breakdown.
// Used by: draw(), when there is one number, even if it was entered several times.
function drawSingle(r) {
  const text = sentence(r);
  return [
    // The number and its status badge, then the summary and any repeats.
    el('div', { class: 'single-head' }, el('h2', { class: 'id-title' }, short(r.id || r.raw)), badge(r)),
    text && el('p', { class: 'sentence' }, text),
    r.copies.length > 1 && el('p', { class: 'dup' }, `${repeated(r)}, shown once.`),
    // Every problem and warning, then the suggestion and the breakdown.
    (r.problems.length || r.warnings.length) ? el('ul', { class: 'notes' },
      ...r.problems.map((p) => el('li', { class: 'bad' }, p)),
      ...r.warnings.map((w) => el('li', { class: 'caution' }, w))) : null,
    suggestion(r),
    r.parts.length ? parts(r) : null,
  ];
}

// Shows a number with small gaps between its parts, so 21 characters are easy to read.
// Parts with a mistake are red. The gaps are only visual: copying gives the plain number.
// A valid LLPIN keeps its hyphen instead, and long unreadable text is cut short.
// Used by: row().
function spaced(r) {
  // Without a full breakdown, show the number as plain text.
  const whole = r.parts.map((p) => p.text).join('');
  if (whole !== r.id) return el('span', { class: 'id' }, short(r.id || r.raw, 22));
  return el('span', { class: 'id' }, ...r.parts.map((p) => el('span', { class: p.ok ? undefined : 'wrong' }, p.text)));
}

// Draws one entry of the results table. On phones, styles.css turns each one into a card.
// Not valid: the problems and any suggestion take the place of the details.
// Check details: the usual details, with the reason on its own line below.
// Valid LLPIN: one short note replaces listing, state and year, which it does not contain.
// Used by: drawList(), once for each visible result.
function row(r) {
  // The first three cells are the same for every result.
  const group = GROUPS.find((g) => g.key === r.status);
  const cells = [
    el('td', { class: 'line-no' }, String(r.line)),
    el('td', { class: 'number' }, spaced(r), r.copies.length > 1 && el('span', { class: 'dup' }, repeated(r))),
    el('td', { class: 'result' }, el('i', { class: `s-${r.status}`, 'aria-hidden': 'true' }, group.symbol), group.name),
  ];
  // Not valid: one wide cell with the reasons. Otherwise: a cell for each fact.
  if (r.status === 'invalid') {
    cells.push(el('td', { colspan: 5, class: 'reason' }, ...r.problems.map((p) => el('p', {}, p)), suggestion(r)));
  } else {
    cells.push(el('td', { class: 'fact' }, r.kind), el('td', { class: 'fact main-fact' }, r.type));
    if (r.kind === 'LLP') cells.push(el('td', { colspan: 3, class: 'none' }, 'No listing, state or year in an LLPIN'));
    else cells.push(...[r.listing, r.state, r.year].map((value) => el('td', { class: 'fact' }, String(value))));
  }
  // Warnings go on a second line, under the facts.
  const note = r.warnings.length > 0 && el('tr', { class: 'note' },
    el('td', { colspan: 3 }), el('td', { colspan: 5 }, ...r.warnings.map((w) => el('p', {}, w))));
  return el('tbody', { class: `row-${r.status}` }, el('tr', {}, ...cells), note);
}

// The three result groups, in order of importance: what needs fixing comes first.
// The colours are --ring-... in styles.css. Used by: ring(), statusList() and row().
const GROUPS = [
  { key: 'invalid', symbol: '×', name: 'Not valid', about: 'Breaks a rule. The table says which one.' },
  { key: 'warning', symbol: '!', name: 'Check details', about: 'Valid format, but something looks odd.' },
  { key: 'valid', symbol: '✓', name: 'Valid format', about: 'Follows every rule.' },
];

// Draws the ring chart: the total in the middle, and one slice for each group in GROUPS.
// Clicking a slice filters the table. Keyboard users do the same with statusList().
// Used by: drawList().
function ring(counts) {
  // The circle's size, and its length all the way around, which the slices share.
  const radius = 84;
  const around = 2 * Math.PI * radius;
  // Only groups with results get a slice. The gap separates slices when there are several.
  const used = GROUPS.filter((g) => counts[g.key]);
  const gap = used.length > 1 ? 4 : 0;
  // Every group gets a slice wide enough to see, even 1 in 3,000. The biggest gives up the space.
  const sizes = used.map((g) => Math.max((counts[g.key] / results.length) * around, 14));
  sizes[sizes.indexOf(Math.max(...sizes))] -= sizes.reduce((sum, n) => sum + n, 0) - around;
  // Draw each slice as a dash on the circle, starting where the last one ended.
  let start = 0;
  const slices = used.map((g, i) => {
    const length = sizes[i] - gap;
    const slice = svg('circle', {
      class: `slice s-${g.key}${filter.status && filter.status !== g.key ? ' faded' : ''}`,
      cx: 100, cy: 100, r: radius,
      'stroke-dasharray': `${length} ${around - length}`,
      'stroke-dashoffset': -start,
      onclick: () => setFilter('status', g.key),
    }, svg('title', {}, `${g.name}: ${counts[g.key]} of ${results.length}`));
    start += sizes[i];
    return slice;
  });
  // The slices, with the total in the middle.
  return el('div', { class: 'ring' },
    svg('svg', { viewBox: '0 0 200 200', 'aria-hidden': 'true' }, ...slices),
    el('p', {}, el('b', {}, results.length.toLocaleString('en-IN')), 'checked'));
}

// Rounds a share without hiding a small group: never "0%" or "100%" unless that is exact.
// Used by: statusList().
function percent(share) {
  if (share > 0 && share < 1) return '<1%';
  if (share > 99 && share < 100) return '>99%';
  return `${Math.round(share)}%`;
}

// Draws the list beside the ring: symbol, name, count and share for each group.
// It explains the ring's colours and is also the filter. Used by: drawList().
function statusList(counts) {
  // One button for each group. Empty groups are switched off.
  return el('div', { class: 'groups', role: 'group', 'aria-label': 'Filter by result' }, ...GROUPS.map((g) => {
    const share = (counts[g.key] / results.length) * 100;
    return el('button', {
      type: 'button', 'data-filter': `status:${g.key}`, disabled: !counts[g.key],
      'aria-pressed': String(filter.status === g.key), onclick: () => setFilter('status', g.key),
    },
    el('i', { class: `s-${g.key}`, 'aria-hidden': 'true' }, g.symbol),
    el('span', { class: 'group-name' }, el('strong', {}, g.name), el('small', {}, g.about)),
    el('b', {}, counts[g.key].toLocaleString('en-IN')),
    el('small', { class: 'share' }, percent(share)));
  }));
}

// Draws one ranked list, biggest first. The bar under each name shows its size, and
// clicking a row filters the table to it. Shows five rows until "Show all" is clicked.
// field: 'state' or 'type', the result field to count. Used by: drawList().
function ranking(title, field, items) {
  // Count how many results have each value, then sort the biggest first.
  const counts = new Map();
  for (const r of items) counts.set(r[field], (counts.get(r[field]) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  // Show five until the user asks for all.
  const visible = expanded[field] ? sorted : sorted.slice(0, 5);
  // The heading, one button for each value, and "Show all" if there are more than five.
  // --size is the bar's length compared with the biggest.
  return el('section', { class: 'ranking' },
    el('h3', {}, title),
    ...visible.map(([name, n]) => el('button', {
      type: 'button', 'data-filter': `${field}:${name}`, 'aria-pressed': String(filter[field] === name),
      style: `--size:${n / sorted[0][1]}`, onclick: () => setFilter(field, name),
    }, el('span', {}, name), el('b', {}, n.toLocaleString('en-IN')))),
    sorted.length > 5 && el('button', {
      type: 'button', class: 'quiet', 'data-filter': `${field}-all`,
      onclick: () => { expanded[field] = !expanded[field]; draw(); refocus(`${field}-all`); },
    }, expanded[field] ? 'Show fewer' : `Show all ${sorted.length}`));
}

// VIEW 2: the dashboard for a list, in order of importance:
// the main finding and ring, then states and types, then the table with its filters.
// Used by: draw(), when there are two or more different numbers. All counts ignore repeats.
function drawList() {
  // Count each status for the ring and the list beside it.
  const counts = { valid: 0, warning: 0, invalid: 0 };
  for (const r of results) counts[r.status]++;
  // Only readable numbers have a type, and only companies have a state.
  const usable = results.filter((r) => r.status !== 'invalid');
  const companies = usable.filter((r) => r.kind === 'Company');
  const repeats = entered() - results.length;
  // The rows that match the filters, and where the current page starts.
  const rows = matching();
  page = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize))); // fewer rows after a fix or filter
  const first = (page - 1) * pageSize;
  // The main heading says the most important thing: errors first, then warnings, then all good.
  const active = Object.entries(filter);
  const total = results.length;
  const finding = counts.invalid ? `${counts.invalid === total ? `All ${total.toLocaleString('en-IN')}` : `${counts.invalid.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')}`} numbers ${counts.invalid === 1 ? 'needs' : 'need'} fixing`
    : counts.warning ? `No errors, but ${counts.warning.toLocaleString('en-IN')} to double-check`
      : `All ${total.toLocaleString('en-IN')} numbers have a valid format`;

  return [
    // PART 1: the ring chart, the main finding and the result groups.
    el('section', { class: 'overview' },
      ring(counts),
      el('div', {},
        el('h2', {}, finding),
        repeats > 0 && el('p', {}, `${many(repeats, 'duplicate')} removed. Each number is counted and shown once.`),
        statusList(counts))),
    // PART 2: states and types, shown when there are at least two readable numbers.
    usable.length > 1 ? el('div', { class: 'rankings' },
      companies.length > 0 && ranking('Where companies are registered', 'state', companies),
      ranking('Types of company and LLP', 'type', usable)) : null,
    // PART 3: the table heading, the active filters and the download button.
    el('div', { class: 'table-head' },
      el('h3', {}, active.length ? `Showing ${rows.length.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')}` : `All ${many(total, 'number')}`),
      ...active.map(([field, value]) => {
        const name = field === 'status' ? GROUPS.find((g) => g.key === value).name : value;
        return el('button', { type: 'button', class: 'chip', 'aria-label': `Remove filter ${name}`, onclick: () => setFilter(field, value) }, `${name} ×`);
      }),
      rows.length > 0 && el('button', { type: 'button', class: 'download', onclick: download }, active.length ? `Download these ${rows.length.toLocaleString('en-IN')}` : 'Download CSV')),
    // PART 4: the table, with only the current page of rows, then the page controls.
    rows.length ? el('table', {},
      el('thead', {}, el('tr', {}, ...['Line', 'Number', 'Result', 'Kind', 'Type', 'Listing', 'State', 'Year'].map((h) => el('th', { scope: 'col' }, h)))),
      ...rows.slice(first, first + pageSize).map(row)) : el('p', { class: 'empty' }, 'No numbers match these filters. Remove one to see more.'),
    rows.length > PAGE_SIZES[0] ? pager(rows.length) : null,
  ];
}

// Draws the controls under the table: which rows are showing, rows per page, and the pages.
// Long lists show the first, last and nearby pages, such as 1 ... 5 6 7 ... 120.
// Phones hide the page numbers and show "Page 6 of 120" instead (see styles.css).
// count: how many rows match the filters. Used by: drawList().
function pager(count) {
  // How many pages there are, and the first row on this one.
  const pages = Math.ceil(count / pageSize);
  const number = (n) => n.toLocaleString('en-IN');
  const from = (page - 1) * pageSize + 1;
  // The page numbers to show. Dots fill any gap between them.
  const near = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages);
  const numbers = near.flatMap((n, i) => [
    i > 0 && n - near[i - 1] > 1 && el('span', { class: 'dots' }, '…'),
    el('button', {
      type: 'button', class: 'page', 'data-filter': `page:${n}`, 'aria-label': `Page ${n}`,
      'aria-current': n === page && 'page', onclick: () => goTo(n, `page:${n}`),
    }, number(n)),
  ]);
  // The "Rows per page" menu. Changing it keeps the first visible row in view.
  const sizes = el('select', {
    id: 'page-size', onchange: (event) => { pageSize = Number(event.target.value); goTo(Math.ceil(from / pageSize), 'page-size'); }, 'data-filter': 'page-size',
  }, ...PAGE_SIZES.map((n) => el('option', { value: n, selected: n === pageSize }, String(n))));

  // Put together: the row range, the menu, then Previous, the pages and Next.
  return el('div', { class: 'pager' },
    el('p', {}, `${number(from)} to ${number(Math.min(from + pageSize - 1, count))} of ${number(count)}`),
    el('label', {}, 'Rows per page', sizes),
    pages > 1 && el('nav', { 'aria-label': 'Table pages' },
      el('button', { type: 'button', 'data-filter': 'page-back', disabled: page === 1, onclick: () => goTo(page - 1, 'page-back') }, 'Previous'),
      ...numbers,
      el('span', { class: 'page-of' }, `Page ${number(page)} of ${number(pages)}`),
      el('button', { type: 'button', 'data-filter': 'page-next', disabled: page === pages, onclick: () => goTo(page + 1, 'page-next') }, 'Next')));
}

// Runs when the user changes page or rows per page. Shows that page from its first row.
// button: the control that was used, so the keyboard stays on it. Used by: pager().
function goTo(next, button) {
  page = next;
  draw();
  refocus(button);
  output.querySelector('.table-head').scrollIntoView({ block: 'start' });
  $('announce').textContent = `Page ${page} of ${Math.ceil(matching().length / pageSize)}.`;
}

// How many numbers are in the box, counting repeats. Used by: drawList() and run().
function entered() {
  return results.reduce((sum, r) => sum + r.copies.length, 0);
}

// The results that match every active filter. Used by: drawList(), setFilter(), goTo() and download().
function matching() {
  return results.filter((r) => Object.entries(filter).every(([field, value]) => r[field] === value));
}

// VIEW 3: the "How to read a CIN" guide, shown before anything is entered.
// Used by: draw(), when there are no results.
function drawExample() {
  return [
    el('h2', {}, 'How to read a CIN'),
    el('p', { class: 'sentence' }, 'Every company number is six facts joined together. This is the CIN of Reliance Industries.'),
    parts(check(EXAMPLES.one)),
    el('p', { class: 'sentence' }, 'An LLPIN, such as AAA-1234, is only a serial number. It does not contain a state, year or listing status.'),
  ];
}

// Picks the right view for the current results and puts it on the page.
// Used by: run(), setFilter() and goTo(), after anything changes.
function draw() {
  // Two or more numbers: dashboard. One: single result. None: the guide.
  const content = results.length > 1 ? drawList() : results.length === 1 ? drawSingle(results[0]) : drawExample();
  output.replaceChildren(...content.filter(Boolean));
}

// Runs when the user clicks a slice, a result group, a state, a type or a filter to remove.
// Clicking an active filter again removes it. Different kinds combine, such as
// "Karnataka" with "Private limited". A second choice of the same kind replaces the first.
function setFilter(field, value) {
  // The same filter again removes it.
  if (filter[field] === value) delete filter[field];
  else {
    // Numbers that are not valid have no state or type, so those filters cannot combine.
    if (value === 'invalid') filter = {};
    else if (field !== 'status' && filter.status === 'invalid') delete filter.status;
    filter[field] = value;
  }
  // Start from the first page of the new results, and redraw.
  page = 1;
  draw();
  refocus(`${field}:${value}`);
  $('announce').textContent = `Showing ${matching().length} of ${results.length}.`;
}

// Keeps the keyboard on the same button after draw() rebuilds the page.
// A button that is now switched off cannot hold it, so the results area takes it.
// Used by: setFilter(), goTo() and the "Show all" button in ranking().
function refocus(name) {
  // Find the new copy of the button that was used.
  const target = [...output.querySelectorAll('[data-filter]')].find((b) => b.dataset.filter === name);
  (target && !target.disabled ? target : output).focus({ preventScroll: true });
}

// Runs when the user clicks "Download CSV". Gets the file text from toCsv() in csv.js.
// Saves only what the filters show, or everything when there are none.
// The file is made in the browser and is not sent anywhere.
function download() {
  // The first character tells Excel the file is UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(matching())], { type: 'text/csv' }));
  // Click a temporary link to save the file, then free the memory.
  el('a', { href: url, download: 'cin-check.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Runs when the user clicks a button above the box: "My numbers" or one of the examples.
// Saves the current text first, so looking at an example never loses a pasted list.
// Then it slides the highlight across, shows the new text and calls run().
function select(key) {
  // Nothing to do if this button is already selected.
  if (key === tab && input.value.trim()) return;
  // Keep the current text, then show the text for the chosen button.
  saved[tab] = input.value;
  tab = key;
  input.value = saved[key]?.trim() ? saved[key] : EXAMPLES[key] ?? '';
  input.setSelectionRange(0, 0); // start at the first line, not the last
  // Slide the highlight, and mark the selected button for screen readers.
  $('tabs').style.setProperty('--tab', TABS.findIndex((b) => b.dataset.tab === key));
  for (const b of TABS) b.setAttribute('aria-pressed', String(b.dataset.tab === key));
  run();
  // Show the first line, then fade the new text and results in.
  input.scrollTop = 0;
  for (const node of [input, output]) {
    node.classList.remove('fade');
    void node.offsetWidth; // makes the browser restart the fade
    node.classList.add('fade');
  }
}

// Makes the box taller as lines are added, from 4 up to 10 lines. After that it scrolls.
// Used by: run() and the typing action below.
function fitBox() {
  const lines = input.value.split('\n', 10).length;
  input.style.setProperty('--rows', Math.max(4, lines));
}

// THE CENTRE OF THE PAGE: reads the box, checks it with checkList(), then calls draw().
// Also updates the "10 numbers entered" text and tells screen readers the outcome.
// keepView: keeps the current filter and page, so using a suggestion does not reset the list.
// Used by: every action below, and by applyFix().
function run({ keepView = false } = {}) {
  // Check everything in the box.
  results = checkList(input.value);
  fitBox();
  // New text starts fresh, without old filters or page numbers.
  if (!keepView) {
    filter = {};
    expanded = {};
    page = 1;
  }
  // Update the small texts: the Clear button, the hint, the count and the spoken summary.
  $('clear').hidden = !input.value;
  $('hint').textContent = '';
  $('count').textContent = results.length ? `${many(entered(), 'number')} entered` : 'Nothing you paste leaves your browser.';
  if (results.length === 1) $('announce').textContent = `${STATUS[results[0].status]}.`;
  if (results.length > 1) $('announce').textContent = `${results.length} checked, ${results.filter((r) => r.status === 'invalid').length} not valid.`;
  // Finally, show the results.
  draw();
}

// ACTION: the text in the box changed. Pasting checks at once.
// Typing waits for a short pause, and only updates results that are already showing.
let timer;
input.addEventListener('input', (event) => {
  clearTimeout(timer);
  fitBox();
  $('clear').hidden = !input.value;
  // Check pasted text at once. While typing, only refresh results already on screen.
  if (event.inputType === 'insertFromPaste' || !input.value.trim()) run();
  else if (results.length) timer = setTimeout(run, 400);
});

// ACTION: the Check button. If the box is empty, asks the user to enter something.
$('form').addEventListener('submit', (event) => {
  // Stop the browser reloading the page, and check at once.
  event.preventDefault();
  clearTimeout(timer);
  run();
  // Nothing entered: say what to do. Otherwise bring the results into view.
  if (!results.length) {
    $('hint').textContent = 'Paste or type at least one CIN or LLPIN first.';
    input.focus();
  } else output.scrollIntoView({ block: 'nearest' });
});

// ACTION: Ctrl+Enter or Cmd+Enter does the same as the Check button.
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) $('form').requestSubmit();
});

// ACTION: the Clear button. Empties the box and shows the guide again.
$('clear').addEventListener('click', () => {
  input.value = '';
  run();
  input.focus();
});

// Opens or closes the "?" summary beside the title. Used by: the help actions below.
function showHelp(open) {
  $('help-text').hidden = !open;
  $('help-button').setAttribute('aria-expanded', String(open));
}

// ACTION: the "?" summary. A mouse opens it by hovering and closes it by leaving.
// Phones have no hover, so a tap opens or closes it. So does Enter on a keyboard.
let hovering = false;
const help = $('help');
help.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse') showHelp(hovering = true);
});
help.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse') showHelp(hovering = false);
});
// A click while hovering keeps it open, so it does not vanish under the mouse.
$('help-button').addEventListener('click', () => showHelp(hovering || $('help-text').hidden));
// Escape, a tap elsewhere or moving on with the keyboard closes it.
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') showHelp(false); });
document.addEventListener('pointerdown', (event) => { if (!help.contains(event.target)) showHelp(false); });
$('help-button').addEventListener('blur', () => { if (!hovering) showHelp(false); });

// ACTION: the switcher buttons above the box.
for (const button of TABS) button.addEventListener('click', () => select(button.dataset.tab));

// START: the first run when the page opens. The box is normally empty, so this shows the guide.
run();
