'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {findPrice, priceInfo, modelsUrl, formatPrice} = require('../src/models');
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
