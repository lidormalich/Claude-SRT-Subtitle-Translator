'use strict';

// End-to-end: the real CLI and the real web server, against a fake OpenAI-compatible provider on localhost.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const {spawn} = require('child_process');

const BIN = path.join(__dirname, '..', 'bin', 'srt-translate.js');
const ms = n => `00:00:${String(Math.floor(n / 1000) % 60).padStart(2, '0')},${String(n % 1000).padStart(3, '0')}`;
const SRT = Array.from({length: 45}, (_, i) => `${i + 1}\n${ms(i * 1000)} --> ${ms(i * 1000 + 800)}\nThis is spoken line number ${i + 1} of the episode.\n`).join('\n');

let server, url, root, hits;

test.before(async () => {
  hits = {models: 0, chat: 0, analysis: 0, systems: []};
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; }).on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      if (req.headers.authorization === 'Bearer bad') { res.statusCode = 401; return res.end('{"error":{"message":"Incorrect API key"}}'); }
      if (req.url.endsWith('/models')) {
        hits.models++;
        return res.end(JSON.stringify({data: [{id: 'alpha-small', created: 1}, {id: 'beta-large', created: 2}, {id: 'text-embedding-9', created: 3}]}));
      }
      const j = JSON.parse(body);
      hits.chat++;
      hits.systems.push(j.messages[0].content);
      let out;
      try {
        out = JSON.stringify(JSON.parse(j.messages[1].content).lines.map(l => ({id: l.id, text: `שורה מתורגמת ${l.id}`})));
      } catch {
        hits.analysis++;
        out = JSON.stringify({summary: 's', register: 'casual', characters: [{name: 'Dana', target: 'דנה', gender: 'female'}], terms: [{source: 'the Hub', target: 'המרכז'}]});
      }
      res.end(JSON.stringify({model: j.model, choices: [{message: {content: out}, finish_reason: 'stop'}], usage: {prompt_tokens: 100, completion_tokens: 50}}));
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}/v1`;
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'srt-cli-'));
});

test.after(() => {
  server.close();
  fs.rmSync(root, {recursive: true, force: true});
});

function cli(args, {input = '', env = {}, cwd = root} = {}) {
  return new Promise(resolve => {
    const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/(_API_KEY|_TOKEN|_URL)$/.test(k)));
    const p = spawn(process.execPath, [BIN, ...args], {cwd, env: {...clean, NO_COLOR: '1', SRT_TRANSLATE_OFFLINE: '1', SRT_TRANSLATE_CACHE: path.join(root, 'cache'), ...env}});
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    p.stdin.end(input);
    p.on('close', code => resolve({code, out}));
  });
}

function season(name) {
  const show = path.join(root, name);
  const s1 = path.join(show, 'Season 1');
  fs.mkdirSync(s1, {recursive: true});
  fs.writeFileSync(path.join(s1, 'Show.S01E01.srt'), SRT);
  fs.writeFileSync(path.join(s1, 'Show.S01E02.srt'), SRT.replace(/episode/g, 'second episode'));
  const cfg = path.join(show, 'config.json');
  fs.writeFileSync(cfg, '{}');
  return {show, s1, cfg};
}

const ASK = {SRT_TRANSLATE_INTERACTIVE: '1'};

test('asks which model and where to keep series notes, then remembers both', async () => {
  const {show, s1, cfg} = season('Asked');
  // Answers: model 2 (alpha-small), remember it, keep notes in the parent folder.
  let r = await cli([s1, '--to', 'he', '-p', 'openai', '--api-key', 'test', '--url', url, '--config', cfg], {input: '2\ny\n2\n', env: ASK});
  assert.strictEqual(r.code, 0, r.out);
  assert.match(r.out, /Which OpenAI \(ChatGPT\) model\?/);
  assert.match(r.out, /1\. beta-large/);
  assert.doesNotMatch(r.out, /text-embedding/, 'non-chat models are not offered');
  assert.match(r.out, /Where should they be kept\?/);
  assert.match(r.out, /\(alpha-small\)/);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(cfg, 'utf8')).models, {openai: 'alpha-small'});

  const notes = path.join(show, 'subtitle-glossary.json');
  assert.ok(fs.existsSync(notes), 'notes are in the folder that was chosen');
  assert.ok(!fs.existsSync(path.join(s1, 'subtitle-glossary.json')));
  assert.strictEqual(JSON.parse(fs.readFileSync(notes, 'utf8')).he.characters[0].target, 'דנה');
  const he = fs.readFileSync(path.join(s1, 'Show.S01E01.he.srt'), 'utf8');
  assert.match(he, /שורה מתורגמת/);
  assert.strictEqual((he.match(/-->/g) || []).length, 45);
  assert.ok(he.includes('00:00:44,000 --> 00:00:44,800'), 'timing is untouched');

  // Next run: nothing to ask about the model; the notes are found in the parent and offered.
  fs.writeFileSync(notes, JSON.stringify({he: {register: '', characters: [{name: 'Dana', target: 'דנה-ערוך', gender: 'female', note: ''}], terms: []}}));
  hits.systems = [];
  r = await cli([s1, '--to', 'he', '-p', 'openai', '--api-key', 'test', '--url', url, '--config', cfg, '--force', '--no-cache'], {input: '1\n', env: ASK});
  assert.strictEqual(r.code, 0, r.out);
  assert.doesNotMatch(r.out, /Which .* model\?/);
  assert.match(r.out, /Series notes found for "Season 1"/);
  assert.ok(hits.systems.some(s => s.includes('דנה-ערוך')), 'the edited name reaches the model');
  assert.strictEqual(JSON.parse(fs.readFileSync(notes, 'utf8')).he.characters[0].target, 'דנה-ערוך', 'a hand-edited entry is kept');
});

test('asks nothing when not run in a terminal, or with --yes', async () => {
  const {s1, cfg} = season('Quiet');
  let r = await cli([s1, '--to', 'he', '-p', 'openai:beta-large', '--api-key', 'test', '--url', url, '--config', cfg]);
  assert.strictEqual(r.code, 0, r.out);
  assert.doesNotMatch(r.out, /Which|Where should/);
  assert.ok(fs.existsSync(path.join(s1, 'subtitle-glossary.json')), 'a folder of episodes gets its notes without asking');

  r = await cli([path.join(s1, 'Show.S01E01.srt'), '--to', 'ru', '-p', 'openai:beta-large', '--api-key', 'test', '--url', url, '--config', cfg, '--yes', '--no-glossary', '--no-analyze'], {env: ASK});
  assert.doesNotMatch(r.out, /Which|Where should|Series notes/);
  assert.ok(fs.existsSync(path.join(s1, 'Show.S01E01.ru.srt')));
});

test('says how to add a key, and stops on a wrong one without writing a file', async () => {
  const {s1, cfg} = season('Keys');
  let r = await cli([s1, '--to', 'he', '-p', 'openai', '--config', cfg]);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /needs an API key\. Add a line OPENAI_API_KEY=your-key to a \.env file/);
  assert.match(r.out, /platform\.openai\.com/);

  r = await cli([s1, '--to', 'he', '-p', 'openai:beta-large', '--url', url, '--api-key', 'bad', '--config', cfg, '--no-glossary', '--no-cache']);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /401/);
  assert.match(r.out, /Stopping/);
  assert.ok(!fs.existsSync(path.join(s1, 'Show.S01E01.he.srt')));

  r = await cli(['--list-models', '-p', 'grok', '--config', cfg]);
  assert.strictEqual(r.code, 0);
  assert.match(r.out, /add a key to see the models your account can use/);
  assert.match(r.out, /XAI_API_KEY/);

  r = await cli(['--list-models', '-p', 'openai', '--api-key', 'test', '--url', url, '--config', cfg]);
  assert.match(r.out, /beta-large/);
  assert.match(r.out, /price unknown/);
});

test('dry run prices a built-in model and calls nothing', async () => {
  const {s1, cfg} = season('Dry');
  const before = hits.chat;
  const r = await cli([s1, '--to', 'he', '-p', 'anthropic', '--api-key', 'x', '--dry-run', '--config', cfg]);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(r.out, /claude-sonnet-5-5\)\s+\$2 in \/ \$10 out per 1M tokens/);
  assert.match(r.out, /estimated cost: (<)?\$\d/);
  assert.strictEqual(hits.chat, before);
  assert.ok(!fs.existsSync(path.join(s1, 'subtitle-glossary.json')));
});

test('web server: model list, translation job, and refusal of other origins', async () => {
  const {serve} = require('../src/server');
  const port = 3900 + Math.floor(Math.random() * 90);
  const log = console.log;
  console.log = () => {};
  serve({port, env: {SRT_TRANSLATE_CACHE: path.join(root, 'cache')}, settings: {}});
  await new Promise(r => setTimeout(r, 200));
  console.log = log;
  process.env.SRT_TRANSLATE_OFFLINE = '1';
  try {
    await serverFlow(`http://localhost:${port}`);
  } finally {
    setImmediate(() => process.emit('SIGINT')); // closes the server even when an assertion fails, so the run cannot hang
  }
});

async function serverFlow(base) {
  const post = (p, body, headers = {}) => fetch(base + p, {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)});

  const meta = await (await fetch(base + '/api/meta')).json();
  assert.ok(meta.providers.find(p => p.id === 'grok').needsKey);
  assert.ok(!meta.providers.find(p => p.id === 'gtx').needsKey);

  const models = await (await post('/api/models', {provider: 'openai', apiKey: 'test', url})).json();
  assert.deepStrictEqual(models.models.map(m => m.id), ['beta-large', 'alpha-small']);
  assert.strictEqual((await (await post('/api/models', {provider: 'openai'})).json()).needsKey, true);
  assert.strictEqual((await post('/api/models', {provider: 'openai', apiKey: 'test', url}, {Origin: 'https://evil.example'})).status, 403);

  const {id} = await (await post('/api/translate', {files: [{name: 'Web.srt', data: Buffer.from(SRT).toString('base64')}], options: {provider: 'openai', apiKey: 'test', model: 'beta-large', url, to: 'he', bilingual: true}})).json();
  let job;
  for (let i = 0; i < 100; i++) {
    job = await (await fetch(`${base}/api/job/${id}`)).json();
    if (job.status === 'done') break;
    await new Promise(r => setTimeout(r, 50));
  }
  assert.strictEqual(job.status, 'done');
  assert.strictEqual(job.files[0].error, null);
  assert.strictEqual(job.files[0].outputs[0].name, 'Web.he.bilingual.ass');
  assert.strictEqual(job.files[0].outputs[0].content, undefined, 'progress updates carry names only');
  const out = await (await post(`/api/job/${id}/output`, {file: 0, index: 0})).json();
  assert.strictEqual(out.name, 'Web.he.bilingual.ass');
  assert.match(out.content, /שורה מתורגמת/);
}
