/** RFC 4180 style parser for comma, semicolon or tab files. Values stay as original strings. */
export function parseCsv(text, delimiter = ',') {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const records = [];
  let row = [], field = '', quoted = false, wasQuoted = false, line = 1, start = 1;
  const end = () => {
    row.push(field);
    if (row.length > 1 || row[0] !== '' || wasQuoted) records.push({ line: start, values: row });
    row = []; field = ''; wasQuoted = false;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else { field += c; if (c === '\n') line++; }
    } else if (c === '"' && field === '') quoted = wasQuoted = true;
    else if (c === delimiter) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; end(); line++; start = line; }
    else field += c;
  }
  if (quoted) throw new Error(`Unclosed quote in the record starting on line ${start}`);
  if (field !== '' || row.length || wasQuoted) end();
  return records;
}

/** Finds the delimiter and header row, so files with title lines above the table still load. */
export function readTable(text) {
  const sample = text.slice(0, 20000).split(/\r?\n/).slice(0, 60);
  const score = d => { const n = {}; for (const l of sample) { const c = l.split(d).length; if (c > 1) n[c] = (n[c] || 0) + 1; }
    const [width, hits] = Object.entries(n).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] || [1, 0]; return { d, width: +width, hits }; };
  const best = [',', ';', '\t'].map(score).sort((a, b) => b.hits - a.hits || b.width - a.width)[0];
  const records = parseCsv(text, best.d);
  const at = Math.max(0, records.findIndex(r => r.values.length === best.width));
  if (!records.length) throw new Error('The file is empty');
  const headers = records[at].values.map(h => h.trim());
  return { delimiter: best.d, headerLine: records[at].line, headers, rows: records.slice(at + 1) };
}
