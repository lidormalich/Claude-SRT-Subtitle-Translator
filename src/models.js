'use strict';

const fs = require('fs');
const path = require('path');

const {PROVIDERS, resolveId} = require('./providers/registry');
const {fetchJSON} = require('./http');
const {defaultCacheDir} = require('./cache');
const {PRICES} = require('./cost');

const PRICE_SOURCE = 'https://openrouter.ai/api/v1/models';
const MODELS_SOURCE = 'https://models.dev/api.json';
const DAY = 24 * 3600 * 1000;

// Name of each provider in models.dev, a public list of every provider's own models and prices.
// Azure OpenAI is left out: its "models" are deployments the user names.
const MODELS_DEV = {
  anthropic: 'anthropic', gemini: 'google', openai: 'openai', deepseek: 'deepseek', mistral: 'mistral', grok: 'xai',
  cohere: 'cohere', perplexity: 'perplexity', qwen: 'alibaba', moonshot: 'moonshotai-cn', doubao: 'volcengine', mimo: 'xiaomi',
  zhipu: 'zhipuai', minimax: 'minimax-cn', stepfun: 'stepfun', hunyuan: 'tencent-tokenhub', groq: 'groq', cerebras: 'cerebras',
  nvidia: 'nvidia', siliconflow: 'siliconflow-cn', opencode: 'opencode', together: 'togetherai', fireworks: 'fireworks-ai',
};

// Name of each first-party provider in OpenRouter's list.
const VENDOR = {
  openai: 'openai', anthropic: 'anthropic', gemini: 'google', deepseek: 'deepseek', mistral: 'mistralai', grok: 'x-ai',
  cohere: 'cohere', perplexity: 'perplexity', qwen: 'qwen', moonshot: 'moonshotai', zhipu: 'z-ai', minimax: 'minimax',
  stepfun: 'stepfun', qianfan: 'baidu', hunyuan: 'tencent', doubao: 'bytedance', mimo: 'xiaomi',
};

// Models a provider lists that cannot translate text.
const NOT_CHAT = /embed|tts|whisper|transcri|speech|audio|realtime|image|dall-e|imagen|veo|sora|video|moderation|rerank|guard|ocr|aqa|robotics|computer-use|banana/i;

// Provider aliases that the public list knows under a versioned name.
const PRICE_ALIAS = {deepseek: {'deepseek-flash': 'deepseek-v4.1-flash'}};

const norm = s => String(s).toLowerCase().replace(/[._]/g, '-');

// OpenRouter's list: {modelId: {price: [inputUSD, outputUSD] per million tokens, name, created}}.
function fromOpenRouter(data) {
  const models = {};
  for (const m of data.data || []) {
    const out = m.architecture && m.architecture.output_modalities;
    if (!m.id || (out && !out.includes('text'))) continue;
    const pin = Number(m.pricing && m.pricing.prompt);
    const pout = Number(m.pricing && m.pricing.completion);
    if (!(pin >= 0) || !(pout >= 0)) continue;
    models[m.id] = {price: [+(pin * 1e6).toFixed(4), +(pout * 1e6).toFixed(4)], name: m.name || m.id, created: m.created || 0};
  }
  return models;
}

// models.dev, only the providers here: {providerId: {modelId: {price: [input, output] | null, name, created, old}}}.
function fromModelsDev(data) {
  const out = {};
  for (const [id, key] of Object.entries(MODELS_DEV)) {
    const listed = data[key] && data[key].models;
    if (!listed) continue;
    const models = {};
    for (const m of Object.values(listed)) {
      const mods = m.modalities && m.modalities.output;
      if (!m.id || (mods && !mods.includes('text'))) continue;
      const c = m.cost || {};
      const price = Number.isFinite(c.input) && Number.isFinite(c.output) && c.input >= 0 && c.output >= 0 ? [c.input, c.output] : null;
      models[m.id] = {price, name: m.name || m.id, created: Date.parse(m.release_date) / 1000 || 0, ...(m.status === 'deprecated' ? {old: true} : {})};
    }
    out[id] = models;
  }
  return out;
}

/** A public list, fetched without a key and kept for a day in the cache folder. Null when it cannot be read. */
async function publicList(name, url, shape, {cacheDir, maxAge = DAY, signal} = {}) {
  const file = path.join(cacheDir || defaultCacheDir(), name);
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* none yet */ }
  if (cached && Date.now() - cached.time < maxAge) return cached.models;
  if (process.env.SRT_TRANSLATE_OFFLINE) return cached ? cached.models : null;
  try {
    const models = shape(await fetchJSON(url, {method: 'GET', timeout: 20000, signal}));
    if (!Object.keys(models).length) throw new Error('empty list');
    try {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, JSON.stringify({time: Date.now(), models}));
    } catch { /* cache is optional */ }
    return models;
  } catch {
    return cached ? cached.models : null;
  }
}

/**
 * The public model and price lists, read together: {openrouter: OpenRouter's list, providers: models.dev's list for
 * each provider here}. A list that cannot be read (offline, SRT_TRANSLATE_OFFLINE) is empty.
 */
async function loadCatalog(opts = {}) {
  const [openrouter, providers] = await Promise.all([
    publicList('model-prices.json', PRICE_SOURCE, fromOpenRouter, opts),
    publicList('provider-models.json', MODELS_SOURCE, fromModelsDev, opts),
  ]);
  return {openrouter: openrouter || {}, providers: providers || {}};
}

/**
 * OpenRouter's price for `model` at `providerId`, or null. First-party providers and OpenRouter only:
 * other gateways set their own prices, so OpenRouter's would be a guess for them.
 */
function listedPrice(catalog, providerId, model) {
  if (!catalog) return null;
  if (providerId === 'openrouter') return catalog[model] ? catalog[model].price : null;
  const vendor = VENDOR[providerId];
  if (!vendor) return null;
  const want = norm((PRICE_ALIAS[providerId] || {})[model] || model);
  // "name-latest" points at the newest dated release of that name.
  const latest = /-latest$/.test(want) ? want.slice(0, -7) : null;
  let near = null;
  let newest = null;
  for (const [id, m] of Object.entries(catalog)) {
    if (!id.startsWith(vendor + '/') || id.includes(':')) continue;
    const tail = norm(id.slice(vendor.length + 1));
    if (tail === want) return m.price;
    if (latest && tail.startsWith(latest + '-') && /^[\d-]+$/.test(tail.slice(latest.length + 1)) && (!newest || m.created > newest.created)) newest = m;
    // "gpt-x-2026-01-01" at the provider is "gpt-x" in the list, and the other way round.
    if (!near && (want.startsWith(tail + '-') || tail.startsWith(want + '-')) && /^-?[\d-]+$/.test(want.length > tail.length ? want.slice(tail.length) : tail.slice(want.length))) near = m.price;
  }
  return near || (newest ? newest.price : null);
}

const samePrice = (a, b) => Boolean(a && b) && a[0] === b[0] && a[1] === b[1];
const paid = p => Boolean(p) && (p[0] > 0 || p[1] > 0);

/**
 * Price of `model` at `providerId`: {price: [input, output] USD per million tokens, or null when unknown; approx}.
 * `catalog` is loadCatalog()'s result, or OpenRouter's list alone.
 * Order: config.json "pricing" > free engines and models named "...:free" or "...-free" > the provider's own price in
 * models.dev > OpenRouter's list > the built-in table. The lists are read live, so new models and new prices need no
 * update here; the table is for when they cannot be read. models.dev comes first because OpenRouter shows its cheapest
 * host for open models, not the provider's price.
 * approx: the price comes from a public list, which the provider may bill differently. Not when the built-in table
 * agrees with it, and not for OpenRouter itself, whose list is what it bills.
 */
function priceInfo(catalog, providerId, model, custom) {
  const lists = catalog && catalog.openrouter && catalog.providers ? catalog : {openrouter: catalog || null, providers: {}};
  if (!model) return {price: null, approx: false};
  if (custom && custom[model]) return {price: custom[model], approx: false};
  const def = PROVIDERS[providerId] || {};
  if (def.free || /[:-]free$/.test(model)) return {price: [0, 0], approx: false};
  const own = (((lists.providers || {})[providerId] || {})[model] || {}).price;
  // A zero in models.dev is not taken as free: it also writes 0 for prices it does not know yet.
  const listed = (paid(own) && own) || listedPrice(lists.openrouter, providerId, model);
  const known = PRICES[model] || null;
  if (listed) return {price: listed, approx: providerId !== 'openrouter' && !samePrice(listed, known)};
  return {price: known, approx: false};
}

/** Price of `model` at `providerId`, or null when unknown. See priceInfo. */
const findPrice = (catalog, providerId, model, custom) => priceInfo(catalog, providerId, model, custom).price;

function modelsUrl(def, url) {
  const u = String(url || def.endpoint || '').replace(/\/+$/, '');
  if (!u || /[?&]api-version=/.test(u)) return null;
  if (/\/chat\/completions$/.test(u)) return u.replace(/\/chat\/completions$/, '/models');
  return (/\/v\d+$/.test(u) ? u : u + '/v1') + '/models';
}

async function fetchList(id, def, {key, bearer, url, signal}) {
  const opt = {method: 'GET', timeout: 20000, signal};
  if (def.kind === 'anthropic') {
    const headers = {'anthropic-version': '2023-06-01'};
    if (bearer) headers.Authorization = `Bearer ${key}`; else headers['x-api-key'] = key;
    const data = await fetchJSON('https://api.anthropic.com/v1/models?limit=1000', {...opt, headers});
    return (data.data || []).map(m => ({id: m.id, name: m.display_name, created: Date.parse(m.created_at) / 1000 || 0}));
  }
  if (def.kind === 'gemini') {
    const base = (url || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
    const data = await fetchJSON(`${base}/models?pageSize=1000`, {...opt, headers: {'x-goog-api-key': key}});
    return (data.models || []).filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
      .map(m => ({id: String(m.name).replace(/^models\//, ''), name: m.displayName}));
  }
  const target = modelsUrl(def, url);
  if (!target) return [];
  const headers = {};
  if (key) { if (def.authHeader) headers[def.authHeader] = key; else headers.Authorization = `Bearer ${key}`; }
  const data = await fetchJSON(target, {...opt, headers});
  const rows = Array.isArray(data) ? data : data.data || data.models || [];
  return rows.map(m => (typeof m === 'string' ? {id: m} : {id: m.id || m.name, name: m.display_name || m.name, created: m.created || 0})).filter(m => m.id);
}

/**
 * Models the provider offers right now, each with its price when known.
 * @returns {{models: {id, name, price, approx, created, isDefault}[], live: boolean, error: string|null, needsKey: boolean, source: string}}
 *   source: 'live' (asked the provider), 'public' (the provider's current models from models.dev, when the provider
 *   could not be asked: no key yet, or it lists no models) or 'built-in' (the short list here, when neither works).
 */
async function listModels(providerId, {env = process.env, apiKey, url, pricing, cacheDir, signal} = {}) {
  const id = resolveId(providerId);
  const def = PROVIDERS[id];
  if (!def || def.kind === 'mt') return {models: [], live: false, error: null, needsKey: false, source: 'built-in'};

  let key = apiKey || (def.env && env[def.env]) || '';
  let bearer = false;
  if (!key && id === 'anthropic' && env.ANTHROPIC_AUTH_TOKEN) { key = env.ANTHROPIC_AUTH_TOKEN; bearer = true; }
  key = String(key).split(',')[0].trim();
  const endpoint = url || (def.urlEnv && env[def.urlEnv]) || null;

  const catalog = def.free ? {openrouter: {}, providers: {}} : await loadCatalog({cacheDir, signal});
  const listed = catalog.providers[id] || {};
  let rows = [];
  let source = 'live';
  let error = null;
  const needsKey = Boolean(def.env && !def.keyOptional && !def.free && !key && id !== 'openrouter');
  try {
    if (needsKey) throw new Error(`no API key yet: set ${def.env}`);
    if (id === 'openrouter') rows = Object.entries(catalog.openrouter).map(([mid, m]) => ({id: mid, name: m.name, created: m.created}));
    else rows = await fetchList(id, def, {key, bearer, url: endpoint, signal});
    if (!rows.length) throw new Error('the provider returned no models');
  } catch (err) {
    error = err.message;
    const all = Object.entries(listed).map(([mid, m]) => ({id: mid, name: m.name, created: m.created, old: m.old}));
    // Retired models are left out, unless the list marks every model retired: then it is out of date, not the models.
    rows = all.some(r => !r.old) ? all.filter(r => !r.old) : all;
    source = rows.length ? 'public' : 'built-in';
    if (!rows.length) rows = (def.models || []).map(m => ({id: m}));
    if (def.model && !rows.some(r => r.id === def.model)) rows.unshift({id: def.model});
  }

  const seen = new Set();
  const models = [];
  for (const r of rows) {
    if (seen.has(r.id) || (NOT_CHAT.test(r.id) && r.id !== def.model)) continue;
    seen.add(r.id);
    const {price, approx} = priceInfo(catalog, id, r.id, pricing);
    // Provider lists often give only the id: the public list adds a readable name and a date to sort by.
    const pub = listed[r.id] || {};
    const name = r.name || pub.name;
    models.push({id: r.id, name: name && name !== r.id ? name : null, created: r.created || pub.created || 0, price, approx, isDefault: r.id === def.model});
  }
  // The provider's default first, then the newest.
  models.sort((a, b) => (b.isDefault - a.isDefault) || (b.created - a.created));
  return {models, live: source === 'live', error, needsKey, source};
}

const formatPrice = (p, approx) => (!p ? 'price unknown' : p[0] === 0 && p[1] === 0 ? 'free' : `${approx ? '~' : ''}$${+p[0].toFixed(3)} in / $${+p[1].toFixed(3)} out per 1M tokens`);

module.exports = {listModels, loadCatalog, findPrice, priceInfo, formatPrice, modelsUrl, VENDOR, MODELS_DEV, fromModelsDev};
