'use strict';

// The browser page's server and the "browser or terminal" question, against a fake OpenAI-compatible provider.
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

let fake, url, root;
const seen = {systems: []};

test.before(async () => {
  process.env.SRT_TRANSLATE_OFFLINE = '1';
  fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; }).on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      if (req.headers.authorization === 'Bearer bad') { res.statusCode = 401; return res.end('{"error":{"message":"Incorrect API key"}}'); }
      if (req.url.endsWith('/models')) return res.end(JSON.stringify({data: [{id: 'alpha-small', created: 1}, {id: 'beta-large', created: 2}]}));
      const j = JSON.parse(body);
      seen.systems.push(j.messages[0].content);
      let out;
      try {
        out = JSON.stringify(JSON.parse(j.messages[1].content).lines.map(l => ({id: l.id, text: `שורה מתורגמת ${l.id}`})));
      } catch {
        out = JSON.stringify({summary: 's', register: 'casual', characters: [{name: 'Dana', target: 'דנה', gender: 'female'}], terms: []});
      }
      res.end(JSON.stringify({choices: [{message: {content: out}, finish_reason: 'stop'}], usage: {prompt_tokens: 100, completion_tokens: 50}}));
    });
  });
  await new Promise(r => fake.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${fake.address().port}/v1`;
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'srt-ui-'));
  process.env.SRT_TRANSLATE_CACHE = path.join(root, 'cache');
});

test.after(() => {
  fake.close();
  fs.rmSync(root, {recursive: true, force: true});
});

function cli(args, input, untilText) {
  return new Promise(resolve => {
    const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/(_API_KEY|_TOKEN)$/.test(k)));
    const p = spawn(process.execPath, [BIN, ...args], {cwd: root, env: {...clean, NO_COLOR: '1', SRT_TRANSLATE_INTERACTIVE: '1'}});
    let out = '';
    const onData = d => {
      out += d;
      if (untilText && out.includes(untilText)) p.kill();
    };
    p.stdout.on('data', onData);
    p.stderr.on('data', onData);
    p.stdin.end(input);
    const timer = setTimeout(() => p.kill(), 15000);
    p.on('close', code => { clearTimeout(timer); resolve({code, out}); });
  });
}

test('no files given: asks browser or terminal; the terminal path asks the same steps as before', async () => {
  const s1 = path.join(root, 'Term', 'Season 1');
  fs.mkdirSync(s1, {recursive: true});
  fs.writeFileSync(path.join(s1, 'Show.S01E01.srt'), SRT);
  const cfg = path.join(root, 'Term', 'config.json');
  fs.writeFileSync(cfg, '{}');
  // terminal · engine 3 (OpenAI) · key · Hebrew · folder · movie · no description · model 1 · don't remember · notes: nowhere
  const answers = ['2', '3', 'test', 'he', s1, '1', '', '1', 'n', '4'].join('\n') + '\n';
  const r = await cli(['--url', url, '--config', cfg], answers);
  assert.match(r.out, /How would you like to work\?/);
  assert.match(r.out, /In the browser/);
  assert.match(r.out, /Which OpenAI \(ChatGPT\) model\?/);
  assert.match(r.out, /Where should they be kept\?/);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(fs.readFileSync(path.join(s1, 'Show.S01E01.he.srt'), 'utf8'), /שורה מתורגמת/);
  assert.ok(!fs.existsSync(path.join(s1, 'subtitle-glossary.json')), '"nowhere" keeps no notes');
});

test('"cli" goes straight to the terminal steps without asking about the browser', async () => {
  const s1 = path.join(root, 'Cli', 'Season 1');
  fs.mkdirSync(s1, {recursive: true});
  fs.writeFileSync(path.join(s1, 'Show.S01E02.srt'), SRT);
  const cfg = path.join(root, 'Cli', 'config.json');
  fs.writeFileSync(cfg, '{}');
  // the same answers as above, without the first one (browser or terminal)
  const answers = ['3', 'test', 'he', s1, '1', '', '1', 'n', '4'].join('\n') + '\n';
  const r = await cli(['cli', '--url', url, '--config', cfg], answers);
  assert.doesNotMatch(r.out, /How would you like to work\?/);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(fs.readFileSync(path.join(s1, 'Show.S01E02.he.srt'), 'utf8'), /שורה מתורגמת/);
});

test('no files given: choosing the browser starts the page', async () => {
  const port = 4100 + Math.floor(Math.random() * 500);
  const r = await cli(['--no-open', '--port', String(port)], '1\n', 'Subtitle translator is open at');
  assert.match(r.out, new RegExp(`open at  http://localhost:${port}`));
  assert.match(r.out, /reachable from this computer only/);
});

test('page: browse, scan, and translate a folder on disk with series notes, like the terminal', async () => {
  const show = path.join(root, 'Web Show');
  const s1 = path.join(show, 'Season 1');
  fs.mkdirSync(s1, {recursive: true});
  fs.writeFileSync(path.join(s1, 'Web.S01E01.srt'), SRT);
  fs.writeFileSync(path.join(s1, 'Web.S01E02.srt'), SRT.replace(/episode/g, 'second episode'));
  fs.writeFileSync(path.join(s1, 'Web.S01E01.he.srt'), 'an earlier translation: not a source');
  const cfg = path.join(show, 'config.json');
  fs.writeFileSync(cfg, '{}');

  const {serve} = require('../src/server');
  const port = 4700 + Math.floor(Math.random() * 500);
  const log = console.log;
  console.log = () => {};
  serve({port, strictPort: true, env: {}, settings: {to: 'he,ru'}, configFile: cfg});
  await new Promise(r => setTimeout(r, 200));
  console.log = log;
  try {
    await pageFlow(`http://localhost:${port}`, {show, s1, cfg});
  } finally {
    process.emit('SIGINT'); // closes the page's server
  }
});

async function pageFlow(base, {show, s1, cfg}) {
  const post = (p, body) => fetch(base + p, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}).then(async r => ({status: r.status, data: await r.json()}));

  const meta = await (await fetch(base + '/api/meta')).json();
  assert.deepStrictEqual(meta.defaults.to, ['he', 'ru']);
  assert.ok(meta.rtl.includes('he'));
  assert.ok(meta.providers.every(p => !['ollama', 'lmstudio', 'custom', 'litellm', 'deeplx', 'libretranslate'].includes(p.id)));
  assert.strictEqual(meta.providers.find(p => p.id === 'openai').ready, false);
  assert.match(meta.providers.find(p => p.id === 'openai').keyHelp, /OPENAI_API_KEY=your-key/);

  const listing = (await post('/api/browse', {dir: show})).data;
  assert.deepStrictEqual(listing.folders.map(f => f.name), ['Season 1']);
  const season = (await post('/api/browse', {dir: s1})).data;
  assert.deepStrictEqual(season.files.map(f => f.name), ['Web.S01E01.he.srt', 'Web.S01E01.srt', 'Web.S01E02.srt']);
  assert.ok((await post('/api/browse', {})).data.folders.length > 0, 'starting points');
  assert.strictEqual((await post('/api/browse', {dir: path.join(root, 'nope')})).status, 400);

  const scan = (await post('/api/scan', {path: s1, to: ['he']})).data;
  assert.deepStrictEqual(scan.files.map(f => f.name), ['Web.S01E01.srt', 'Web.S01E02.srt'], 'earlier outputs are not sources');
  assert.strictEqual(scan.folders.length, 1);
  assert.strictEqual(scan.folders[0].found, null);
  assert.strictEqual(scan.folders[0].parent, path.join(show, 'subtitle-glossary.json'));
  assert.strictEqual((await post('/api/scan', {path: path.join(root, 'nope'), to: ['he']})).status, 400);

  // Same answers as the terminal: model chosen and remembered, notes kept in the parent folder.
  const start = await post('/api/translate', {
    paths: scan.files.map(f => f.path),
    notes: {[s1]: {mode: 'parent'}},
    options: {provider: 'openai', apiKey: 'test', url, model: 'beta-large', rememberModel: true, to: ['he'], genre: 'series', force: true},
  });
  assert.strictEqual(start.status, 200, JSON.stringify(start.data));
  let job;
  for (let i = 0; i < 200; i++) {
    job = await (await fetch(`${base}/api/job/${start.data.id}`)).json();
    if (job.status !== 'running') break;
    await new Promise(r => setTimeout(r, 50));
  }
  assert.strictEqual(job.status, 'done');
  assert.strictEqual(job.onDisk, true);
  assert.deepStrictEqual(job.files.map(f => f.error), [null, null]);
  assert.match(job.files[0].written[0].path, /Web\.S01E01\.he\.srt$/);
  // The whole translation is fetched on request (for the preview and Save), not cut to the first lines.
  const whole = await post(`/api/job/${start.data.id}/output`, {file: 0, index: 0});
  assert.strictEqual(whole.data.name, 'Web.S01E01.he.srt');
  assert.strictEqual(whole.data.content, fs.readFileSync(path.join(s1, 'Web.S01E01.he.srt'), 'utf8'));
  assert.strictEqual((await post(`/api/job/${start.data.id}/output`, {file: 5, index: 0})).status, 404);

  // Dropped files: the status carries names only; the text comes whole from /output, every subtitle of a long file.
  const ts = s => new Date(s * 1000).toISOString().slice(11, 23).replace('.', ',');
  const long = Array.from({length: 420}, (_, i) => `${i + 1}\n${ts(i * 3)} --> ${ts(i * 3 + 2)}\nLine ${i + 1}\n`).join('\n');
  const up = await post('/api/translate', {
    files: [{name: 'Long.srt', data: Buffer.from(long).toString('base64')}],
    options: {provider: 'openai', apiKey: 'test', url, model: 'beta-large', to: ['he'], analyze: false, force: true},
  });
  assert.strictEqual(up.status, 200, JSON.stringify(up.data));
  let upJob;
  for (let i = 0; i < 400; i++) {
    upJob = await (await fetch(`${base}/api/job/${up.data.id}`)).json();
    if (upJob.status !== 'running') break;
    await new Promise(r => setTimeout(r, 50));
  }
  assert.strictEqual(upJob.files[0].error, null);
  assert.deepStrictEqual(upJob.files[0].outputs, [{to: 'he', name: 'Long.he.srt'}]);
  const upText = (await post(`/api/job/${up.data.id}/output`, {file: 0, index: 0})).data.content;
  assert.strictEqual(upText.trim().split(/\n\s*\n/).length, 420);
  assert.match(upText, /420\n00:20:57,000 --> 00:20:59,000\nשורה מתורגמת/);

  // Compare and edit, for a dropped file: every subtitle next to its original, at the same time.
  const upCmp = (await post(`/api/job/${up.data.id}/compare`, {file: 0, index: 0})).data;
  assert.strictEqual(upCmp.rows.length, 420);
  assert.deepStrictEqual([upCmp.source.count, upCmp.translation.count, upCmp.translation.to], [420, 420, 'he']);
  assert.ok(upCmp.rows.every(r => r.issues.length === 0 && r.time.join() === r.sourceTime.join()));
  assert.deepStrictEqual([upCmp.rows[419].source, upCmp.rows[419].time], ['Line 420', [1257000, 1259000]]);
  assert.deepStrictEqual((await post(`/api/job/${up.data.id}/source`, {file: 0})).data, {name: 'Long.srt', content: long});
  const edited = (await post(`/api/job/${up.data.id}/edited`, {file: 0, index: 0, edits: {1: 'שורה שתוקנה ביד'}})).data;
  assert.strictEqual(edited.name, 'Long.he.srt');
  assert.strictEqual(edited.content, upText.replace(/^(2\n\S+ --> \S+\n)[^\n]+/m, '$1שורה שתוקנה ביד'));
  assert.strictEqual((await post(`/api/job/${up.data.id}/edited`, {file: 0, index: 0, edits: {420: 'no such subtitle'}})).status, 400);
  assert.strictEqual((await post(`/api/job/${up.data.id}/compare`, {file: 1, index: 0})).status, 404);

  // For a file on disk, the comparison reads the translation as it is now: a shifted time or an English line shows.
  const heFile = path.join(s1, 'Web.S01E01.he.srt');
  const shifted = fs.readFileSync(heFile, 'utf8').replace('00:00:01,000 -->', '00:00:01,400 -->').replace(/^(3\n\S+ --> \S+\n)[^\n]+/m, '$1This is spoken line number 3 of the episode.');
  fs.writeFileSync(heFile, shifted);
  const diskCmp = (await post(`/api/job/${start.data.id}/compare`, {file: 0, index: 0})).data;
  assert.strictEqual(diskCmp.translation.to, 'he');
  assert.deepStrictEqual(diskCmp.rows.map((r, i) => [i, r.issues]).filter(([, x]) => x.length), [[1, ['timing']], [2, ['untranslated']]]);
  assert.deepStrictEqual([diskCmp.rows[1].sourceTime, diskCmp.rows[1].time], [[1000, 1800], [1400, 1800]]);
  assert.match(fs.readFileSync(path.join(s1, 'Web.S01E02.he.srt'), 'utf8'), /שורה מתורגמת/);
  assert.deepStrictEqual(job.notesSaved, [path.join(show, 'subtitle-glossary.json')]);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(show, 'subtitle-glossary.json'), 'utf8')).he.characters[0].target, 'דנה');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(cfg, 'utf8')).models, {openai: 'beta-large'});

  // Second run: the page now finds the notes, and its choice "use" sends them to the model.
  const again = (await post('/api/scan', {path: s1, to: ['he']})).data;
  assert.strictEqual(again.folders[0].found, path.join(show, 'subtitle-glossary.json'));
  assert.deepStrictEqual(again.folders[0].counts, {characters: 1, terms: 0});
  assert.deepStrictEqual(again.files.map(f => f.done), [['he'], ['he']], 'both episodes are marked as already translated');
  assert.deepStrictEqual(scan.files.map(f => f.done), [['he'], []], 'before the run, only the first had one');

  // A wrong key stops the job with the provider's message and writes nothing.
  fs.writeFileSync(path.join(s1, 'Web.S01E03.srt'), SRT);
  const bad = await post('/api/translate', {paths: [path.join(s1, 'Web.S01E03.srt')], options: {provider: 'openai', apiKey: 'bad', url, model: 'x', to: ['he'], analyze: false}});
  for (let i = 0; i < 200; i++) {
    job = await (await fetch(`${base}/api/job/${bad.data.id}`)).json();
    if (job.status !== 'running') break;
    await new Promise(r => setTimeout(r, 50));
  }
  assert.match(job.files[0].error, /401/);
  assert.ok(!fs.existsSync(path.join(s1, 'Web.S01E03.he.srt')));

  assert.strictEqual((await post('/api/translate', {options: {provider: 'gtx', to: ['he']}})).status, 400, 'nothing to translate');
}
