const $ = (s, n = document) => n.querySelector(s), $$ = (s, n = document) => [...n.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const PAGES = { overview: 'Dashboard', projects: 'Projects', data: 'Datasets', mapping: 'Column mapping', stations: 'Reconciliation', compatibility: 'Compatibility', observations: 'Observations', quality: 'Quality check', provenance: 'Reports and exports', help: 'Help and support' };
const PATHS = {
  overview: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z', projects: 'M3 6a2 2 0 012-2h4l2 3h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z', data: 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0zM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0', mapping: 'M6 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM18 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM6 8v6a4 4 0 004 4h5M14 5h4v7', stations: 'M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6zM8 21h8', compatibility: 'M9 15l6-6M8 11l-3 3a4 4 0 005 5l3-3M11 8l3-3a4 4 0 015 5l-3 3', observations: 'M3 4h18v16H3zM3 10h18M3 15h18M9 10v10', quality: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12l3 3 5-6', provenance: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 115 0c0 2-2.5 2-2.5 4M12 17h.01', upload: 'M12 16V4M7 9l5-5 5 5M4 20h16', pin: 'M12 22s7-7 7-13a7 7 0 10-14 0c0 6 7 13 7 13zM12 11a2 2 0 100-4 2 2 0 000 4z', bell: 'M6 9a6 6 0 0112 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21h4' };
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
let projects = [], leaflet;
const WORDS = { no_blocking_issue: 'No blocking issue', needs_review: 'Needs review', incompatible: 'Incompatible', approve: 'Approved', reject: 'Rejected', defer: 'Deferred' };
const nice = s => WORDS[s] || s.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
const badge = (s, label) => `<span class="badge ${s}">${esc(label || nice(s))}</span>`;
let P, page = location.hash.slice(1) || 'overview', filter = { search: '', status: '', page: 0 };

async function call(path, options = {}) {
  const res = await fetch('/api/projects' + path, options), data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
let timer;
function toast(text, bad) { const t = $('#toast'); t.textContent = text; t.className = bad ? 'show bad' : 'show'; clearTimeout(timer); timer = setTimeout(() => t.className = '', 4500); }
const guard = async fn => { try { await fn(); } catch (e) { toast(e.message, true); } };
const post = async (kind, payload, done) => { await call(`/${P.id}/events`, { method: 'POST', body: JSON.stringify({ kind, payload }) }); await refresh(); toast(done); };
async function refresh(id = P?.id) {
  const list = projects = await call('');
  if (!list.length) return newProject(true);
  id = list.some(x => x.id === id) ? id : list[0].id;
  $('#projects').innerHTML = list.map(x => `<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  P = await call('/' + id);
  try { localStorage.setItem('tt', id); } catch {}
  await render();
}
function newProject(first) {
  const d = $('#dialog');
  d.innerHTML = `<form><h2>${first ? 'Start your first project' : 'New project'}</h2><label>Project name<input name="name" required value="uMngeni U20 reconciliation"></label><label>Research question<textarea name="description" rows="3" placeholder="Which water-quality samples can be related to flow records?"></textarea></label><div class="row"><button>Create project</button>${first ? '' : '<button type="button" class="ghost" data-close>Cancel</button>'}</div></form>`;
  if (!d.open) d.showModal();
  $('form', d).onsubmit = e => { e.preventDefault(); guard(async () => { const { id } = await call('', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); d.close(); page = 'overview'; await refresh(id); }); };
}
const head = (title, text, extra = '') => `<header><div><h1>${title}</h1><p>${text}</p></div><div class="row">${extra}</div></header>`;
const empty = (text, to, label) => `<section class="empty"><p>${text}</p><a class="btn" href="#${to}">${label}</a></section>`;
const table = (cols, rows) => `<div class="scroll"><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

function chart(points, label) {
  const sorted = [...points].sort((a, b) => a[0].localeCompare(b[0])), ys = sorted.map(p => p[1]), min = Math.min(...ys), max = Math.max(...ys);
  const t = sorted.map(p => Date.parse(p[0])), x = v => 8 + 304 * (v - t[0]) / (t.at(-1) - t[0] || 1), y = v => 78 - 66 * (v - min) / (max - min || 1);
  return `<figure><figcaption>${esc(label)}</figcaption><svg viewBox="0 0 320 90" role="img" aria-label="${esc(label)}, ${min} to ${max}">${sorted.map((p, i) => `<circle cx="${x(t[i])}" cy="${y(p[1])}" r="3.5"><title>${p[0]}: ${p[1]}</title></circle>`).join('')}</svg><small>${sorted[0][0]} to ${sorted.at(-1)[0]}. Range ${min} to ${max}. ${sorted.length} points, not joined across gaps.</small></figure>`;
}
const map = () => P.stations.length ? `<section class="mapcard"><div class="between"><h2>${icon('pin')}Station map</h2><small><i class="dot wq"></i>Water quality <i class="dot hy"></i>Hydrology</small></div><div id="map"></div><small>Positions come from your files. Lines show candidate pairs: green approved, amber undecided, red blocked.</small></section>` : '';
function drawMap() {
  leaflet?.remove(); leaflet = null;
  if (!$('#map') || !window.L) return;
  leaflet = L.map('map', { scrollWheelZoom: false });
  const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Imagery &copy; Esri and contributors', maxZoom: 18 }).addTo(leaflet);
  const streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 });
  L.control.layers({ Satellite: satellite, Streets: streets }).addTo(leaflet);
  for (const c of P.candidates) if (c.distance !== null) L.polyline([[c.a.lat, c.a.lon], [c.b.lat, c.b.lon]], { color: c.conflict ? '#ff5a4f' : c.decision === 'approve' ? '#4ade80' : '#fbbf24', weight: 4 }).addTo(leaflet);
  for (const p of P.stations) L.circleMarker([p.lat, p.lon], { radius: p.kind === 'hydrology' ? 7 : 10, color: '#fff', weight: 3, fillOpacity: 1, fillColor: p.kind === 'hydrology' ? '#22c55e' : '#1d8cf8' }).bindTooltip(`${esc(p.id)}<br>${esc(p.name)}`).addTo(leaflet);
  leaflet.fitBounds(P.stations.map(p => [p.lat, p.lon]), { padding: [40, 40], maxZoom: 13 });
}
function bars() {
  if (!P.months.length) return '';
  const data = P.months.slice(-12), max = Math.max(...data.map(([, v]) => v.water_quality + v.hydrology)), w = 520 / data.length;
  return `<section><div class="between"><h2>Data coverage by month</h2><small><i class="dot wq"></i>Water quality <i class="dot hy"></i>Hydrology</small></div><svg viewBox="0 0 540 220" class="bars" role="img" aria-label="Observations per month">${data.map(([m, v], i) => { const a = 180 * v.water_quality / max, b = 180 * v.hydrology / max, x = 10 + i * w; return `<rect class="wq" x="${x + w * .2}" y="${190 - a}" width="${w * .6}" height="${a}" rx="3"><title>${m}: ${v.water_quality}</title></rect><rect class="hy" x="${x + w * .2}" y="${190 - a - b}" width="${w * .6}" height="${b}" rx="3"><title>${m}: ${v.hydrology}</title></rect><text x="${x + w / 2}" y="208">${m.slice(5)}/${m.slice(2, 4)}</text>`; }).join('')}</svg></section>`;
}
const stat = (name, tone, value, label, note) => `<div class="stat ${tone}"><span class="chip">${icon(name)}</span><div><strong>${value}</strong><b>${label}</b><small>${note}</small></div></div>`;

const views = {
  overview() {
    const mapped = P.datasets.filter(d => d.mapping).length, decided = P.candidates.filter(c => c.decision).length, total = P.counts.observations;
    const steps = [['data', 'upload', 'Import', `${P.datasets.length} files`, P.datasets.length >= 2], ['mapping', 'mapping', 'Map', `${mapped} of ${P.datasets.length} mapped`, mapped && mapped === P.datasets.length],
      ['stations', 'stations', 'Reconcile', `${decided} of ${P.candidates.length} decided`, P.candidates.length && decided === P.candidates.length], ['compatibility', 'quality', 'Validate', `${P.counts.paired} paired`, P.counts.paired > 0], ['provenance', 'provenance', 'Export', total ? 'Ready' : 'Waiting', false]];
    const next = steps.find(x => !x[4]) || steps[4], share = total ? Math.round(100 * P.counts.paired / total) : 0;
    return `<div class="hero"><div><h1>Welcome to <em>TerraTrace</em></h1><p>Every data point has a story. Trace its origin. Verify its integrity.</p><div class="row"><a class="btn" href="#${next[0]}">Continue: ${next[2].toLowerCase()}</a>${P.datasets.length ? '' : '<button class="glass" data-sample>Load practice data</button>'}</div></div><span class="pill">${icon('pin')}${esc(P.name)}</span></div>
    <div class="stats">${stat('data', 'blue', P.datasets.length, 'Datasets', `${mapped} mapped`)}${stat('pin', 'green', P.stations.length, 'Stations located', `${P.candidates.length} candidate pairs`)}${stat('compatibility', 'violet', `${share}%`, 'Records paired', `${P.counts.paired} of ${total}`)}${stat('quality', 'teal', P.issues.filter(i => !i.note).length, 'Findings to review', `${P.counts.unmatched} unmatched kept`)}</div>
    <section><h2>Processing pipeline</h2><ol class="trail">${steps.map(x => `<li class="${x[4] ? 'done' : x === next ? 'now' : ''}"><a href="#${x[0]}"><span class="node">${icon(x[1])}</span><b>${x[2]}</b><span>${x[3]}</span></a></li>`).join('')}</ol></section>
    <div class="split">${map() || `<section class="empty"><img src="/img/mark.png" alt="" width="140"><h2>Your stations will appear here</h2><p>Upload files, or load clearly labelled practice data.</p><a class="btn" href="#data">Add datasets</a></section>`}<section><h2>Recent activity</h2>${P.events.length ? timeline(P.events.slice(-4)) : '<p>Actions you confirm are recorded here.</p>'}<a href="#provenance">View full history</a></section></div>
    <div class="split">${bars()}<section><h2>Quick actions</h2><div class="quick"><a href="#data">${icon('upload')}Upload datasets</a><a href="#stations">${icon('stations')}Reconcile stations</a><a href="#quality">${icon('quality')}Quality check</a><a href="#provenance">${icon('provenance')}Export results</a></div></section></div>
    ${P.series.map(x => `<section><h2>Paired observations: ${esc(x.stations)}</h2><div class="grid">${Object.entries(x.groups).map(([k, v]) => chart(v, k)).join('')}</div></section>`).join('')}`;
  },
  projects() {
    return head('Projects', 'Each project keeps its own files, decisions and history.', '<button data-new>New project</button>') + `<section>${table(['Project', 'Datasets', 'Decisions', 'Last updated', ''], projects.map(p => [`<b>${esc(p.name)}</b><br><small>${esc(p.description)}</small>`, p.datasets, p.decisions, new Date(p.updated_at).toLocaleString(), p.id === P.id ? badge('approve', 'Open') : `<button class="ghost" data-open="${p.id}">Open</button>`]))}</section>`;
  },
  help() {
    return head('Help and support', 'From two files to a traceable result.') + `<section class="about"><img src="/img/logo.png" alt="TerraTrace logo" width="360"><ol>${[['data', 'Upload a water-quality file and a hydrology file, with their source and licence.'], ['mapping', 'Check the suggested columns and confirm them.'], ['stations', 'Compare the evidence and approve, reject or defer each station pair.'], ['compatibility', 'Check units, methods, river and time, and set the pairing rule.'], ['observations', 'Trace any record back to its untouched source row.'], ['provenance', 'Export the combined CSV, quality report and manifest.']].map(([k, t]) => `<li><a href="#${k}">${PAGES[k]}</a><br>${t}</li>`).join('')}</ol></section><section><h2>What TerraTrace will not do</h2><p>It never converts units, fills missing values, or treats nearby stations as identical. River connectivity, dams and coordinate datum are not checked for you.</p></section>`;
  },
  data() {
    return head('Datasets', 'Original files are saved unchanged and fingerprinted.', '<button class="ghost" data-sample>Load practice data</button>') +
      `<section><h2>Add a file</h2><form id="upload"><label class="drop">CSV, TSV or TXT, up to 10 MB<input type="file" name="file" accept=".csv,.tsv,.txt" required></label><div class="grid"><label>Data type<select name="kind"><option value="water_quality">Water quality</option><option value="hydrology">Hydrology</option></select></label><label>Organisation<input name="organisation"></label><label>Title, URL or ID<input name="reference"></label><label>Date retrieved<input type="date" name="retrieved"></label><label>Licence or terms<input name="licence"></label></div><label class="check"><input type="checkbox" name="redistribute">The terms allow values and coordinates in exports</label><label class="check"><input type="checkbox" required>I am permitted to use this file</label><button>Upload and inspect</button></form></section>` +
      P.datasets.map(d => `<section><div class="between"><h2>${esc(d.filename)}</h2>${badge(d.mapping ? 'approve' : 'needs_review', d.mapping ? 'Mapped' : 'Needs mapping')}</div><p>${esc(d.source.organisation)}, ${esc(nice(d.source.kind).toLowerCase())}. ${d.report.rowCount} rows, ${d.report.duplicateCount} duplicates, ${d.report.malformedCount} malformed. Header on line ${d.report.headerLine}.</p><small class="hash">SHA-256 ${d.sha256}</small>${table(d.report.columns.map(c => c.name), d.report.preview.map(r => r.map(esc)))}<details><summary>Column profile</summary>${table(['Column', 'Type', 'Missing', 'Below limit'], d.report.columns.map(c => [esc(c.name), c.type, c.missing, c.belowLimit]))}</details></section>`).join('');
  },
  mapping() {
    if (!P.datasets.length) return head('Column mapping', '') + empty('Add a dataset first.', 'data', 'Add dataset');
    return head('Column mapping', 'Choose automatic suggestions or map the source columns yourself. Suggestions are not applied until you confirm.') + P.datasets.map(d => {
      const m = d.mapping || d.suggestion, names = d.report.columns.map(c => c.name);
      const long = !!m.map.value;
      const listId = `columns-${d.id}`;
      const columnInput = (field, value) => `<label>${nice(field)}<input type="text" name="${field}" list="${listId}" autocomplete="off" placeholder="Type or choose an exact CSV column" value="${esc(value || '')}"></label>`;
      const datalist = `<datalist id="${listId}">${names.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>`;
      const measures = names.map(n => {
        const s = m.measures.find(x => x.column === n);
        const type = d.report.columns.find(c => c.name === n).type;
        return type !== 'number' && !s ? '' : `<div class="measure" data-column="${esc(n)}"><label class="check"><input type="checkbox" ${s ? 'checked' : ''}>${esc(n)}</label><input aria-label="Parameter for ${esc(n)}" placeholder="Parameter name" value="${esc(s?.parameter || n)}"><input aria-label="Unit for ${esc(n)}" placeholder="Unit, blank if unknown" value="${esc(s?.unit || '')}"></div>`;
      }).join('');
      return `<section><div class="between"><h2>${esc(d.filename)}</h2>${badge(d.mapping ? 'approve' : 'needs_review', d.mapping ? 'Confirmed' : 'Suggested — not applied')}</div>
      <p class="muted">TerraTrace can suggest column matches from their names. Review them before confirming. You can type a column name, but it must match a header in this file.</p>
      <form data-map="${d.id}" data-layout="${long ? 'long' : 'wide'}" data-suggestion="${esc(JSON.stringify(d.suggestion))}">
        ${datalist}
        <div class="row mapping-actions"><button type="button" class="ghost" data-map-auto>Use automatic suggestions</button><button type="button" class="ghost" data-map-clear>Clear mapping</button></div>
        <div class="grid">${['station_id', 'station_name', 'river', 'latitude', 'longitude', 'date', 'method'].map(f => columnInput(f, m.map[f])).join('')}
          <label>Date order<select name="dateFormat">${[['ymd', 'Year-month-day'], ['dmy', 'Day/month/year'], ['mdy', 'Month/day/year']].map(([v, l]) => `<option value="${v}" ${v === m.dateFormat ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <div class="mapping-layout"><b>How is the measurement data arranged?</b><div class="row">
          <button type="button" class="${long ? '' : 'ghost'}" data-layout-choice="long" aria-pressed="${long}">One value column (long format)</button>
          <button type="button" class="${long ? 'ghost' : ''}" data-layout-choice="wide" aria-pressed="${!long}">Separate measurement columns (wide format)</button>
        </div></div>
        <div data-long-fields ${long ? '' : 'hidden'}><h3>Long-format measurement fields</h3><div class="grid">${['parameter', 'value', 'unit'].map(f => columnInput(f, m.map[f])).join('')}</div></div>
        <div data-wide-fields ${long ? 'hidden' : ''}><h3>Wide-format measurements</h3><p class="muted">Select each numeric column that represents a measurement, then give it a parameter name and unit.</p>${measures || '<p>No numeric columns were detected. Check the source file or use long format.</p>'}</div>
        <button>Confirm mapping</button>
      </form></section>`;
    }).join('');
  },
  stations() {
    if (!P.candidates.length) return head('Station review', '') + empty('Candidates appear once a water-quality file and a hydrology file are mapped, and share an ID, river and name, or lie within 5 km.', 'mapping', 'Check mapping');
    const side = (label, s) => `<div><small>${label}</small><h3>${esc(s.id)}</h3><p>${esc(s.name || 'Name not supplied')}<br>${esc(s.river || 'River not supplied')}<br>${s.lat === null || s.lon === null ? 'No coordinates' : `${s.lat}, ${s.lon}`}<br>${s.count} observations</p></div>`;
    return head('Station reconciliation', 'You decide which stations are related. AI can assess the evidence, but cannot approve a match.') + '<p class="muted">When you run an AI assessment, station metadata and summary statistics are sent to your configured AI provider. Do not use restricted data unless its sharing is permitted.</p>' + map() + P.candidates.map((c, i) => {
      const ai = P.events.findLast(e => e.kind === 'ai_station_assessment' && e.payload.pair === c.pair)?.payload;
      const a = ai?.assessment;
      const aiPanel = ai ? `<div class="ai-result"><div class="between"><b>AI assessment · ${esc(a.assessment.replaceAll('_', ' '))}</b><small>${Math.round(a.confidence * 100)}% assessment confidence</small></div><p>${esc(a.summary)}</p><p>${esc(a.rationale)}</p>${a.supporting_evidence.length ? `<b>Supporting evidence</b><ul>${a.supporting_evidence.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${a.concerns.length ? `<b>Concerns</b><ul>${a.concerns.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${a.missing_information.length ? `<b>Missing information</b><ul>${a.missing_information.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<small>Suggested next step: ${esc(a.researcher_action.replaceAll('_', ' '))}. Model: ${esc(ai.provider_model)}. AI output is advisory, not scientific verification.</small></div>` : '';
      return `<section><div class="between"><h2>M${i + 1}</h2>${badge(c.decision || (c.conflict ? 'incompatible' : 'needs_review'))}</div><div class="compare">${side('Water quality', c.a)}${side('Hydrology', c.b)}</div><ul class="evidence">${c.evidence.map(e => `<li class="${e.tone}"><b>${nice(e.tone)}</b>${esc(e.text)}</li>`).join('')}</ul>${aiPanel}<div class="row"><button type="button" class="ghost" data-ai-assess="${esc(c.pair)}">${ai ? 'Run AI assessment again' : 'Assess with AI'}</button></div><form data-decide="${esc(c.pair)}"><label>Your reason<textarea name="rationale" rows="2" required>${esc(c.rationale)}</textarea></label><div class="row">${c.conflict ? '' : '<button value="approve">Approve match</button>'}<button value="reject" class="ghost">Reject</button><button value="defer" class="ghost">Defer</button></div></form></section>`;
    }).join('');
  },
  compatibility() {
    if (!P.findings.length) return head('Compatibility', '') + empty('There are no station pairs to assess yet.', 'stations', 'Station review');
    return head('Compatibility', 'Each pair is checked separately. No blocking issue is not proof of scientific equivalence.') +
      `<section><h2>Pairing rule</h2><form id="rule" class="grid"><label>Pair observations on<select name="windowDays">${[0, 1, 3, 7].map(n => `<option value="${n}" ${n === P.rule.windowDays ? 'selected' : ''}>${n ? `Dates within ${n} day${n > 1 ? 's' : ''}` : 'The same calendar date'}</option>`).join('')}</select></label><label>Reason, required for a date window<input name="rationale" value="${esc(P.rule.rationale || '')}"></label><button>Apply rule</button></form></section>` +
      P.findings.map(f => `<section><div class="between"><h2>${esc(f.match)}: ${esc(f.stations)}</h2>${badge(f.status)}</div><div class="checks">${f.checks.map(k => `<div class="${k.level}"><b>${k.name}</b><span>${esc(k.note)}</span></div>`).join('')}</div></section>`).join('');
  },
  async observations() {
    if (!P.counts.observations) return head('Observations', '') + empty('Confirm a column mapping to see records.', 'mapping', 'Column mapping');
    const r = await call(`/${P.id}/observations?${new URLSearchParams(filter)}`);
    return head('Observations', `${r.total} records. Select a source line to see the untouched original row.`) +
      `<section><form id="filter" class="row"><input name="search" placeholder="Station, parameter, date or file" value="${esc(filter.search)}"><select name="status"><option value="">All records</option>${['paired', 'unmatched'].map(s => `<option value="${s}" ${filter.status === s ? 'selected' : ''}>${nice(s)}</option>`).join('')}</select><button>Filter</button></form>${table(['Station', 'Date', 'Parameter', 'Value', 'Unit', 'Pairing', 'Flags', 'Source'], r.rows.map(o => [esc(o.station_id), esc(o.date || o.date_raw), esc(o.parameter), esc(o.value_raw), esc(o.unit || 'Not stated'), badge(o.match_ids.length ? 'approve' : 'defer', o.match_ids.join(' ') || 'Unmatched'), esc(o.flags.map(nice).join(', ')), `<button class="link" data-trace="${o.dataset_id}/${o.line}">Line ${o.line}</button>`]))}<div class="row"><button class="ghost" data-page="-1" ${r.page ? '' : 'disabled'}>Previous</button><span>Page ${r.page + 1} of ${Math.max(1, Math.ceil(r.total / 25))}</span><button class="ghost" data-page="1" ${(r.page + 1) * 25 < r.total ? '' : 'disabled'}>Next</button></div></section>`;
  },
  quality() {
    if (!P.issues.length) return head('Data quality', '') + empty('No findings to show. Map a dataset to run the checks.', 'mapping', 'Column mapping');
    const max = Math.max(...P.issues.map(i => i.count));
    return head('Data quality', `Counts of affected observations. ${P.counts.rejectedRows} malformed rows were left out. No overall score is invented.`) + P.issues.map(i => `<section><div class="between"><h2>${nice(i.code)}: ${i.count}</h2>${badge(i.note ? 'approve' : i.severity === 'high' ? 'incompatible' : 'needs_review', i.note ? 'Reviewed' : `${nice(i.severity)} severity`)}</div><div class="bar"><i style="width:${100 * i.count / max}%"></i></div><p>${i.explanation}</p><div class="row">${i.examples.map(e => `<button class="link" data-trace="${e.dataset_id}/${e.line}">${esc(e.file)} line ${e.line}</button>`).join('')}</div><form data-note="${i.code}" class="row"><input name="note" placeholder="Record what you checked" value="${esc(i.note)}" required><button class="ghost">Save note</button></form></section>`).join('');
  },
  provenance() {
    const link = n => `<div class="file"><b>${n}</b><div class="row"><a class="btn" href="/api/projects/${P.id}/export/${n}">Download</a><a class="btn ghost" target="_blank" href="/api/projects/${P.id}/export/${n}?view">Preview</a></div></div>`;
    return head('Provenance and export', 'Every mapping, decision and rule change, in order.') +
      (P.counts.observations ? `<section><h2>Your results</h2><div class="grid">${['combined_observations.csv', 'quality_report.html', 'transformation_manifest.json'].map(link).join('')}</div></section>` : empty('Map a dataset to unlock exports.', 'mapping', 'Column mapping')) +
      `<section><h2>History</h2>${P.events.length ? timeline(P.events) : '<p>Nothing recorded yet.</p>'}</section><button class="link danger" data-delete>Delete this project</button>`;
  }
};
function timeline(events) {
  const text = e => { const p = e.payload, name = P.datasets.find(d => d.id === p.dataset_id)?.filename;
    return e.kind === 'mapping' ? [`Mapping confirmed for ${name}`, [...Object.entries(p.map).map(x => `${x[0]} from ${x[1]}`), ...p.measures.map(m => `${m.parameter} from ${m.column}`)].join(', ')]
      : e.kind === 'station_decision' ? [`${nice(p.decision)}: ${p.stations}`, p.rationale]
      : e.kind === 'pairing_rule' ? [`Pairing window set to ${p.windowDays} days`, p.rationale] : [`Reviewed: ${nice(p.code)}`, p.note]; };
  return `<ol class="timeline">${[...events].reverse().map(e => { const [a, b] = text(e); return `<li><b>${esc(a)}</b><p>${esc(b)}</p><time>${new Date(e.created_at).toLocaleString()}</time></li>`; }).join('')}</ol>`;
}

async function render() {
  if (!views[page]) page = 'overview';
  $('#nav').innerHTML = Object.entries(PAGES).map(([k, v]) => `<a href="#${k}" ${k === page ? 'aria-current="page"' : ''}>${icon(k)}${v}</a>`).join('');
  const todo = [...P.datasets.filter(d => !d.mapping).map(d => ['mapping', `Map ${d.filename}`]), ...P.candidates.filter(c => !c.decision).map(c => ['stations', `Decide ${c.a.id} and ${c.b.id}`]), ...P.issues.filter(i => !i.note).map(i => ['quality', `Review: ${nice(i.code)}`])];
  $('#bell').innerHTML = `<summary aria-label="${todo.length} items to review">${icon('bell')}${todo.length ? `<b>${todo.length}</b>` : ''}</summary><div>${todo.length ? todo.map(([to, t]) => `<a href="#${to}">${esc(t)}</a>`).join('') : '<p>Nothing waiting for review.</p>'}</div>`;
  const html = await views[page]();
  $('#view').innerHTML = html;
  drawMap();
}
addEventListener('hashchange', () => { page = location.hash.slice(1); scrollTo(0, 0); guard(render); });
$('#new').onclick = () => newProject();
$('#search').onsubmit = e => { e.preventDefault(); e.stopPropagation(); filter = { search: e.target.q.value, status: '', page: 0 }; if (page === 'observations') guard(render); else location.hash = 'observations'; };
$('#projects').onchange = e => guard(() => refresh(e.target.value));
function setMappingLayout(form, layout) {
  form.dataset.layout = layout;
  const long = layout === 'long';
  const longFields = $('[data-long-fields]', form), wideFields = $('[data-wide-fields]', form);
  if (longFields) longFields.hidden = !long;
  if (wideFields) wideFields.hidden = long;
  for (const button of $$('[data-layout-choice]', form)) {
    const active = button.dataset.layoutChoice === layout;
    button.classList.toggle('ghost', !active);
    button.setAttribute('aria-pressed', String(active));
  }
  if (!long) {
    for (const field of ['parameter', 'value', 'unit']) {
      const input = form.elements.namedItem(field);
      if (input) input.value = '';
    }
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-new],[data-open],[data-sample],[data-trace],[data-page],[data-delete],[data-close],[data-ai-assess]');
  if (!b) return;
  guard(async () => {
    if (b.dataset.aiAssess) {
      b.disabled = true; b.textContent = 'AI is analysing…';
      try {
        await call(`/${P.id}/ai-assessments`, { method: 'POST', body: JSON.stringify({ pair: b.dataset.aiAssess }) });
        await refresh(P.id); page = 'stations'; location.hash = 'stations';
        toast('AI assessment completed. Review the evidence; no match was approved automatically.');
      } finally { b.disabled = false; }
    }
    else if (b.dataset.mapAuto !== undefined) {
      const f = b.closest('form'), suggestion = JSON.parse(f.dataset.suggestion || '{}');
      for (const [field, value] of Object.entries(suggestion.map || {})) {
        const input = f.elements.namedItem(field);
        if (input) input.value = value || '';
      }
      const dateOrder = f.elements.namedItem('dateFormat');
      if (dateOrder && suggestion.dateFormat) dateOrder.value = suggestion.dateFormat;
      const layout = suggestion.map?.value ? 'long' : 'wide';
      setMappingLayout(f, layout);
      for (const row of $$('.measure', f)) {
        const match = (suggestion.measures || []).find(x => x.column === row.dataset.column);
        const inputs = $$('input', row);
        inputs[0].checked = !!match;
        if (match) { inputs[1].value = match.parameter || ''; inputs[2].value = match.unit || ''; }
      }
      toast('Automatic suggestions filled in. Review them before confirming.');
    }
    else if (b.dataset.mapClear !== undefined) {
      const f = b.closest('form');
      for (const input of $$('input[type="text"]', f)) input.value = '';
      for (const row of $$('.measure', f)) $$('input', row)[0].checked = false;
      setMappingLayout(f, 'wide');
      toast('Mapping fields cleared. Select the source columns manually.');
    }
    else if (b.dataset.layoutChoice) {
      const f = b.closest('form');
      setMappingLayout(f, b.dataset.layoutChoice);
    }
    else if ('new' in b.dataset) newProject();
    else if (b.dataset.open) { location.hash = 'overview'; await refresh(b.dataset.open); }
    else if ('close' in b.dataset) $('#dialog').close();
    else if ('sample' in b.dataset) { await call(`/${P.id}/sample`, { method: 'POST' }); await refresh(); location.hash = 'mapping'; toast('Practice files added. Confirm each mapping.'); }
    else if (b.dataset.page) { filter.page += Number(b.dataset.page); await render(); }
    else if ('delete' in b.dataset) { if (b.dataset.sure) { await call('/' + P.id, { method: 'DELETE' }); P = null; location.hash = 'overview'; await refresh(); } else { b.dataset.sure = 1; b.textContent = 'Select again to delete permanently'; } }
    else { const [d, line] = b.dataset.trace.split('/'), r = await call(`/${P.id}/datasets/${d}/${line}`);
      $('#dialog').innerHTML = `<h2>${esc(r.file)}, line ${r.line}</h2><p>${esc(r.source.organisation)}. Licence: ${esc(r.source.licence)}</p><small class="hash">SHA-256 ${r.sha256}</small>${table(['Original column', 'Original value'], r.fields.map(f => f.map(esc)))}<button data-close>Close</button>`;
      $('#dialog').showModal(); }
  });
});
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.closest('#dialog') || f.id === 'search') return;
  e.preventDefault();
  const data = new FormData(f), button = e.submitter || $('button[type=submit], button:not([type])', f);
  if (button) button.disabled = true;
  guard(async () => {
    if (f.id === 'upload') {
      const file = data.get('file'); data.delete('file'); data.set('filename', file.name);
      await call(`/${P.id}/datasets?${new URLSearchParams(data)}`, { method: 'POST', body: file }); await refresh(); toast('File imported and inspected');
    } else if (f.dataset.map) {
      const { dateFormat, ...m } = Object.fromEntries(data);
      const measures = f.dataset.layout === 'wide' ? $$('.measure', f).filter(x => $('[type=checkbox]', x).checked).map(x => { const [, parameter, unit] = $$('input', x); return { column: x.dataset.column, parameter: parameter.value, unit: unit.value }; }) : [];
      await post('mapping', { dataset_id: f.dataset.map, map: m, measures, dateFormat }, 'Mapping confirmed');
    } else if (f.dataset.decide) await post('station_decision', { pair: f.dataset.decide, decision: button.value, rationale: data.get('rationale') }, 'Decision recorded');
    else if (f.id === 'rule') await post('pairing_rule', Object.fromEntries(data), 'Pairing rule applied');
    else if (f.dataset.note) await post('finding_note', { code: f.dataset.note, note: data.get('note') }, 'Note saved');
    else if (f.id === 'filter') { filter = { ...Object.fromEntries(data), page: 0 }; await render(); }
  }).finally(() => { if (button) button.disabled = false; });
});
let saved; try { saved = localStorage.getItem('tt'); } catch {}
guard(() => refresh(saved));
