// CSV: turns results into a file that opens in Excel or Google Sheets.
// Flow: "Download CSV" button -> download() in app.js -> toCsv() here -> file is saved.
// The wording for each status in the file. Used by: toCsv().
const LABELS = { valid: 'Valid format', warning: 'Valid format, check details', invalid: 'Not valid' };

// Prepares one value for the file.
// Adds quotes where needed and stops pasted text such as "=SUM(...)" running as a formula.
// Used by: toCsv(), for every cell.
function cell(value) {
  let text = String(value ?? '');
  // Stop spreadsheets running pasted text as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// Builds the whole file: one heading row, then one row for each different number.
// Repeated numbers list their lines (the first 100) and how many times they were entered.
// Takes the results from checkList(). Used by: download() in app.js.
export function toCsv(results) {
  const rows = results.map((r) => [
    r.copies.map((c) => c.line).slice(0, 100).join(', '), r.copies.length, r.raw, r.id, LABELS[r.status], r.kind, r.listing, r.state, r.year, r.type,
    [...r.problems, ...r.warnings].join(' '), r.suggestion,
  ]);
  const head = ['Lines', 'Times entered', 'You entered', 'Read as', 'Result', 'Company or LLP', 'Listing', 'State', 'Year', 'Type', 'Notes', 'Suggested fix'];
  return [head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}
