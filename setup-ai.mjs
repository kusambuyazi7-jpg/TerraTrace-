import { createInterface } from 'node:readline';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = question => new Promise(resolve => rl.question(question, resolve));
function hidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || !process.stdin.setRawMode) {
      reject(new Error('Hidden input requires an interactive terminal. Create .env manually instead.'));
      return;
    }
    rl.pause();
    const stdin = process.stdin;
    let value = '';
    process.stdout.write(question);
    const onData = chunk => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') { cleanup(); reject(new Error('Setup cancelled.')); return; }
        if (char === '\r' || char === '\n') { cleanup(); process.stdout.write('\n'); resolve(value.trim()); return; }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    };
    function cleanup() { stdin.off('data', onData); stdin.setRawMode(false); stdin.pause(); }
    stdin.setRawMode(true); stdin.resume(); stdin.on('data', onData);
  });
}

try {
  console.log('\nTerraTrace AI setup');
  console.log('Your API key is entered invisibly and saved only to this device in .env.');
  console.log('Do not share .env or commit it to GitHub.\n');
  if (existsSync('.env')) {
    const replace = (await ask('A .env file already exists. Replace its AI settings? (y/N): ')).trim().toLowerCase();
    if (replace !== 'y') { console.log('Existing settings left unchanged.'); process.exitCode = 0; }
    else await configure();
  } else await configure();
} catch (error) {
  console.error(`\nSetup could not complete: ${error.message}`);
  process.exitCode = 1;
} finally { rl.close(); }

async function configure() {
  const model = (await ask('Model [gpt-4o-mini]: ')).trim() || 'gpt-4o-mini';
  const base = (await ask('API base URL [https://api.openai.com/v1]: ')).trim() || 'https://api.openai.com/v1';
  let key = await hidden('API key (hidden): ');
  if (!key) throw new Error('No API key entered.');
  if (!/^https:\/\//i.test(base)) throw new Error('API base URL must start with https://');
  const content = `AI_API_KEY=${JSON.stringify(key)}\nAI_MODEL=${JSON.stringify(model)}\nAI_BASE_URL=${JSON.stringify(base.replace(/\/+$/, ''))}\nPORT=3000\n`;
  writeFileSync('.env', content, { mode: 0o600 });
  key = '';
  console.log('\nSaved AI settings to .env (file permissions restricted).');
  console.log('Next run: npm run check:ai');
}
