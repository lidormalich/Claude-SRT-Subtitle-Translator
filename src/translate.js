'use strict';

const fs = require('fs');
const path = require('path');

const {decodeBuffer} = require('./encoding');
const formats = require('./formats');
const {normalizeLang, langName, guessLanguage, LANGUAGES} = require('./languages');
const {JobCache, sha} = require('./cache');
const {translateTexts, analyze, mergeGlossary, estimate} = require('./pipeline');
const {costOf} = require('./cost');

const SUB_EXT = new Set(['.srt', '.vtt', '.ass', '.ssa', '.lrc']);

/** "Movie.en.srt" -> "Movie": drop a trailing source-language tag so the output is "Movie.he.srt", not "Movie.en.he.srt". */
function baseName(filename, from) {
  const stem = path.basename(filename, path.extname(filename));
  const m = stem.match(/^(.+)\.([A-Za-z]{2,8}(?:-[A-Za-z]{2,4})?)$/);
  if (!m) return stem;
  const tag = m[2].toLowerCase();
  const isSource = ['en', 'eng', 'english'].includes(tag) || (from && from !== 'auto' && normalizeLang(tag) === from);
  return isSource ? m[1] : stem;
}

function outputName(filename, to, {format, bilingual} = {}) {
  return `${baseName(filename)}.${to}${bilingual ? '.bilingual' : ''}.${format}`;
}

/** Is this file itself an output of ours for one of the targets? (also recognises v3's "name.HEBREW.srt") */
function isOutputFile(filename, targets) {
  const lower = filename.toLowerCase();
  return targets.some(to => {
    const tags = [to, (LANGUAGES[to] || '').toLowerCase()].filter(Boolean);
    return tags.some(t => new RegExp(`\\.${t.replace(/[^a-z0-9-]/g, '')}(\\.bilingual)?\\.[a-z0-9]+$`).test(lower));
  });
}

/**
 * Translate one subtitle document held in memory.
 * @param {object} job {buffer|content, filename, to: string[], from, chain, ...options}
 * @returns {{outputs: {name, content, to}[], reports: object[], encoding, format, cues}}
 */
async function translateContent(job) {
  const decoded = job.content !== undefined ? {text: job.content, encoding: 'utf-8'} : decodeBuffer(job.buffer, job.encoding);
  const doc = formats.parse(decoded.text, job.inputFormat, job.filename);
  if (!doc.cues.length) throw new Error('No subtitles found in this file');
  const texts = doc.cues.map(c => c.text);
  const times = doc.cues.map(c => ({start: c.start, end: c.end}));
  const from = normalizeLang(job.from) || 'auto';
  const guessed = guessLanguage(texts.slice(0, 200).join(' '));
  const primary = job.chain[0];
  const llm = primary.kind === 'llm';

  const outputs = [];
  const reports = [];
  for (const to of job.to) {
    const report = {to, cues: texts.length, skipped: null};
    reports.push(report);
    if (!job.force && (to === from || (from === 'auto' && guessed === to))) {
      report.skipped = `already in ${langName(to)}`;
      continue;
    }

    const format = job.bilingual
      ? job.bilingualFormat || (['srt', 'vtt'].includes(doc.format) && !job.format ? 'ass' : job.format || doc.format)
      : job.format || doc.format;
    report.name = outputName(job.filename, to, {format, bilingual: job.bilingual});

    const wantAnalysis = llm && job.analyze !== false;
    if (job.dryRun) {
      report.estimate = estimate(texts, {batchSize: job.batchSize, contextBefore: job.contextBefore, analyze: wantAnalysis});
      report.estimate.cost = llm ? costOf(report.estimate, primary.model, job.pricing) : 0;
      continue;
    }

    const cache = new JobCache(
      [sha(decoded.text), to, from, primary.id, primary.model, job.genre, job.description, job.instructions].join('|'),
      {enabled: job.cache !== false, dir: job.cacheDir},
    );

    const common = {chain: job.chain, from, to, description: job.description, signal: job.signal, onEvent: job.onEvent, cache};
    let glossary = job.glossary ? job.glossary[to] || null : null;
    let analysisUsage = null;
    if (wantAnalysis) {
      job.onEvent?.('Reading the whole title to learn characters and terms…');
      const brief = await analyze(texts, common);
      if (brief) {
        analysisUsage = brief.usage;
        glossary = mergeGlossary(glossary, brief);
        report.glossary = {characters: glossary.characters.length, terms: glossary.terms.length};
        // Characters and terms carry over to the next file (same season); the summary does not.
        if (job.glossary) job.glossary[to] = {register: glossary.register, characters: glossary.characters, terms: glossary.terms};
      }
    }

    const {translations, stats} = await translateTexts(texts, {
      ...common, glossary, times,
      genre: job.genre, instructions: job.instructions, existing: job.existing,
      batchSize: job.batchSize, contextBefore: job.contextBefore, contextAfter: job.contextAfter,
      concurrency: job.concurrency, wrap: job.wrap, maxLineLength: job.maxLineLength, rtlMarks: job.rtlMarks,
      onProgress: (done, total) => job.onProgress?.({to, done, total}),
      onRaw: job.onRaw,
    });
    if (analysisUsage) {
      stats.usage.input += analysisUsage.input || 0;
      stats.usage.output += analysisUsage.output || 0;
      stats.usage.requests++;
    }
    Object.assign(report, {
      failed: stats.failed, flagged: stats.flagged, fromCache: stats.fromCache, errors: [...new Set(stats.errors)],
      usage: stats.usage, byProvider: stats.byProvider,
      cost: llm ? costOf(stats.usage, primary.model, job.pricing) : 0,
    });
    outputs.push({
      to,
      name: report.name,
      content: formats.serialize(doc, translations, {format, bilingual: job.bilingual, originalFirst: job.originalFirst}),
    });
  }
  return {outputs, reports, encoding: decoded.encoding, format: doc.format, cues: texts.length};
}

/** Translate one file on disk and write the result(s) next to it (or into outDir). */
async function translateFile(file, job) {
  const ext = path.extname(file).toLowerCase();
  const buffer = fs.readFileSync(file);
  const dir = job.outDir || path.dirname(file);
  const filename = path.basename(file);

  // Skip targets whose output already exists, unless --force.
  let targets = job.to;
  const existingOutputs = [];
  if (!job.force && !job.dryRun) {
    targets = job.to.filter(to => {
      const fmt = job.bilingual ? null : job.format || (ext === '.ssa' ? 'ass' : ext.slice(1));
      const candidates = (fmt ? [fmt] : formats.FORMATS).map(f => path.join(dir, outputName(filename, to, {format: f, bilingual: job.bilingual})));
      const hit = candidates.find(c => fs.existsSync(c));
      if (hit) existingOutputs.push({to, skipped: `output exists: ${path.basename(hit)} (use --force to redo)`});
      return !hit;
    });
  }
  if (!targets.length) return {file, written: [], reports: existingOutputs};

  const res = await translateContent({...job, to: targets, buffer, filename});
  const written = [];
  if (res.outputs.length) fs.mkdirSync(dir, {recursive: true});
  for (const out of res.outputs) {
    const dest = path.join(dir, out.name);
    fs.writeFileSync(dest, out.content, 'utf8');
    written.push(dest);
  }
  return {file, written, reports: [...existingOutputs, ...res.reports], encoding: res.encoding, format: res.format, cues: res.cues};
}

/** "Movie.en.srt", "Movie.ru.srt" and "Movie.srt" are the same title: its stem is "Movie". */
function titleStem(filename) {
  const stem = path.basename(filename, path.extname(filename)).replace(/\.bilingual$/i, '');
  const m = stem.match(/^(.+)\.([A-Za-z]{2,10}(?:-[A-Za-z]{2,4})?)$/);
  if (m) {
    const tag = m[2].toLowerCase();
    const code = normalizeLang(tag);
    if (tag === 'eng' || tag === 'english' || (LANGUAGES[code] && (tag.length <= 3 || tag.includes('-') || LANGUAGES[code].toLowerCase() === tag))) return {stem: m[1], lang: code === 'eng' ? 'en' : code};
  }
  return {stem, lang: null};
}

/**
 * Expand files and folders into the list of subtitle files to translate.
 * In a folder, one file per title: outputs of earlier runs are skipped, and when a title
 * exists in several languages the untagged or English file is the source.
 */
function collectInputs(inputs, targets, {recursive = false} = {}) {
  const files = [];
  const walk = dir => {
    const byTitle = new Map();
    for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((x, y) => x.name.localeCompare(y.name, undefined, {numeric: true}))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (recursive && !entry.name.startsWith('.') && entry.name !== 'node_modules') walk(full); continue; }
      if (!SUB_EXT.has(path.extname(entry.name).toLowerCase()) || isOutputFile(entry.name, targets)) continue;
      const {stem, lang} = titleStem(entry.name);
      const rank = lang === null ? 0 : lang === 'en' ? 1 : 2;
      const cur = byTitle.get(stem.toLowerCase());
      if (!cur || rank < cur.rank) byTitle.set(stem.toLowerCase(), {full, rank});
    }
    files.push(...[...byTitle.values()].map(v => v.full));
  };
  for (const input of inputs) {
    const stat = fs.statSync(input, {throwIfNoEntry: false});
    if (!stat) throw new Error(`Not found: ${input}`);
    if (stat.isDirectory()) walk(input);
    else files.push(input);
  }
  return [...new Set(files)];
}

module.exports = {translateContent, translateFile, collectInputs, titleStem, outputName, baseName, isOutputFile, SUB_EXT};
