'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {findPrice, priceInfo, modelsUrl, formatPrice, listModels, fromModelsDev, MODELS_DEV} = require('../src/models');
const {PROVIDERS} = require('../src/providers/registry');
const {PRICES} = require('../src/cost');
const {NOTES_FILE, findNotes, notesPath, loadNotes, saveNotes, countNotes} = require('../src/series');

const catalog = {
  'openai/gpt-x': {price: [1, 4]},
  'openai/gpt-x:batch': {price: [0.5, 2]},
  'google/gemini-y-1017': {price: [2, 8]},
  'vendor/model:free': {price: [0, 0]},
};

test('price lookup: first-party providers match the public list, gateways stay unknown', () => {
  assert.deepStrictEqual(findPrice(catalog, 'openai', 'gpt-x'), [1, 4]);
  assert.deepStrictEqual(findPrice(catalog, 'openai', 'gpt-x-2026-01-01'), [1, 4]);
  assert.deepStrictEqual(findPrice(catalog, 'gemini', 'gemini-y'), [2, 8]);
  assert.deepStrictEqual(findPrice(catalog, 'openrouter', 'openai/gpt-x'), [1, 4]);
  assert.strictEqual(findPrice(catalog, 'groq', 'openai/gpt-x'), null);
  assert.strictEqual(findPrice(catalog, 'openai', 'gpt-xl'), null);
  assert.deepStrictEqual(findPrice(catalog, 'openrouter', 'vendor/model:free'), [0, 0]);
  assert.deepStrictEqual(findPrice(catalog, 'openai', 'gpt-x', {'gpt-x': [9, 9]}), [9, 9], 'config.json pricing wins');
  assert.strictEqual(formatPrice(null), 'price unknown');
  assert.strictEqual(formatPrice([0, 0]), 'free');
  // The public list is OpenRouter's own price list: exact there, an estimate for other providers.
  assert.strictEqual(priceInfo(catalog, 'openrouter', 'openai/gpt-x').approx, false);
  assert.strictEqual(priceInfo(catalog, 'openai', 'gpt-x').approx, true);
  assert.strictEqual(priceInfo(catalog, 'openai', 'gpt-x', {'gpt-x': [9, 9]}).approx, false, 'config.json pricing is exact');
  assert.deepStrictEqual(priceInfo(catalog, 'gtx', 'whatever'), {price: [0, 0], approx: false}, 'free engine');
});

test('price lookup: the live list beats the built-in table, which is kept for when the list cannot be read', () => {
  const [model, table] = Object.entries(PRICES)[0];
  const raised = [table[0] * 2, table[1] * 2];
  const same = {[`anthropic/${model}`]: {price: table}};
  const changed = {[`anthropic/${model}`]: {price: raised}, 'anthropic/claude-next-9': {price: [7, 35]}};

  assert.deepStrictEqual(priceInfo(same, 'anthropic', model), {price: table, approx: false}, 'list and table agree: exact');
  assert.deepStrictEqual(priceInfo(changed, 'anthropic', model), {price: raised, approx: true}, 'a new price needs no update');
  assert.deepStrictEqual(priceInfo(changed, 'anthropic', 'claude-next-9'), {price: [7, 35], approx: true}, 'a new model needs no update');
  assert.deepStrictEqual(priceInfo({}, 'anthropic', model), {price: table, approx: false}, 'offline: the built-in table');
  assert.deepStrictEqual(priceInfo(null, 'anthropic', model), {price: table, approx: false});
  assert.deepStrictEqual(priceInfo(changed, 'anthropic', model, {[model]: [1, 1]}), {price: [1, 1], approx: false}, 'config.json still wins');
});

test('models.dev: each provider\'s own models and prices', () => {
  const lists = fromModelsDev({
    groq: {models: {
      'openai/gpt-oss-20b': {id: 'openai/gpt-oss-20b', name: 'GPT OSS 20B', release_date: '2025-08-05', cost: {input: 0.1, output: 0.5}, modalities: {output: ['text']}},
      'whisper-large-v3': {id: 'whisper-large-v3', cost: {input: 1, output: 1}, modalities: {output: ['audio']}},
      'llama-old': {id: 'llama-old', status: 'deprecated', cost: {input: 0.5, output: 0.5}},
      'no-price': {id: 'no-price'},
    }},
    'someone-else': {models: {x: {id: 'x', cost: {input: 1, output: 1}}}},
  });
  assert.deepStrictEqual(Object.keys(lists), ['groq'], 'only providers this tool has');
  assert.deepStrictEqual(lists.groq['openai/gpt-oss-20b'], {price: [0.1, 0.5], name: 'GPT OSS 20B', created: Date.parse('2025-08-05') / 1000});
  assert.strictEqual(lists.groq['whisper-large-v3'], undefined, 'not a text model');
  assert.strictEqual(lists.groq['llama-old'].old, true);
  assert.strictEqual(lists.groq['no-price'].price, null);
  for (const id of Object.keys(MODELS_DEV)) assert.ok(PROVIDERS[id], `${id} is a provider here`);

  const both = {
    openrouter: {'deepseek/deepseek-z': {price: [0.09, 0.18]}, 'cohere/command-z': {price: [0.3, 1.5]}},
    providers: {
      deepseek: {'deepseek-z': {price: [0.15, 0.6]}},
      cohere: {'command-z': {price: [0, 0]}},
      groq: lists.groq,
      nvidia: {'nemo-x': {price: [0, 0]}},
    },
  };
  assert.deepStrictEqual(priceInfo(both, 'deepseek', 'deepseek-z'), {price: [0.15, 0.6], approx: true}, 'the provider\'s own price, not OpenRouter\'s cheapest host');
  assert.deepStrictEqual(priceInfo(both, 'groq', 'openai/gpt-oss-20b'), {price: [0.1, 0.5], approx: true}, 'gateways have a price now');
  assert.deepStrictEqual(priceInfo(both, 'cohere', 'command-z').price, [0.3, 1.5], 'a zero loses to a real price elsewhere');
  assert.strictEqual(priceInfo(both, 'nvidia', 'nemo-x').price, null, 'a zero alone may be a price not known yet: not "free"');
  assert.deepStrictEqual(priceInfo(both, 'opencode', 'some-model-free').price, [0, 0], 'free by name');
  assert.deepStrictEqual(findPrice(both, 'openrouter', 'deepseek/deepseek-z'), [0.09, 0.18]);
  assert.strictEqual(findPrice(both, 'groq', 'unknown-model'), null);
});

test('model list without a key: the provider\'s current models from the public list', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lists-'));
  const save = (name, models) => fs.writeFileSync(path.join(dir, name), JSON.stringify({time: Date.now(), models}));
  save('model-prices.json', {});
  save('provider-models.json', {groq: {
    'new-model': {price: [0.2, 0.4], name: 'New Model', created: 2000},
    'older-model': {price: [0.1, 0.2], name: 'Older Model', created: 1000},
    'gone-model': {price: [1, 1], name: 'Gone', created: 3000, old: true},
  }});
  const out = await listModels('groq', {env: {}, cacheDir: dir});
  assert.strictEqual(out.source, 'public');
  assert.strictEqual(out.live, false);
  assert.strictEqual(out.needsKey, true);
  assert.deepStrictEqual(out.models.map(m => m.id), [PROVIDERS.groq.model, 'new-model', 'older-model'], 'the default first, then the newest; retired models left out');
  assert.deepStrictEqual(out.models[1].price, [0.2, 0.4]);
  assert.strictEqual(out.models[1].name, 'New Model');

  const none = await listModels('cerebras', {env: {}, cacheDir: dir});
  assert.strictEqual(none.source, 'built-in', 'not in the public list: the built-in one');

  // A list where every model is marked retired is out of date: better those names than none.
  save('provider-models.json', {perplexity: {sonar: {price: [1, 1], name: 'Sonar', created: 1, old: true}}});
  assert.deepStrictEqual((await listModels('perplexity', {env: {}, cacheDir: dir})).models.map(m => m.id), ['sonar']);
  fs.rmSync(dir, {recursive: true, force: true});
});

test('models endpoint is derived from the chat endpoint', () => {
  assert.strictEqual(modelsUrl({endpoint: 'https://api.openai.com/v1/chat/completions'}), 'https://api.openai.com/v1/models');
  assert.strictEqual(modelsUrl({}, 'http://localhost:11434/v1'), 'http://localhost:11434/v1/models');
  assert.strictEqual(modelsUrl({}, 'http://localhost:8080'), 'http://localhost:8080/v1/models');
  assert.strictEqual(modelsUrl({}, 'https://x.openai.azure.com/openai/deployments/d/chat/completions?api-version=1'), null);
});

test('series notes live in the series folder and are shared from the parent', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-'));
  const s1 = path.join(root, 'Show', 'Season 1');
  const s2 = path.join(root, 'Show', 'Season 2');
  fs.mkdirSync(s1, {recursive: true});
  fs.mkdirSync(s2, {recursive: true});
  assert.strictEqual(findNotes(s1), null);
  assert.strictEqual(notesPath(s1), path.join(s1, NOTES_FILE));
  assert.strictEqual(notesPath(path.join(root, 'my.json')), path.join(root, 'my.json'));

  const showFile = path.join(root, 'Show', NOTES_FILE);
  const he = {register: 'casual', characters: [{name: 'Dana', target: 'דנה', gender: 'female', note: ''}], terms: []};
  assert.strictEqual(saveNotes(showFile, {he, ru: null}), true);
  assert.strictEqual(saveNotes(showFile, {he, ru: null}), false, 'unchanged notes are not rewritten');
  assert.strictEqual(findNotes(s1), showFile);
  assert.strictEqual(findNotes(s2), showFile);
  assert.deepStrictEqual(loadNotes(showFile, ['he', 'ru']), {he, ru: null});
  assert.deepStrictEqual(countNotes(showFile), {characters: 1, terms: 0});

  // A season's own file wins, and saving one language keeps the others.
  saveNotes(path.join(s2, NOTES_FILE), {ru: {register: '', characters: [], terms: [{source: 'Hub', target: 'Хаб'}]}});
  assert.strictEqual(findNotes(s2), path.join(s2, NOTES_FILE));
  saveNotes(path.join(s2, NOTES_FILE), {he});
  assert.deepStrictEqual(Object.keys(loadNotes(path.join(s2, NOTES_FILE), ['he', 'ru'])).filter(k => loadNotes(path.join(s2, NOTES_FILE), ['he', 'ru'])[k]), ['he', 'ru']);
  fs.rmSync(root, {recursive: true, force: true});
});
