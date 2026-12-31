const LABELS = { valid: 'Valid format', warning: 'Valid format, check details', invalid: 'Not valid' };

function cell(value) {
  let text = String(value ?? '');
  // Stop spreadsheets running pasted text as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(results) {
  const rows = results.map((r) => [
    r.line, r.raw, r.id, LABELS[r.status], r.kind, r.listing, r.state, r.year, r.type,
    [...r.problems, ...r.warnings].join(' '), r.suggestion,
    r.duplicateOf ? `Same as line ${r.duplicateOf}` : '',
  ]);
  const head = ['Line', 'You entered', 'Read as', 'Result', 'Company or LLP', 'Listing', 'State', 'Year', 'Type', 'Notes', 'Suggested fix', 'Duplicate'];
  return [head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}
