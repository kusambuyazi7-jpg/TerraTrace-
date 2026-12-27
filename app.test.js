import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toDate, profile } from '../src/engine.js';

test('dates follow the chosen order and title lines are skipped', () => {
  assert.equal(toDate('03/04/2025'), '');
  assert.equal(toDate('03/04/2025', 'dmy'), '2025-04-03');
  const r = profile('Exported report\n\nsite;date;value\nA;2025-01-01;1\nA;2025-01-02;2\n');
  assert.deepEqual([r.headerLine, r.delimiter, r.rowCount], [3, ';', 2]);
});

test('full workflow through the real server', async t => {
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'tt-')); process.env.PORT = '0';
  const { server } = await import('../server.js');
  if (!server.listening) await new Promise(r => server.once('listening', r));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const call = async (path, method = 'GET', body) => fetch(`http://localhost:${server.address().port}/api/projects${path}`, { method, body: body && JSON.stringify(body) });
  const { id } = await (await call('', 'POST', { name: 'Test' })).json();
  assert.equal((await call(`/${id}/sample`, 'POST')).status, 201);
  let p = await (await call(`/${id}`)).json();
  for (const d of p.datasets) assert.equal((await call(`/${id}/events`, 'POST', { kind: 'mapping', payload: { dataset_id: d.id, ...d.suggestion } })).status, 201);
  p = await (await call(`/${id}`)).json();
  assert.equal(p.counts.paired, 0, 'nothing pairs before approval');
  const good = p.candidates.find(c => !c.conflict), bad = p.candidates.find(c => c.conflict);
  const priorAiKey = process.env.AI_API_KEY;
  delete process.env.AI_API_KEY;
  const aiUnavailable = await call(`/${id}/ai-assessments`, 'POST', { pair: good.pair });
  assert.equal(aiUnavailable.status, 503, 'AI route clearly reports missing provider configuration');
  if (priorAiKey !== undefined) process.env.AI_API_KEY = priorAiKey;
  const decide = c => call(`/${id}/events`, 'POST', { kind: 'station_decision', payload: { pair: c.pair, decision: 'approve', rationale: 'test' } });
  assert.equal((await decide(bad)).status, 400);
  assert.equal((await decide(good)).status, 201);
  const same = (await (await call(`/${id}`)).json()).counts.paired;
  await call(`/${id}/events`, 'POST', { kind: 'pairing_rule', payload: { windowDays: 1, rationale: 'test' } });
  assert.ok((await (await call(`/${id}`)).json()).counts.paired > same);
  const obs = await (await call(`/${id}/observations?status=paired`)).json();
  assert.ok(obs.total > 0);
  assert.equal((await call(`/${id}/datasets/${obs.rows[0].dataset_id}/${obs.rows[0].line}`)).status, 200);
  for (const n of ['combined_observations.csv', 'quality_report.html', 'transformation_manifest.json']) assert.equal((await call(`/${id}/export/${n}`)).status, 200);
});
