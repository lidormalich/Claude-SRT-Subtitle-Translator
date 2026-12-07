'use strict';

const fs = require('fs');
const path = require('path');

const {PROVIDERS, resolveId} = require('./providers/registry');
const {fetchJSON} = require('./http');
const {defaultCacheDir} = require('./cache');
const {PRICES} = require('./cost');

const PRICE_SOURCE = 'https://openrouter.ai/api/v1/models';
const DAY = 24 * 3600 * 1000;

// Name of each first-party provider in the public price list.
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

/**
 * Public price list: {modelId: {price: [inputUSD, outputUSD] per million tokens, name, created}}.
 * Fetched without a key, kept for a day in the cache folder. Returns {} when offline.
 */
async function loadCatalog({cacheDir, maxAge = DAY, signal} = {}) {
  const file = path.join(cacheDir || defaultCacheDir(), 'model-prices.json');
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* none yet */ }
  if (cached && Date.now() - cached.time < maxAge) return cached.models;
  if (process.env.SRT_TRANSLATE_OFFLINE) return cached ? cached.models : {};
  try {
    const data = await fetchJSON(PRICE_SOURCE, {method: 'GET', timeout: 20000, signal});
    const models = {};
    for (const m of data.data || []) {
      const out = m.architecture && m.architecture.output_modalities;
      if (!m.id || (out && !out.includes('text'))) continue;
      const pin = Number(m.pricing && m.pricing.prompt);
      const pout = Number(m.pricing && m.pricing.completion);
      if (!(pin >= 0) || !(pout >= 0)) continue;
      models[m.id] = {price: [+(pin * 1e6).toFixed(4), +(pout * 1e6).toFixed(4)], name: m.name || m.id, created: m.created || 0};
    }
    if (!Object.keys(models).length) throw new Error('empty list');
    try {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, JSON.stringify({time: Date.now(), models}));
    } catch { /* cache is optional */ }
    return models;
  } catch {
    return cached ? cached.models : {};
  }
}

/**
 * Price of `model` at `providerId`: [input, output] USD per million tokens, or null when unknown.
 * Order: config.json "pricing" > built-in table > free/local > public list (first-party providers and OpenRouter only;
 * other gateways set their own prices, so theirs stay unknown rather than guessed).
 */
function findPrice(catalog, providerId, model, custom) {
  if (!model) return null;
  if (custom && custom[model]) return custom[model];
  if (PRICES[model]) return PRICES[model];
  const def = PROVIDERS[providerId] || {};
  if (def.free || /:free$/.test(model)) return [0, 0];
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

/**
 * True when the price comes from OpenRouter's public list for another provider, not from config.json, the built-in table
 * or a free engine: treat it as an estimate. For OpenRouter itself that list is what it bills, so it is exact.
 */
function isEstimate(providerId, model, custom) {
  const def = PROVIDERS[providerId] || {};
  return !(providerId === 'openrouter' || (custom && custom[model]) || PRICES[model] || def.free || /:free$/.test(String(model)));
}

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
 * @returns {{models: {id, name, price, created, isDefault}[], live: boolean, error: string|null}}
 *   live=false means the provider could not be asked and the built-in short list is shown instead.
 */
async function listModels(providerId, {env = process.env, apiKey, url, pricing, cacheDir, signal} = {}) {
  const id = resolveId(providerId);
  const def = PROVIDERS[id];
  if (!def || def.kind === 'mt') return {models: [], live: false, error: null};

  let key = apiKey || (def.env && env[def.env]) || '';
  let bearer = false;
  if (!key && id === 'anthropic' && env.ANTHROPIC_AUTH_TOKEN) { key = env.ANTHROPIC_AUTH_TOKEN; bearer = true; }
  key = String(key).split(',')[0].trim();
  const endpoint = url || (def.urlEnv && env[def.urlEnv]) || null;

  const catalog = def.free ? {} : await loadCatalog({cacheDir, signal});
  let rows = [];
  let live = true;
  let error = null;
  const needsKey = Boolean(def.env && !def.keyOptional && !def.free && !key && id !== 'openrouter');
  try {
    if (needsKey) throw new Error(`no API key yet: set ${def.env}`);
    if (id === 'openrouter') rows = Object.entries(catalog).map(([mid, m]) => ({id: mid, name: m.name, created: m.created}));
    else rows = await fetchList(id, def, {key, bearer, url: endpoint, signal});
    if (!rows.length) throw new Error('the provider returned no models');
  } catch (err) {
    live = false;
    error = err.message;
    rows = (def.models || (def.model ? [def.model] : [])).map(m => ({id: m}));
  }

  const seen = new Set();
  const models = [];
  for (const r of rows) {
    if (seen.has(r.id) || (NOT_CHAT.test(r.id) && r.id !== def.model)) continue;
    seen.add(r.id);
    models.push({id: r.id, name: r.name && r.name !== r.id ? r.name : null, created: r.created || 0, price: findPrice(catalog, id, r.id, pricing), approx: isEstimate(id, r.id, pricing), isDefault: r.id === def.model});
  }
  // The provider's default first, then the newest.
  models.sort((a, b) => (b.isDefault - a.isDefault) || (b.created - a.created));
  return {models, live, error, needsKey};
}

const formatPrice = (p, approx) => (!p ? 'price unknown' : p[0] === 0 && p[1] === 0 ? 'free' : `${approx ? '~' : ''}$${+p[0].toFixed(3)} in / $${+p[1].toFixed(3)} out per 1M tokens`);

module.exports = {listModels, loadCatalog, findPrice, isEstimate, formatPrice, modelsUrl, VENDOR};
