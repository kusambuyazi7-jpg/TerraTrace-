import { readFileSync } from 'node:fs';

function loadEnv() {
  try {
    for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m || Object.hasOwn(process.env, m[1])) continue;
      let value = m[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      try { value = JSON.parse(value); } catch {}
      process.env[m[1]] = value;
    }
  } catch { console.error('CONFIG ERROR: .env was not found. Run npm run setup:ai first.'); process.exit(1); }
}
loadEnv();
const key = process.env.AI_API_KEY;
const base = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const model = process.env.AI_MODEL || 'gpt-4o-mini';
if (!key) { console.error('CONFIG ERROR: AI_API_KEY is empty. Run npm run setup:ai.'); process.exit(1); }
if (!/^https:\/\//i.test(base)) { console.error('CONFIG ERROR: AI_BASE_URL must use HTTPS.'); process.exit(1); }
console.log('Configuration found. API key is not displayed.');
console.log(`Provider endpoint: ${base}/chat/completions`);
console.log(`Configured model: ${model}`);
console.log('Checking network, authentication, model access and response...');
try {
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with exactly: TERRATRACE_AI_OK' }], max_tokens: 20 })
  });
  const raw = await response.text();
  let data; try { data = JSON.parse(raw); } catch { data = null; }
  if (!response.ok) {
    const message = data?.error?.message || `HTTP ${response.status}`;
    console.error(`PROVIDER ERROR (${response.status}): ${message}`);
    if (response.status === 401) console.error('Check that the key is active, correctly copied, and belongs to this provider.');
    if (response.status === 403) console.error('The key or account may not have permission to use this model/API.');
    if (response.status === 404) console.error('Check AI_BASE_URL and AI_MODEL. The endpoint or model may be incorrect.');
    if (response.status === 429) console.error('The provider may have a rate limit or billing/quota issue.');
    process.exit(1);
  }
  const answer = data?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string') { console.error('RESPONSE ERROR: Provider returned HTTP success but no chat message.'); process.exit(1); }
  console.log('SUCCESS: provider accepted the key and model and returned a chat response.');
  console.log(`Model response: ${answer.trim().slice(0, 120)}`);
} catch (error) {
  if (error.name === 'TimeoutError' || error.name === 'AbortError') console.error('NETWORK ERROR: Request timed out after 30 seconds.');
  else if (error.cause?.code) console.error(`NETWORK ERROR: ${error.cause.code} — check internet access, DNS and TLS on this device.`);
  else console.error(`REQUEST ERROR: ${error.message}`);
  process.exit(1);
}
