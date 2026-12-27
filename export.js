import { VERSION } from './engine.js';

/** Quote a CSV cell and stop text from running as a spreadsheet formula. */
export function cell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
}
const COLUMNS = ['dataset_id','file','kind','line','station_id','station_name','river','latitude_raw','longitude_raw','date_raw','date','parameter','value_raw','value_numeric','unit','method'];
const RESTRICTED = ['station_name','latitude_raw','longitude_raw','value_raw','value_numeric'];
const allowed = datasets => new Set(datasets.filter(d => d.source.redistribute).map(d => d.id));

export function toCsv({ observations }, datasets) {
  const open = allowed(datasets);
  const rows = observations.map(o => [...COLUMNS.map(c => !open.has(o.dataset_id) && RESTRICTED.includes(c) ? '[withheld: licence]' : o[c]),
    o.match_ids.length ? 'paired' : 'unmatched', o.match_ids.join(' '), o.paired_with.join('; '), o.flags.join(' ')]);
  return [[...COLUMNS, 'pairing_status', 'match_ids', 'paired_with', 'quality_flags'], ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const LIMITS = ['A shared date or date window does not mean the same moment.', 'River connectivity, dams, transfers and coordinate datum are not verified.',
  'No units are converted and no values are interpolated.', 'No blocking issue is not proof of scientific compatibility.',
  'Text that could run as a spreadsheet formula is prefixed with an apostrophe in the CSV.'];

export function toManifest(result, datasets, events, project) {
  const open = allowed(datasets);
  const safe = s => open.has(s.dataset_id) ? s : { ...s, name: '[withheld]', lat: null, lon: null };
  return JSON.stringify({ application: 'TerraTrace', version: VERSION, generated_at: new Date().toISOString(), project, sources: datasets,
    rules: { pairing: `approved station pairs, dates within ${result.rule.windowDays} days`, conversions: 'none', interpolation: 'none', dates: 'order chosen per dataset in its mapping',
      missing_markers: ['', 'NA', 'N/A', '#N/A', 'NULL'], candidate_radius_km: 5 },
    history: events, candidates: result.candidates.map(c => ({ ...c, a: safe(c.a), b: safe(c.b) })), findings: result.findings, counts: result.counts, limitations: LIMITS }, null, 2);
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const table = (head, rows) => `<table border="1" cellpadding="6"><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
export function toReport(result, datasets, project) {
  const { counts } = result;
  return `<!doctype html><meta charset="utf-8"><title>TerraTrace quality report</title><h1>Quality report: ${esc(project.name)}</h1>
<p>Generated ${esc(new Date().toISOString())}, TerraTrace ${VERSION}</p>
<h2>Sources</h2>${table(['File', 'Organisation', 'Licence or terms', 'SHA-256'], datasets.map(d => [d.filename, d.source.organisation, d.source.licence, d.sha256]))}
<h2>Counts</h2>${table(['Item', 'Count'], [['Observations', counts.observations], ['Paired', counts.paired], ['Unmatched', counts.unmatched], ['Malformed rows excluded', counts.rejectedRows], ...Object.entries(counts.flags)])}
<h2>Station relationships</h2>${table(['Match', 'Stations', 'Status', 'Shared dates', 'Issues', 'Decision', 'Reason'], result.findings.map((f, i) => [f.match, f.stations, f.status, f.sharedDates, f.checks.filter(k => k.level !== 'ok').map(k => `${k.name}: ${k.note}`).join('; '), result.candidates[i].decision || 'none', result.candidates[i].rationale]))}
<h2>Quality findings</h2>${table(['Finding', 'Records', 'Researcher note'], result.issues.map(i => [i.code, i.count, i.note]))}<h2>Limitations</h2><ul>${LIMITS.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
}
