'use strict';

const {withRetry, pool, HttpError, TruncatedError} = require('./http');
const {JobCache} = require('./cache');
const {systemPrompt, userMessage, parseTranslations, extractJSON, analysisPrompt} = require('./prompt');
const {isTrivial, checkTranslation, splitLeadTags, wrapText, addRtlMarks, plain} = require('./validate');

const DEFAULTS = {batchSize: 30, contextBefore: 8, contextAfter: 3, concurrency: 3, sceneGap: 4000, maxLineLength: 42};

/** Group pending cue indices into batches, preferring to cut where the dialogue pauses. */
function makeBatches(pending, times, batchSize, sceneGap) {
  const batches = [];
  let cur = [];
  for (const i of pending) {
    const prev = cur[cur.length - 1];
    if (cur.length) {
      const jump = i !== prev + 1;
      const gap = times && times[i] && times[prev] ? times[i].start - (times[prev].end ?? times[prev].start) : 0;
      if (cur.length >= batchSize || (jump && cur.length >= batchSize / 3) || (gap > sceneGap && cur.length >= batchSize / 3)) {
        batches.push(cur);
        cur = [];
      }
    }
    cur.push(i);
  }
  if (cur.length) batches.push(cur);
  return batches;
}

const tidy = t => t.replace(/\r\n?/g, '\n').replace(/\\N/g, '\n').split('\n').map(l => l.trim()).filter(Boolean).join('\n');

/**
 * Translate cue texts. Never changes the number or order of cues.
 *
 * @param {string[]} texts
 * @param {object} o  {chain, from, to, genre, description, instructions, glossary, times, cache,
 *                     existing, batchSize, contextBefore, contextAfter, concurrency, wrap,
 *                     maxLineLength, rtlMarks, signal, onProgress, onEvent}
 *   chain: providers to try in order (first is primary, the rest are fallbacks).
 *   existing: optional array of already-final texts (null = translate this one).
 */
async function translateTexts(texts, o) {
  const opt = {...DEFAULTS, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))};
  const {chain, from = 'auto', to} = opt;
  const cache = opt.cache || new JobCache('none', {enabled: false});
  const emit = opt.onEvent || (() => {});
  const n = texts.length;

  const parts = texts.map(splitLeadTags);
  const body = parts.map(p => p.body);
  const keys = body.map((t, i) => JobCache.lineKey(body[i - 1], t, body[i + 1]));
  const result = new Array(n).fill(null);
  const final = new Array(n).fill(null);
  const stats = {total: n, fromCache: 0, failed: [], flagged: [], errors: [], usage: {input: 0, output: 0, cached: 0, requests: 0}, byProvider: {}};

  const pending = [];
  for (let i = 0; i < n; i++) {
    if (opt.existing && opt.existing[i] != null) final[i] = opt.existing[i];
    else if (isTrivial(body[i])) result[i] = body[i];
    else if (cache.get(keys[i]) !== undefined) { result[i] = cache.get(keys[i]); stats.fromCache++; } else pending.push(i);
  }

  let done = n - pending.length;
  const progress = () => opt.onProgress && opt.onProgress(done, n);
  progress();

  const commit = (i, text, prov, keep = true) => {
    result[i] = text;
    if (keep) cache.set(keys[i], text);
    if (prov) stats.byProvider[prov.id] = (stats.byProvider[prov.id] || 0) + 1;
    done++;
  };

  const system = systemPrompt({from, to, genre: opt.genre, description: opt.description, glossary: opt.glossary, instructions: opt.instructions});
  const abort = new AbortController();
  const signal = opt.signal ? AbortSignal.any([opt.signal, abort.signal]) : abort.signal;
  const onRetry = prov => (err, attempt, wait) => emit(`${prov.label}: ${err.message.slice(0, 120)} (retry ${attempt} in ${Math.round(wait / 1000)}s)`);

  async function askLLM(prov, idxs, candidates) {
    const first = idxs[0];
    const last = idxs[idxs.length - 1];
    const before = [];
    for (let j = Math.max(0, first - opt.contextBefore); j < first; j++) {
      const row = {source: body[j]};
      if (result[j] != null && result[j] !== body[j]) row.translation = result[j];
      before.push(row);
    }
    const user = userMessage({
      items: idxs.map((i, k) => ({id: k + 1, text: body[i]})),
      before,
      after: body.slice(last + 1, last + 1 + opt.contextAfter),
    });
    const res = await withRetry(() => prov.chat({system, user, signal}), {signal, onRetry: onRetry(prov)});
    stats.usage.requests++;
    stats.usage.input += res.usage.input || 0;
    stats.usage.output += res.usage.output || 0;
    stats.usage.cached += res.usage.cached || 0;
    if (opt.onRaw) opt.onRaw({provider: prov.id, user, response: res.text});
    const map = parseTranslations(res.text);
    const out = new Map();
    idxs.forEach((i, k) => {
      const t = map.get(k + 1);
      if (typeof t !== 'string') return;
      const clean = tidy(t);
      if (checkTranslation(body[i], clean, to)) return void candidates.set(i, clean);
      out.set(i, clean);
    });
    return out;
  }

  async function askMT(prov, idxs, candidates) {
    // MT engines know nothing about tags or line structure: send plain lines, restore the rest here.
    const units = [];
    const plan = idxs.map(i => {
      const wrapper = body[i].match(/^<([ibu])>([\s\S]*)<\/\1>$/i);
      const lines = plain(wrapper ? wrapper[2] : body[i]).split('\n').map(l => l.trim()).filter(Boolean);
      // Keep the line structure when each line stands alone (two speakers, or complete sentences);
      // otherwise translate the cue as one sentence and re-wrap it afterwards.
      const separate = lines.length > 1 && (lines.some(l => /^[-–—]/.test(l)) || lines.slice(0, -1).every(l => /[.!?…:"”]$/.test(l)));
      const mine = separate ? lines : [lines.join(' ')];
      const dashes = mine.map(l => (l.match(/^[-–—]\s*/) || [''])[0]);
      const at = units.length;
      units.push(...mine.map((l, k) => l.slice(dashes[k].length)));
      return {i, at, count: mine.length, dashes, tag: wrapper && wrapper[1]};
    });
    const translated = [];
    for (let s = 0; s < units.length; s += prov.chunk) {
      const slice = units.slice(s, s + prov.chunk);
      const got = await withRetry(() => prov.translateLines(slice, {from, to, signal}), {signal, onRetry: onRetry(prov)});
      stats.usage.requests++;
      translated.push(...got);
    }
    const out = new Map();
    for (const p of plan) {
      let t = tidy(translated.slice(p.at, p.at + p.count).map((l, k) => (p.dashes[k] ? p.dashes[k] + l.trim().replace(/^[-–—]\s*/, '') : l)).join('\n'));
      if (p.tag) t = `<${p.tag}>${t}</${p.tag}>`;
      if (checkTranslation(body[p.i], t, to)) candidates.set(p.i, t);
      else out.set(p.i, t);
    }
    return out;
  }

  async function solve(prov, idxs, depth, candidates) {
    if (prov.kind === 'mt') return askMT(prov, idxs, candidates);
    let got;
    try {
      got = await askLLM(prov, idxs, candidates);
    } catch (err) {
      if (!(err instanceof TruncatedError) || idxs.length < 2) throw err;
      const mid = Math.ceil(idxs.length / 2);
      const a = await solve(prov, idxs.slice(0, mid), depth, candidates);
      const b = await solve(prov, idxs.slice(mid), depth, candidates);
      return new Map([...a, ...b]);
    }
    const missing = idxs.filter(i => !got.has(i));
    // Ask again only for what is missing or failed validation, never for the whole batch.
    if (missing.length && depth < 2) {
      emit(`${prov.label}: ${missing.length} of ${idxs.length} lines missing or suspect, asking again`);
      for (const [i, t] of await solve(prov, missing, depth + 1, candidates)) got.set(i, t);
    }
    return got;
  }

  let anySuccess = stats.fromCache > 0;
  async function runBatch(idxs) {
    let remaining = idxs;
    const candidates = new Map();
    let lastErr = null;
    for (let c = 0; c < chain.length && remaining.length; c++) {
      const prov = chain[c];
      try {
        const got = await solve(prov, remaining, 0, candidates);
        for (const [i, t] of got) commit(i, t, prov);
        if (got.size) anySuccess = true;
        remaining = remaining.filter(i => !got.has(i));
      } catch (err) {
        if (signal.aborted) throw err;
        lastErr = err;
        const config = err instanceof HttpError && ([401, 403, 404].includes(err.status) || (err.status === 400 && !anySuccess));
        if (config && c === chain.length - 1) {
          // Wrong key, wrong model name, no access: stop now instead of writing a file full of untranslated text.
          const fatal = new Error(`${prov.label}${prov.model ? ` (${prov.model})` : ''} rejected the request: ${err.message}`);
          fatal.fatal = true;
          abort.abort(fatal);
          throw fatal;
        }
        emit(`${prov.label} failed: ${err.message.slice(0, 160)}${c + 1 < chain.length ? ` → trying ${chain[c + 1].label}` : ''}`);
      }
      progress();
    }
    for (const i of remaining) {
      if (candidates.has(i)) {
        commit(i, candidates.get(i), null, false);
        stats.flagged.push(i);
      } else {
        commit(i, body[i], null, false);
        stats.failed.push(i);
      }
    }
    if (remaining.length && lastErr) stats.errors.push(lastErr.message);
    cache.save();
    progress();
  }

  const primary = chain[0];
  const size = primary.kind === 'mt' ? Math.max(opt.batchSize, 60) : opt.batchSize;
  const batches = makeBatches(pending, opt.times, size, opt.sceneGap);
  try {
    await pool(batches, primary.kind === 'mt' ? Math.min(opt.concurrency, 2) : opt.concurrency, runBatch);
  } finally {
    cache.save();
  }

  if (pending.length && stats.failed.length === pending.length) {
    // Not one line came back: writing a "translated" file of pure source text would only hide the failure.
    const err = new Error(`Nothing was translated: ${stats.errors[0] || 'every response was unusable'}`);
    err.fatal = true;
    throw err;
  }

  for (let i = 0; i < n; i++) {
    if (final[i] != null) continue;
    let t = result[i];
    if (!isTrivial(body[i]) && !stats.failed.includes(i)) {
      if (opt.wrap !== false) t = wrapText(t, opt.maxLineLength);
      if (opt.rtlMarks) t = addRtlMarks(t, to);
    }
    final[i] = parts[i].lead + t;
  }
  stats.failed.sort((a, b) => a - b);
  stats.flagged.sort((a, b) => a - b);
  return {translations: final, stats};
}

/**
 * One pass over the whole title to learn who is who before translating:
 * summary, characters with gender, recurring terms. Cached with the job.
 */
async function analyze(texts, o) {
  const prov = o.chain.find(p => p.kind === 'llm');
  const real = texts.map(t => plain(t).replace(/\n/g, ' ')).filter(t => !isTrivial(t));
  if (!prov || real.length < 40) return null;
  if (o.cache && o.cache.analysis) return {...o.cache.analysis, usage: null};

  const LIMIT = 90000;
  let sample = real.join('\n');
  if (sample.length > LIMIT) {
    // Too long for one request: take evenly spaced stretches so the whole arc is represented.
    const chunks = 12;
    const per = Math.floor(real.length / chunks);
    const picked = [];
    for (let c = 0; c < chunks; c++) {
      let len = 0;
      for (let i = c * per; i < (c + 1) * per && len < LIMIT / chunks; i++) { picked.push(real[i]); len += real[i].length + 1; }
      picked.push('[…]');
    }
    sample = picked.join('\n');
  }
  try {
    const {system} = analysisPrompt({from: o.from, to: o.to, description: o.description});
    const res = await withRetry(() => prov.chat({system, user: sample, signal: o.signal}), {signal: o.signal, retries: 2});
    const data = extractJSON(res.text);
    if (!data || Array.isArray(data)) return null;
    const str = v => (typeof v === 'string' ? v.trim() : '');
    const brief = {
      summary: str(data.summary),
      register: str(data.register),
      characters: (Array.isArray(data.characters) ? data.characters : []).filter(c => c && str(c.name)).slice(0, 30)
        .map(c => ({name: str(c.name), target: str(c.target), gender: /^(male|female)$/i.test(str(c.gender)) ? str(c.gender).toLowerCase() : '', note: str(c.note)})),
      terms: (Array.isArray(data.terms) ? data.terms : []).filter(t => t && str(t.source) && str(t.target)).slice(0, 40)
        .map(t => ({source: str(t.source), target: str(t.target)})),
    };
    if (o.cache) { o.cache.analysis = brief; o.cache.save(); }
    return {...brief, usage: res.usage};
  } catch (err) {
    if (o.signal?.aborted) throw err;
    if (o.onEvent) o.onEvent(`Pre-analysis skipped: ${err.message.slice(0, 120)}`);
    return null;
  }
}

/** Entries already in `base` win, so a hand-edited or season-wide glossary stays authoritative. */
function mergeGlossary(base, extra) {
  if (!base) return extra || null;
  if (!extra) return base;
  const out = {summary: extra.summary || base.summary || '', register: base.register || extra.register || '', characters: [...(base.characters || [])], terms: [...(base.terms || [])]};
  const names = new Set(out.characters.map(c => c.name.toLowerCase()));
  for (const c of extra.characters || []) if (!names.has(c.name.toLowerCase())) out.characters.push(c);
  const terms = new Set(out.terms.map(t => t.source.toLowerCase()));
  for (const t of extra.terms || []) if (!terms.has(t.source.toLowerCase())) out.terms.push(t);
  return out;
}

/** Rough size of a job, for --dry-run. */
function estimate(texts, o) {
  const real = texts.filter(t => !isTrivial(t));
  const chars = real.reduce((s, t) => s + t.length, 0);
  const batches = Math.ceil(real.length / (o.batchSize || DEFAULTS.batchSize));
  const perBatchOverhead = 650 + (o.contextBefore ?? DEFAULTS.contextBefore) * 25;
  const input = Math.round(chars / 3.3 + real.length * 8 + batches * perBatchOverhead + (o.analyze ? chars / 3.3 + 400 : 0));
  const output = Math.round(chars / 2.4 + real.length * 8 + (o.analyze ? 700 : 0));
  return {cues: texts.length, toTranslate: real.length, chars, batches, input, output};
}

module.exports = {translateTexts, analyze, mergeGlossary, estimate, makeBatches, DEFAULTS};
