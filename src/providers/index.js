'use strict';

const {PROVIDERS, resolveId} = require('./registry');
const llm = require('./llm');
const mt = require('./mt');
const {HttpError} = require('../http');

/** How to add the key for a provider, in one sentence. */
function keyHelp(id) {
  const def = PROVIDERS[id];
  return `${def.label} needs an API key. Add a line ${def.env}=your-key to a .env file in this folder (or set it in the environment or config.json), or pass --api-key.${def.keyUrl ? ` Get a key: ${def.keyUrl}` : ''}`;
}

/**
 * Build a ready-to-call provider.
 * @param {string} spec  "id" or "id:model" (e.g. "openai:gpt-6-luna")
 * @param {object} opts  {env, apiKey, url, model, temperature, effort, region}
 *   env: merged process.env + .env + config.json keys. apiKey/url/model override it.
 */
function createProvider(spec, opts = {}) {
  const [rawId, ...rest] = String(spec).split(':');
  const id = resolveId(rawId);
  if (!id) throw new Error(`Unknown provider "${rawId}". Run with --list-providers to see all of them.`);
  const def = PROVIDERS[id];
  const env = opts.env || process.env;

  const model = opts.model || rest.join(':') || def.model;
  const url = opts.url || (def.urlEnv && env[def.urlEnv]) || def.endpoint || null;
  let bearer = false;
  let keyValue = opts.apiKey || (def.env && env[def.env]) || '';
  if (!keyValue && id === 'anthropic' && env.ANTHROPIC_AUTH_TOKEN) {
    keyValue = env.ANTHROPIC_AUTH_TOKEN;
    bearer = true;
  }
  // Several keys separated by commas rotate when one hits its quota.
  const keys = String(keyValue).split(',').map(s => s.trim()).filter(Boolean);

  if (def.needsUrl && !url) {
    throw new Error(`${def.label} needs a server URL: pass --url or set ${def.urlEnv}.`);
  }
  if (def.kind !== 'mt' && !model) {
    throw new Error(`${def.label} has no default model: pass --model <name>.`);
  }
  if (def.env && !def.keyOptional && !def.free && !keys.length) {
    throw new Error(keyHelp(id));
  }

  let keyIndex = 0;
  const withKey = async fn => {
    for (let tries = 0; ; tries++) {
      try {
        return await fn(keys[keyIndex] || '');
      } catch (err) {
        const quota = err instanceof HttpError && [401, 403, 429].includes(err.status);
        if (!quota || tries >= keys.length - 1) throw err;
        keyIndex = (keyIndex + 1) % keys.length;
      }
    }
  };

  const base = {id, label: def.label, kind: def.kind === 'mt' ? 'mt' : 'llm', model: model || null, fallback: def.fallback || null};

  if (def.kind === 'mt') {
    const engine = mt.engines[id];
    return {
      ...base,
      chunk: mt.CHUNK[id] || 20,
      translateLines: (lines, o) => withKey(key => engine(lines, {...o, key, url, model, region: opts.region || env.AZURE_TRANSLATOR_REGION})),
    };
  }

  const fullModel = id === 'yandex' && !model.startsWith('gpt://') ? `gpt://${env[def.folderEnv] || ''}/${model}/latest` : model;
  return {
    ...base,
    chat: ({system, user, signal}) => withKey(key => llm[def.kind]({
      system, user, signal, key, bearer, url, spec: def, model: fullModel,
      temperature: opts.temperature, effort: opts.effort,
    })),
  };
}

function listProviders() {
  return Object.entries(PROVIDERS).map(([id, d]) => ({
    id, label: d.label, kind: d.kind === 'mt' ? 'mt' : 'llm', model: d.model || null, models: d.models || null,
    env: d.env || null, keyUrl: d.keyUrl || null, needsKey: Boolean(d.env && !d.keyOptional && !d.free), urlEnv: d.urlEnv || null, free: Boolean(d.free), keyOptional: Boolean(d.keyOptional), freeTier: Boolean(d.freeTier),
  }));
}

module.exports = {createProvider, listProviders, keyHelp, resolveId, PROVIDERS};
