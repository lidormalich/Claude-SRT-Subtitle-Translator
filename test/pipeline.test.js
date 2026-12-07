'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {translateTexts, makeBatches, mergeGlossary} = require('../src/pipeline');
const {parseTranslations} = require('../src/prompt');
const {checkTranslation, wrapText, addRtlMarks, isTrivial, validateDocs} = require('../src/validate');
const {HttpError, RefusalError, TruncatedError} = require('../src/http');
const {JobCache} = require('../src/cache');
const {createProvider} = require('../src/providers');
const {translateContent} = require('../src/translate');
const {parse} = require('../src/formats');

// A fake translation: reversible and in Hebrew script so validation accepts it.
const HE = 'אבגדהוזחטיכלמנסעפצקרשת';
const fake = s => s.replace(/[a-z]/gi, ch => HE[ch.toLowerCase().charCodeAt(0) % HE.length]);

const linesOf = user => JSON.parse(user).lines;
const reply = rows => ({text: JSON.stringify(rows), usage: {input: 10, output: 10}});
const llm = (chat, id = 'mock') => ({id, label: id, kind: 'llm', model: 'm', chat});

const TEXTS = Array.from({length: 12}, (_, i) => `This is sentence number ${i + 1} of the film.`);

test('parseTranslations accepts the shapes models actually return', () => {
  assert.deepEqual([...parseTranslations('[{"id":1,"text":"a"},{"id":2,"text":"b"}]')], [[1, 'a'], [2, 'b']]);
  assert.deepEqual([...parseTranslations('Sure!\n```json\n[{"id": 1, "text": "a"}]\n```')], [[1, 'a']]);
  assert.deepEqual([...parseTranslations('{"1":"a","2":"b"}')], [[1, 'a'], [2, 'b']]);
  assert.deepEqual([...parseTranslations('{"translations":[{"id":3,"translation":"c"}]}')], [[3, 'c']]);
  assert.equal(parseTranslations('I cannot do that').size, 0);
});

test('validation: untranslated lines, foreign scripts, exemptions', () => {
  assert.equal(checkTranslation('Where are you going tonight?', 'לאן אתה הולך הלילה?', 'he'), null);
  assert.equal(checkTranslation('Where are you going tonight?', 'Where are you going tonight?', 'he'), 'untranslated');
  assert.equal(checkTranslation('Where are you going tonight?', '', 'he'), 'empty');
  assert.equal(checkTranslation('John Smith', 'John Smith', 'he'), null);
  assert.equal(checkTranslation('OK.', 'OK.', 'he'), null);
  assert.match(checkTranslation('Come here now, please.', 'בוא הנה сейчас', 'he'), /Cyrillic/);
  assert.equal(checkTranslation('Он сказал «привет» и ушёл домой.', 'הוא אמר «привет» והלך הביתה.', 'he'), null);
  assert.equal(checkTranslation('Anything at all here', 'N\'importe quoi ici', 'fr'), null);
  assert.equal(isTrivial('♪♪'), true);
  assert.equal(isTrivial('<i>1984</i>'), true);
  assert.equal(isTrivial('Hi'), false);
});

test('wrapping and RTL marks', () => {
  const long = 'תקשיבו לי היטב, כי אני הולך להגיד את זה רק פעם אחת.';
  const wrapped = wrapText(long, 42).split('\n');
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped.every(l => l.length <= 42));
  assert.equal(wrapped.join(' '), long);
  assert.equal(wrapText('short line', 42), 'short line');
  const dialogue = '- This first speaker line is definitely longer than the limit\n- ok';
  assert.equal(wrapText(dialogue, 42), dialogue);
  assert.equal(addRtlMarks('- שלום\nOK', 'he'), '‏- שלום\nOK');
  assert.equal(addRtlMarks('hello', 'fr'), 'hello');
});

test('batches cut at scene gaps and at the size limit', () => {
  const times = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({start: i * 1000 + (i >= 4 ? 60000 : 0), end: i * 1000 + 900 + (i >= 4 ? 60000 : 0)}));
  assert.deepEqual(makeBatches([0, 1, 2, 3, 4, 5, 6, 7], times, 9, 4000), [[0, 1, 2, 3], [4, 5, 6, 7]]);
  assert.deepEqual(makeBatches([0, 1, 2, 3, 4], null, 2, 4000), [[0, 1], [2, 3], [4]]);
});

test('a model that merges two subtitles never shifts the rest', async () => {
  const calls = [];
  const chat = async ({user}) => {
    const lines = linesOf(user);
    calls.push(lines.length);
    // First call: swallow id 3 into id 2, the classic failure that used to desync a whole file.
    const rows = lines.filter(l => !(calls.length === 1 && l.id === 3)).map(l => ({id: l.id, text: fake(l.text)}));
    return reply(rows);
  };
  const {translations, stats} = await translateTexts(TEXTS, {chain: [llm(chat)], to: 'he', batchSize: 12, concurrency: 1});
  assert.deepEqual(translations, TEXTS.map(fake));
  assert.deepEqual(calls, [12, 1]); // only the missing line is asked again
  assert.equal(stats.failed.length, 0);
});

test('lines returned untranslated are retried, then kept and reported', async () => {
  const chat = async ({user}) => reply(linesOf(user).map(l => ({id: l.id, text: /number 5 /.test(l.text) ? l.text : fake(l.text)})));
  const {translations, stats} = await translateTexts(TEXTS, {chain: [llm(chat)], to: 'he', batchSize: 12});
  assert.equal(translations[4], TEXTS[4]);
  assert.deepEqual(stats.flagged, [4]);
  assert.deepEqual(stats.failed, []);
  assert.equal(translations[5], fake(TEXTS[5]));
});

test('refusal falls back to the next provider for that batch only', async () => {
  let refused = 0;
  const picky = llm(async ({user}) => {
    if (linesOf(user).some(l => /number 2 /.test(l.text))) { refused++; throw new RefusalError(); }
    return reply(linesOf(user).map(l => ({id: l.id, text: fake(l.text)})));
  }, 'picky');
  const backup = llm(async ({user}) => reply(linesOf(user).map(l => ({id: l.id, text: 'גיבוי ' + fake(l.text)}))), 'backup');
  const {translations, stats} = await translateTexts(TEXTS, {chain: [picky, backup], to: 'he', batchSize: 4, concurrency: 1});
  assert.equal(refused, 1);
  assert.ok(translations.slice(0, 4).every(t => t.startsWith('גיבוי')));
  assert.ok(translations.slice(4).every(t => !t.startsWith('גיבוי')));
  assert.deepEqual(stats.byProvider, {backup: 4, picky: 8});
});

test('a wrong model or key stops the job instead of writing source text', async () => {
  const chat = async () => { throw new HttpError(404, 'model not found'); };
  await assert.rejects(translateTexts(TEXTS, {chain: [llm(chat)], to: 'he'}), /rejected the request.*404/);
});

test('when nothing at all comes back, no output is produced', async () => {
  const chat = async () => { const e = new Error('Network error: ECONNREFUSED'); e.network = false; throw e; };
  await assert.rejects(translateTexts(TEXTS, {chain: [llm(chat)], to: 'he'}), /Nothing was translated: Network error/);
});

test('truncated output splits the batch; transient errors are retried', async () => {
  let n = 0;
  const chat = async ({user}) => {
    n++;
    const lines = linesOf(user);
    if (lines.length > 6) throw new TruncatedError();
    if (n === 2) throw new HttpError(503, 'overloaded', 1);
    return reply(lines.map(l => ({id: l.id, text: fake(l.text)})));
  };
  const {translations} = await translateTexts(TEXTS, {chain: [llm(chat)], to: 'he', batchSize: 12});
  assert.deepEqual(translations, TEXTS.map(fake));
});

test('resume: cached lines are not requested again; trivial lines never are', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-test-'));
  const texts = [...TEXTS, '♪♪', '{\\an8}Up here on top.'];
  let asked = 0;
  const flaky = failAfter => llm(async ({user}) => {
    const lines = linesOf(user);
    if (asked >= failAfter) throw new HttpError(400, 'boom');
    asked += lines.length;
    return reply(lines.map(l => ({id: l.id, text: fake(l.text)})));
  });
  const first = await translateTexts(texts, {chain: [flaky(8)], to: 'he', batchSize: 4, concurrency: 1, cache: new JobCache('job', {dir})});
  assert.equal(first.stats.failed.length, 5);
  asked = 0;
  const second = await translateTexts(texts, {chain: [flaky(Infinity)], to: 'he', batchSize: 4, concurrency: 1, cache: new JobCache('job', {dir})});
  assert.equal(second.stats.fromCache, 8);
  assert.equal(asked, 5);
  assert.equal(second.translations[12], '♪♪');
  assert.equal(second.translations[13], '{\\an8}' + fake('Up here on top.'));
  assert.deepEqual(second.stats.failed, []);
  fs.rmSync(dir, {recursive: true, force: true});
});

test('context is sent but never returned as output', async () => {
  let seen;
  const chat = async ({user, system}) => {
    const p = JSON.parse(user);
    if (p.lines[0].text === TEXTS[4]) seen = {p, system};
    return reply(p.lines.map(l => ({id: l.id, text: fake(l.text)})));
  };
  await translateTexts(TEXTS, {chain: [llm(chat)], to: 'he', batchSize: 4, concurrency: 1, contextBefore: 2, contextAfter: 1,
    glossary: {characters: [{name: 'Sarah', target: 'שרה', gender: 'female'}], terms: [{source: 'the Station', target: 'התחנה'}]}, description: 'A test film'});
  assert.deepEqual(seen.p.context_before, [{source: TEXTS[2], translation: fake(TEXTS[2])}, {source: TEXTS[3], translation: fake(TEXTS[3])}]);
  assert.deepEqual(seen.p.context_after, [TEXTS[8]]);
  assert.match(seen.system, /Sarah → שרה \(female\)/);
  assert.match(seen.system, /the Station → התחנה/);
  assert.match(seen.system, /A test film/);
});

test('machine-translation path keeps dashes, tags and line structure', async () => {
  const sent = [];
  const mt = {id: 'mockmt', label: 'mockmt', kind: 'mt', chunk: 3, translateLines: async lines => { sent.push(...lines); return lines.map(fake); }};
  const texts = ['- Not really.\n- Why not?', '<i>I kept thinking about it all night long.</i>', 'One sentence that is\nbroken over two lines.'];
  const {translations} = await translateTexts(texts, {chain: [mt], to: 'he'});
  assert.deepEqual(sent, ['Not really.', 'Why not?', 'I kept thinking about it all night long.', 'One sentence that is broken over two lines.']);
  assert.equal(translations[0], `- ${fake('Not really.')}\n- ${fake('Why not?')}`);
  assert.match(translations[1], /^<i>.*<\/i>$/s);
  assert.equal(translations[2].replace(/\n/g, ' '), fake('One sentence that is broken over two lines.'));
});

test('glossary merge keeps existing entries authoritative', () => {
  const merged = mergeGlossary(
    {characters: [{name: 'Sarah', target: 'שרה', gender: 'female'}], terms: []},
    {summary: 's', characters: [{name: 'sarah', target: 'סארה'}, {name: 'Tom', target: 'טום'}], terms: [{source: 'X', target: 'איקס'}]},
  );
  assert.deepEqual(merged.characters.map(c => c.target), ['שרה', 'טום']);
  assert.equal(merged.terms.length, 1);
  assert.equal(merged.summary, 's');
});

test('validateDocs finds drifted timing and untranslated lines', () => {
  const src = parse('1\n00:00:01,000 --> 00:00:02,000\nWhere are you going tonight?\n\n2\n00:00:03,000 --> 00:00:04,000\nI really do not know yet.\n');
  const tr = parse('1\n00:00:01,000 --> 00:00:02,000\nWhere are you going tonight?\n\n2\n00:00:03,500 --> 00:00:04,000\nאני באמת לא יודע עדיין.\n');
  assert.deepEqual(validateDocs(src, tr, 'he'), [{index: 0, reason: 'untranslated'}, {index: 1, reason: 'timestamp differs from source'}]);
});

// ---- end to end through real HTTP against a fake OpenAI-compatible server ----

function fakeServer(handler) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', d => { body += d; });
      req.on('end', () => handler(req, JSON.parse(body || '{}'), res));
    });
    server.listen(0, '127.0.0.1', () => resolve({server, url: `http://127.0.0.1:${server.address().port}/v1`}));
  });
}

test('end to end: OpenAI-compatible endpoint, analysis pre-pass, bilingual ASS output', async () => {
  const seen = {auth: null, analysis: 0, batches: 0, rateLimited: false};
  const {server, url} = await fakeServer((req, body, res) => {
    seen.auth = req.headers.authorization;
    const [system, user] = body.messages;
    const send = (code, data) => { res.writeHead(code, {'Content-Type': 'application/json', 'retry-after': '0'}); res.end(JSON.stringify(data)); };
    if (/translation brief/.test(system.content)) {
      seen.analysis++;
      return send(200, {choices: [{message: {content: '{"summary":"A test.","register":"casual","characters":[{"name":"Sarah","target":"שרה","gender":"female"}],"terms":[]}'}, finish_reason: 'stop'}], usage: {prompt_tokens: 100, completion_tokens: 20}});
    }
    if (!seen.rateLimited) { seen.rateLimited = true; return send(429, {error: 'slow down'}); }
    seen.batches++;
    seen.glossaryInPrompt = /Sarah → שרה/.test(system.content);
    const rows = JSON.parse(user.content).lines.map(l => ({id: l.id, text: fake(l.text)}));
    return send(200, {choices: [{message: {content: '```json\n' + JSON.stringify(rows) + '\n```'}, finish_reason: 'stop'}], usage: {prompt_tokens: 50, completion_tokens: 40}});
  });
  try {
    const srt = Array.from({length: 45}, (_, i) => `${i + 1}\n00:00:${String(i).padStart(2, '0')},000 --> 00:00:${String(i).padStart(2, '0')},900\nSarah says line number ${i + 1} today.\n`).join('\n');
    const chain = [createProvider('openai', {env: {}, url, apiKey: 'sk-test', model: 'fake-model'})];
    const glossary = {he: null};
    const res = await translateContent({content: srt, filename: 'Show.S01E01.en.srt', to: ['he'], chain, glossary, bilingual: true, cache: false, batchSize: 20});
    assert.equal(seen.auth, 'Bearer sk-test');
    assert.equal(seen.analysis, 1);
    assert.equal(seen.batches, 3);
    assert.equal(seen.glossaryInPrompt, true);
    assert.equal(res.outputs[0].name, 'Show.S01E01.he.bilingual.ass');
    assert.equal((res.outputs[0].content.match(/^Dialogue:/gm) || []).length, 90);
    assert.deepEqual(res.reports[0].failed, []);
    assert.equal(res.reports[0].usage.input, 250);
    assert.equal(glossary.he.characters[0].target, 'שרה'); // carried to the next episode
  } finally {
    server.close();
  }
});

test('files already in the target language are skipped', async () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,000\nשלום לכולם, מה שלומכם היום? אני מקווה שהכול בסדר.\n';
  const chain = [llm(async () => { throw new Error('must not be called'); })];
  const res = await translateContent({content: srt, filename: 'a.srt', to: ['he'], chain, cache: false});
  assert.equal(res.outputs.length, 0);
  assert.match(res.reports[0].skipped, /already in Hebrew/);
});
