'use strict';

const fs = require('fs');
const path = require('path');

const PLACEHOLDER = /YOUR[-_ ]?API[-_ ]?KEY|^sk-\.\.\.|^x{3,}$|^$/i;

function parseDotEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, '');
    out[m[1]] = v;
  }
  return out;
}

const readIf = file => {
  try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
};

/**
 * Collect API keys and default settings.
 * Precedence for keys: real environment > .env > config.json.
 * Files are looked up in the current directory, then next to the tool.
 *
 * config.json may hold keys (ANTHROPIC_API_KEY, OPENAI_API_KEY, ...; the old "api_key"
 * still means Anthropic) and defaults: provider, model, to (or target_language), from,
 * genre, fallback, batchSize, concurrency, pricing.
 */
function loadConfig(cwd = process.cwd(), explicitFile) {
  const dirs = [...new Set([cwd, path.resolve(__dirname, '..')])];
  const env = {};
  let settings = {};
  const sources = [];

  const jsonFiles = explicitFile ? [explicitFile] : dirs.flatMap(d => ['config.json', 'translator_config.json'].map(f => path.join(d, f)));
  for (const file of jsonFiles.reverse()) {
    const text = readIf(file);
    if (text === null) continue;
    let data;
    try { data = JSON.parse(text.replace(/^﻿/, '')); } catch (err) { throw new Error(`${file} is not valid JSON: ${err.message}`); }
    sources.push(file);
    for (const [k, v] of Object.entries(data)) {
      if (/^[A-Z][A-Z0-9_]*$/.test(k)) { if (typeof v === 'string') env[k] = v; } else if (k === 'api_key') { if (typeof v === 'string') env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY || v; } else settings[k] = v;
    }
  }
  for (const d of [...dirs].reverse()) {
    const text = readIf(path.join(d, '.env'));
    if (text === null) continue;
    sources.push(path.join(d, '.env'));
    Object.assign(env, parseDotEnv(text));
  }
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && v !== '') env[k] = v;
  for (const k of Object.keys(env)) if (/(_KEY|_TOKEN)$/.test(k) && PLACEHOLDER.test(env[k])) delete env[k];

  if (settings.target_language && !settings.to) settings.to = settings.target_language;
  delete settings.target_language;
  delete settings.mode; // v3 "auto/standard/optimized": replaced by --provider / --model
  return {env, settings, sources};
}

/** Remember the model picked for a provider, in the config.json next to the tool (other entries are kept). */
function rememberModel(providerId, model, file = path.resolve(__dirname, '..', 'config.json')) {
  let data = {};
  const text = readIf(file);
  if (text !== null) data = JSON.parse(text.replace(/^﻿/, ''));
  data.models = {...(data.models || {}), [providerId]: model};
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return file;
}

module.exports = {loadConfig, parseDotEnv, rememberModel};
