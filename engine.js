import { readTable } from './csv.js';
export const VERSION = '2.1.0';
export const FIELDS = ['station_id','station_name','river','latitude','longitude','date','parameter','value','unit','method'];
const MISSING = /^(|na|n\/a|#n\/a|null)$/i;
const number = v => /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(v) ? Number(v) : null;
const low = v => String(v).trim().toLowerCase();

/** The date order is chosen by the researcher. It is never guessed. */
export function toDate(v, format = 'ymd') {
  const s = String(v).trim().split(/[ T]/)[0];
  const m = format === 'ymd' ? /^(\d{4})([-\/]?)(\d\d)\2(\d\d)$/.exec(s) : /^(\d{1,2})([-\/.])(\d{1,2})\2(\d{4})$/.exec(s);
  if (!m) return '';
  const [y, mo, d] = format === 'ymd' ? [m[1], m[3], m[4]] : format === 'dmy' ? [m[4], m[3], m[1]] : [m[4], m[1], m[3]];
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t = new Date(`${iso}T00:00:00Z`);
  return !isNaN(t) && t.toISOString().startsWith(iso) ? iso : '';
}

export function profile(text) {
  const t = readTable(text), width = t.headers.length, good = t.rows.filter(r => r.values.length === width);
  const columns = t.headers.map((name, i) => {
    const values = good.map(r => r.values[i].trim()).filter(v => !MISSING.test(v));
    const type = !values.length ? 'empty' : values.every(v => number(v) !== null || /^[<>]/.test(v)) ? 'number'
      : values.every(v => toDate(v) || toDate(v, 'dmy') || toDate(v, 'mdy')) ? 'date' : 'text';
    return { name, type, missing: good.length - values.length, belowLimit: values.filter(v => v.startsWith('<')).length };
  });
  const distinct = new Set(good.map(r => JSON.stringify(r.values))).size;
  return { delimiter: t.delimiter === '\t' ? 'tab' : t.delimiter, headerLine: t.headerLine, rowCount: t.rows.length, columns,
    duplicateCount: good.length - distinct, malformedCount: t.rows.length - good.length, preview: good.slice(0, 8).map(r => r.values) };
}

/** A proposal only. Nothing applies until the researcher saves it. */
export function suggest({ columns }) {
  const patterns = { station_id: /station.?(id|code|no|number)?$|^site.?(id|code)$/i, station_name: /station.?name|site.?name|^name$|desc/i,
    river: /river/i, latitude: /^lat/i, longitude: /^(lon|lng)/i, date: /date/i, parameter: /^(parameter|variable|determinand)/i,
    value: /^(value|result)$/i, unit: /^units?$/i, method: /method/i };
  const map = {};
  for (const [f, re] of Object.entries(patterns)) map[f] = columns.find(c => re.test(c.name) && !Object.values(map).includes(c.name))?.name || '';
  const used = new Set(Object.values(map));
  const measures = map.value ? [] : columns.filter(c => c.type === 'number' && !used.has(c.name)).map(c => {
    const m = /^(.*?)\s*[([](.+)[)\]]$/.exec(c.name);
    return { column: c.name, parameter: (m ? m[1] : c.name).replaceAll('_', ' '), unit: m ? m[2] : '' };
  });
  return { map, measures, dateFormat: 'ymd' };
}

export function checkMapping(headers, { map = {}, measures = [] }) {
  if (!map.station_id || !map.date) return 'Choose the station ID and date';
  if (map.date.startsWith('=')) return 'The date must come from a column';
  if (new Set(headers).size !== headers.length) return 'The file repeats a column name';
  for (const c of [...Object.values(map).filter(v => v && !v.startsWith('=')), ...measures.map(m => m.column)])
    if (!headers.includes(c)) return `No column called ${c}`;
  if (!measures.length && !(map.value && map.parameter)) return 'Add at least one measurement column';
  if (measures.some(m => !m.parameter)) return 'Every measurement needs a parameter name';
  return null;
}

function load(dataset, { map, measures = [], dateFormat }) {
  const t = readTable(dataset.text), out = [], seen = new Set();
  let rejected = 0;
  for (const { line, values } of t.rows) {
    if (values.length !== t.headers.length) { rejected++; continue; }
    const at = c => values[t.headers.indexOf(c)] ?? '';
    const get = f => !map[f] ? '' : map[f].startsWith('=') ? map[f].slice(1) : at(map[f]);
    const cells = measures.length ? measures.map(m => [m.parameter, at(m.column), m.unit || '']) : [[get('parameter'), get('value'), get('unit')]];
    for (const [parameter, value_raw, unit] of cells) {
      const v = value_raw.trim(), station_id = get('station_id').trim(), date = toDate(get('date'), dateFormat), flags = [];
      if (MISSING.test(v)) flags.push('missing_value');
      else if (/^[<>]/.test(v)) flags.push('censored_value');
      else if (number(v) === null) flags.push('non_numeric_value');
      if (!date) flags.push('invalid_date');
      if (!station_id) flags.push('missing_station_id');
      if (!unit.trim()) flags.push('unknown_unit');
      if (!get('method').trim()) flags.push('unknown_method');
      const same = JSON.stringify([station_id, get('date'), parameter, value_raw]);
      if (seen.has(same)) flags.push('possible_duplicate'); else seen.add(same);
      out.push({ dataset_id: dataset.id, kind: dataset.source.kind, file: dataset.filename, line, station_id, station_name: get('station_name'),
        river: get('river'), latitude_raw: get('latitude'), longitude_raw: get('longitude'), date_raw: get('date'), date, parameter, value_raw,
        value_numeric: number(v), unit, method: get('method'), flags, match_ids: [], paired_with: [] });
    }
    if (out.length > 100000) throw new Error('Too many observations. Split the file into shorter periods');
  }
  return { out, rejected };
}

function stations(observations, kind) {
  const found = new Map(), coord = (v, max) => { const n = number(v.trim()); return n !== null && Math.abs(n) <= max ? n : null; };
  for (const o of observations) {
    if (o.kind !== kind || !o.station_id) continue;
    const key = `${o.dataset_id}:${o.station_id}`;
    const next = { key, dataset_id: o.dataset_id, id: o.station_id, name: o.station_name.trim(), river: o.river.trim(), lat: coord(o.latitude_raw, 90), lon: coord(o.longitude_raw, 180) };
    const s = found.get(key);
    if (!s) found.set(key, { ...next, count: 1, conflicts: [] });
    else { s.count++; for (const f of ['name','river','lat','lon']) {
      if (s[f] === '' || s[f] === null) s[f] = next[f];
      else if (next[f] !== '' && next[f] !== null && next[f] !== s[f] && !s.conflicts.includes(f)) s.conflicts.push(f);
    } }
  }
  return [...found.values()];
}

function km(a, b) {
  if ([a.lat, a.lon, b.lat, b.lon].includes(null)) return null;
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const ISSUES = {
  missing_value: ['medium', 'The source has no value. It stays missing and is never treated as zero.'],
  censored_value: ['medium', 'Below or above a detection limit. The text is kept and no number is substituted.'],
  non_numeric_value: ['high', 'The value is text. Check the column mapping or the source.'],
  invalid_date: ['high', 'The date does not fit the chosen date order, so it cannot be paired.'],
  missing_station_id: ['high', 'No station identifier, so it cannot be matched.'],
  unknown_unit: ['high', 'No unit was stated. Units are never inferred.'],
  unknown_method: ['low', 'No sampling or analytical method was supplied.'],
  possible_duplicate: ['medium', 'Same station, date, parameter and value appear more than once. Both are kept.']
};

export function analyse(datasets, events) {
  const observations = [], mappedAt = {};
  let rejectedRows = 0;
  for (const d of datasets) {
    const e = events.findLast(x => x.kind === 'mapping' && x.payload.dataset_id === d.id);
    if (!e) continue;
    mappedAt[d.id] = e.id;
    const { out, rejected } = load(d, e.payload);
    for (const o of out) observations.push(o);
    rejectedRows += rejected;
  }
  const rule = events.findLast(e => e.kind === 'pairing_rule')?.payload || { windowDays: 0 };
  const wq = stations(observations, 'water_quality'), hy = stations(observations, 'hydrology');
  if (wq.length * hy.length > 100000) throw new Error('Too many stations to compare. Filter the files to your catchment');
  const candidates = [], words = s => low(s).split(/\W+/).filter(w => w.length > 3);
  for (const a of wq) for (const b of hy) {
    const distance = km(a, b), sameId = low(a.id) === low(b.id), sameRiver = !!a.river && low(a.river) === low(b.river);
    const shared = words(a.name).filter(w => words(b.name).includes(w));
    if (!sameId && !(sameRiver && shared.length) && !(distance !== null && distance <= 5)) continue;
    const conflict = !!(a.river && b.river && !sameRiver), evidence = [];
    const add = (tone, text) => evidence.push({ tone, text });
    if (sameId) add('for', 'Same station identifier');
    if (shared.length) add('for', `Shared name words: ${shared.join(', ')}`);
    add('unknown', distance === null ? 'Distance unknown: coordinates missing or invalid' : `${Math.round(distance * 1000)} m apart. Proximity alone is not proof`);
    add(sameRiver ? 'for' : conflict ? 'against' : 'unknown', sameRiver ? `Same river: ${a.river}` : conflict ? `Different rivers: ${a.river} and ${b.river}` : 'River not stated in both files');
    for (const s of [a, b]) if (s.conflicts.length) add('against', `${s.id} has conflicting ${s.conflicts.join(', ')} within its own file`);
    add('unknown', 'River connectivity, dams and coordinate datum are not checked');
    const pair = `${a.key}|${b.key}`, d = events.findLast(x => x.kind === 'station_decision' && x.payload.pair === pair);
    const current = d && d.id > mappedAt[a.dataset_id] && d.id > mappedAt[b.dataset_id];
    candidates.push({ pair, a, b, distance, evidence, conflict, sameId, sameRiver, decision: current ? d.payload.decision : null, rationale: current ? d.payload.rationale : '' });
  }

  const index = new Map();
  for (const o of observations) if (o.date && o.station_id) {
    const k = `${o.dataset_id}\u0000${o.station_id}`;
    if (!index.has(k)) index.set(k, new Map());
    const dates = index.get(k);
    if (!dates.has(o.date)) dates.set(o.date, []);
    dates.get(o.date).push(o);
  }
  const offsets = [0];
  for (let i = 1; i <= rule.windowDays; i++) offsets.push(i, -i);
  const shift = (date, n) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);

  const findings = candidates.map((c, i) => {
    const match = `M${i + 1}`, approved = c.decision === 'approve' && !c.conflict;
    const left = index.get(`${c.a.dataset_id}\u0000${c.a.id}`) || new Map(), right = index.get(`${c.b.dataset_id}\u0000${c.b.id}`) || new Map();
    let sharedDates = 0, unitClash = false, methodGap = false;
    for (const [from, to, primary] of [[left, right, true], [right, left, false]]) for (const [date, list] of from) {
      const partners = offsets.flatMap(n => to.get(shift(date, n)) || []);
      if (!partners.length) continue;
      if (primary) {
        sharedDates++;
        for (const x of list) for (const y of partners) if (low(x.parameter) === low(y.parameter)) {
          if (low(x.unit) !== low(y.unit)) unitClash = true;
          if (low(x.method) !== low(y.method)) methodGap = true;
        }
      }
      if (approved) for (const o of list) {
        o.match_ids.push(match);
        for (const p of partners.slice(0, 20)) o.paired_with.push(`${p.file} line ${p.line} (${p.parameter}, ${p.date})`);
        if (partners.length > 20) o.paired_with.push(`and ${partners.length - 20} more`);
      }
    }
    const all = [...left.values(), ...right.values()].flat(), missing = all.filter(o => o.flags.includes('missing_value')).length;
    const check = (name, level, note) => ({ name, level, note });
    const checks = [
      check('Identity', c.decision === 'approve' ? 'ok' : c.decision === 'reject' ? 'bad' : 'warn', c.decision ? `Researcher: ${c.decision}` : 'Awaiting your decision'),
      check('River', c.sameRiver ? 'ok' : c.conflict ? 'bad' : 'warn', c.conflict ? 'Sources name different rivers' : c.sameRiver ? 'Same river name' : 'Not stated in both'),
      check('Distance', c.distance === null ? 'warn' : 'info', c.distance === null ? 'Coordinates incomplete' : `${Math.round(c.distance * 1000)} m, context only`),
      check('Time', !sharedDates ? 'bad' : rule.windowDays ? 'warn' : 'ok', `${sharedDates} dates within ${rule.windowDays} days`),
      check('Units', unitClash ? 'bad' : all.some(o => !o.unit.trim()) ? 'warn' : 'ok', unitClash ? 'Same parameter, different units' : all.some(o => !o.unit.trim()) ? 'Some units not stated' : 'Units stated, none converted'),
      check('Method', methodGap || all.some(o => !o.method.trim()) ? 'warn' : 'ok', methodGap ? 'Methods differ' : all.some(o => !o.method.trim()) ? 'Some methods not stated' : 'Methods stated'),
      check('Completeness', missing ? 'warn' : 'ok', `${missing} of ${all.length} values missing`)
    ];
    const status = checks.some(k => k.level === 'bad') ? 'incompatible' : checks.some(k => k.level === 'warn') ? 'needs_review' : 'no_blocking_issue';
    return { match, pair: c.pair, stations: `${c.a.id} and ${c.b.id}`, status, sharedDates, checks };
  });

  const issues = Object.entries(ISSUES).flatMap(([code, [severity, explanation]]) => {
    const hit = observations.filter(o => o.flags.includes(code));
    if (!hit.length) return [];
    const e = events.findLast(x => x.kind === 'finding_note' && x.payload.code === code);
    const current = e && Object.values(mappedAt).every(id => e.id > id);
    return [{ code, severity, explanation, count: hit.length, examples: hit.slice(0, 4).map(o => ({ dataset_id: o.dataset_id, file: o.file, line: o.line })), note: current ? e.payload.note : '' }];
  });
  const flags = Object.fromEntries(issues.map(i => [i.code, i.count]));
  const paired = observations.filter(o => o.match_ids.length).length;
  return { rule, candidates, findings, issues, observations, counts: { observations: observations.length, paired, unmatched: observations.length - paired, rejectedRows, flags } };
}
