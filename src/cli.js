'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const {loadConfig, rememberModel} = require('./config');
const {createProvider, listProviders, keyHelp, PROVIDERS, resolveId} = require('./providers');
const {normalizeLang, langName, LANGUAGES} = require('./languages');
const {translateFile, translateContent, collectInputs} = require('./translate');
const {decodeBuffer} = require('./encoding');
const formats = require('./formats');
const {validateDocs} = require('./validate');
const {GENRES} = require('./prompt');
const {formatUSD} = require('./cost');
const {listModels, loadCatalog, priceInfo, formatPrice} = require('./models');
const {NOTES_FILE, findNotes, notesPath, loadNotes, countNotes, saveNotes} = require('./series');
const pkg = require('../package.json');

const tty = process.stdout.isTTY;
const c = (code, s) => (tty && !process.env.NO_COLOR ? `\x1b[${code}m${s}\x1b[0m` : s);
const dim = s => c(2, s);
const green = s => c(32, s);
const yellow = s => c(33, s);
const red = s => c(31, s);
const cyan = s => c(36, s);
const bold = s => c(1, s);

// Prices taken from the public list are estimates: costs computed from them are shown with "~".
let approxCost = false;
const usd = v => (approxCost && v ? '~' : '') + formatUSD(v);

const HELP = `${bold('srt-translate')} ${pkg.version}: translate subtitles with any LLM API or a free engine

${bold('Usage')}
  srt-translate [files or folders...] [options]
  srt-translate                       asks: work in the browser, or step by step here
  srt-translate ui                    open the browser page (same steps; also: serve)
  srt-translate cli                   the same steps here in the terminal, without asking
  srt-translate validate <source> <translated> --to he [--fix]

${bold('Examples')}
  srt-translate movie.srt --to he                         free Google engine, no key
  srt-translate movie.srt --to he -p openai               asks which model, showing live prices
  srt-translate movie.srt --to he -p anthropic            Claude (needs ANTHROPIC_API_KEY)
  srt-translate season1/ --to he -p openai --model gpt-6-luna --genre series
  srt-translate movie.srt --to he,ru --bilingual
  srt-translate movie.srt -p gemini --fallback openrouter,gtx

${bold('What to translate')}
  -i, --input <path>        file or folder (repeatable; bare arguments work too)
  -t, --to <lang>           target language(s), comma separated or repeated     [he]
  -f, --from <lang>         source language                                      [auto]
  -r, --recursive           descend into sub-folders
      --encoding <name>     force the input encoding (default: detect)

${bold('Engine')}
  -p, --provider <id>       engine; see --list-providers                          [gtx, or anthropic if its key is set]
  -m, --model <name>        model for the provider (default: you are asked, from the provider's live list)
      --choose-model        ask which model again, even when one is remembered
      --list-models         models the provider offers right now, with prices
      --api-key <key>       key for the provider (better: environment, .env or config.json)
      --url <url>           endpoint of your Azure OpenAI deployment (or another address for a provider)
      --fallback <list>     engines to try when the first fails or refuses: id[:model],...
      --effort <level>      reasoning effort where supported (low, medium, high)   [low on Claude]
      --temperature <n>     sampling temperature where supported

${bold('Translation quality (LLM engines)')}
      --genre <type>        ${Object.keys(GENRES).join(', ')}    [movie]
      --description <text>  what the title is about, who the characters are
      --instructions <text> extra rule for the translator; @file reads it from a file
      --glossary <path>     folder or file holding the series notes (default: ${NOTES_FILE} in the
                            subtitles' own folder, so each series keeps its own; you are asked the first time)
      --no-glossary         do not read or keep series notes
      --no-analyze          skip the pre-pass that learns characters, gender and terms
      --batch-size <n>      subtitles per request                                  [30]
      --context <n>         earlier subtitles shown as context                     [8]
      --concurrency <n>     parallel requests                                      [3]

${bold('Output')}
  -o, --out-dir <dir>       where to write (default: next to each input)
      --format <fmt>        convert while translating: srt, vtt, ass, lrc
      --bilingual           translation plus original in one file
      --original-first      in bilingual output, put the original on top
      --bilingual-format    ass (styled, default for srt/vtt sources) or srt/vtt
      --max-line-length <n> re-wrap lines longer than this                         [42]
      --no-wrap             never re-wrap lines
      --rtl-marks           prefix right-to-left lines with U+200F (fixes punctuation on some players)
      --extract             write the dialogue as plain text and stop (no translation)
      --force               redo even when the output exists or the file looks translated

${bold('Other')}
      --dry-run             show what would be done and the estimated cost; call nothing
      --no-cache            do not resume from, or write, the local cache
      --log-raw <file>      append every raw model response (for debugging)
      --config <file>       use this config.json
      --list-providers      all engines, their keys and default models
      --list-languages      language codes
      --port <n>            port for the browser page                             [3210]
      --no-open             with ui: start the page without opening a browser
  -y, --yes                 ask nothing; take the defaults (also the behaviour when not run in a terminal)
  -h, --help   -v, --version

Keys are read from the environment, then .env, then config.json. Nothing is uploaded
except subtitle text to the engine you pick. Exit codes: 0 ok, 1 some lines or files
failed, 2 bad usage, 130 cancelled.`;

const FLAGS = {
  i: 'input', t: 'to', f: 'from', p: 'provider', m: 'model', o: 'out-dir', r: 'recursive', h: 'help', v: 'version', y: 'yes',
  method: 'provider', lang: 'to', output: 'out-dir',
};
const BOOL = new Set(['recursive', 'help', 'version', 'bilingual', 'original-first', 'no-analyze', 'no-wrap', 'rtl-marks', 'extract', 'force', 'dry-run', 'no-cache', 'list-providers', 'list-languages', 'fix', 'yes', 'no-glossary', 'choose-model', 'list-models', 'no-open']);
const MULTI = new Set(['input', 'to', 'fallback']);
const VALUE = new Set(['input', 'to', 'from', 'provider', 'model', 'out-dir', 'encoding', 'api-key', 'url', 'fallback', 'effort', 'temperature', 'genre', 'description', 'instructions', 'glossary', 'batch-size', 'context', 'concurrency', 'format', 'bilingual-format', 'max-line-length', 'log-raw', 'config', 'port']);

class UsageError extends Error {}

function parseArgs(argv) {
  const opts = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    if (a === '--') { rest.push(...argv.slice(i + 1)); break; }
    if (!a.startsWith('-') || a === '-') { rest.push(a); continue; }
    let value;
    if (a.startsWith('--') && a.includes('=')) { value = a.slice(a.indexOf('=') + 1); a = a.slice(0, a.indexOf('=')); }
    let name = a.replace(/^--?/, '');
    name = FLAGS[name] || name;
    if (BOOL.has(name)) { opts[name] = true; continue; }
    if (!VALUE.has(name)) throw new UsageError(`Unknown option: ${a}`);
    if (value === undefined) value = argv[++i];
    if (value === undefined) throw new UsageError(`Option ${a} needs a value`);
    if (MULTI.has(name)) (opts[name] = opts[name] || []).push(...(name === 'input' ? [value] : value.split(',').map(s => s.trim()).filter(Boolean)));
    else opts[name] = value;
  }
  return {opts, rest};
}

const num = (v, name) => {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new UsageError(`--${name} must be a number`);
  return n;
};

function printProviders(env) {
  const rows = listProviders();
  const group = (title, filter) => {
    console.log(`\n${bold(title)}`);
    for (const p of rows.filter(filter)) {
      const key = p.free || (p.keyOptional && !p.urlEnv) ? green('no key needed') : p.urlEnv && !env[p.urlEnv] ? dim(p.urlEnv) : p.env ? (env[p.env] ? green('key set') : yellow(`needs a key: ${p.env}`)) : p.urlEnv ? dim(p.urlEnv) : green('no key needed');
      console.log(`  ${cyan(p.id.padEnd(15))} ${p.label.padEnd(38)} ${key}${p.model ? dim(`  default: ${p.model}`) : ''}`);
    }
  };
  group('Free, no key', p => p.free && p.kind === 'mt');
  group('LLMs with a free tier', p => p.freeTier);
  group('LLMs', p => p.kind === 'llm' && !p.free && !p.freeTier);
  group('Machine translation services', p => p.kind === 'mt' && !p.free);
  console.log(`\n${bold('Adding a key:')} put a line such as OPENAI_API_KEY=your-key in a .env file in the folder you run from (or next to the tool),\nor set it in the environment or config.json. The two free engines (gtx, edge) need none.`);
  console.log(`\nUse: -p <id> [-m <model>], e.g. ${cyan('-p openai -m gpt-6-luna')} or ${cyan('--fallback gemini,gtx')}`);
}

function progressPrinter() {
  let last = '';
  const clear = () => { if (tty && last) process.stdout.write('\r\x1b[2K'); };
  return {
    update({to, done, total}) {
      if (!tty) return;
      const pct = total ? Math.floor((done / total) * 100) : 100;
      const fill = Math.floor(pct / 4);
      last = `  ${to} [${'█'.repeat(fill)}${'░'.repeat(25 - fill)}] ${pct}% (${done}/${total})`;
      process.stdout.write('\r\x1b[2K' + last);
    },
    event(msg) { clear(); console.log(dim(`  · ${msg}`)); if (tty && last) process.stdout.write(last); },
    end() { clear(); last = ''; },
  };
}

function buildChain(opts, settings, env) {
  const hasAnthropic = Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);
  const spec = opts.provider || settings.provider || (hasAnthropic ? 'anthropic' : 'gtx');
  const shared = {env, temperature: num(opts.temperature, 'temperature'), effort: opts.effort || settings.effort};
  const [rawId, ...specModel] = String(spec).split(':');
  const remembered = !specModel.length && settings.models ? settings.models[resolveId(rawId)] : undefined;
  const primary = createProvider(spec, {...shared, apiKey: opts['api-key'], url: opts.url || settings.url, model: opts.model || remembered || (opts.provider ? undefined : settings.model)});
  const fallbacks = opts.fallback || (settings.fallback ? [].concat(settings.fallback) : primary.fallback ? [primary.fallback] : []);
  const chain = [primary];
  for (const f of fallbacks) {
    try {
      chain.push(createProvider(f, shared));
    } catch (err) {
      console.log(yellow(`  ! fallback "${f}" ignored: ${err.message}`));
    }
  }
  return chain;
}

function describeReport(r, primary) {
  const lines = [];
  if (r.skipped) return [dim(`  ${r.to}: skipped (${r.skipped})`)];
  if (r.estimate) {
    const e = r.estimate;
    lines.push(`  ${r.to}: ${e.toTranslate} of ${e.cues} subtitles to translate → ${r.name}`);
    if (primary.kind === 'llm') lines.push(dim(`       ~${e.batches} requests, ~${e.input.toLocaleString()} input + ~${e.output.toLocaleString()} output tokens, estimated cost: ${usd(e.cost)}`));
    else lines.push(dim('       free engine: no cost'));
    return lines;
  }
  const bad = r.failed.length;
  const head = bad ? yellow(`  ${r.to}: done with ${bad} line(s) left untranslated`) : green(`  ${r.to}: ${r.cues} subtitles`);
  lines.push(`${head} → ${r.name}`);
  const extra = [];
  if (r.fromCache) extra.push(`${r.fromCache} resumed from cache`);
  if (r.glossary) extra.push(`brief: ${r.glossary.characters} characters, ${r.glossary.terms} terms`);
  const used = Object.entries(r.byProvider || {}).filter(([id]) => id !== primary.id);
  if (used.length) extra.push(`fallback used: ${used.map(([id, n]) => `${id} ×${n}`).join(', ')}`);
  if (primary.kind === 'llm' && r.usage.requests) extra.push(`${r.usage.input.toLocaleString()} in / ${r.usage.output.toLocaleString()} out tokens, cost ${usd(r.cost)}`);
  if (extra.length) lines.push(dim(`       ${extra.join(' · ')}`));
  if (r.flagged.length) lines.push(yellow(`       ${r.flagged.length} line(s) look suspect (kept anyway): #${r.flagged.slice(0, 12).map(i => i + 1).join(', #')}${r.flagged.length > 12 ? '…' : ''}`));
  if (bad) lines.push(yellow(`       untranslated: #${r.failed.slice(0, 12).map(i => i + 1).join(', #')}${bad > 12 ? '…' : ''}${r.errors[0] ? `  (${r.errors[0].slice(0, 140)})` : ''}`));
  return lines;
}

/** Questions on the terminal. One shared reader; answers piped on stdin work too. */
class Prompter {
  constructor() { this.rl = null; this.queue = []; this.waiting = null; this.ended = false; }

  static get enabled() { return Boolean((process.stdin.isTTY && process.stdout.isTTY) || process.env.SRT_TRANSLATE_INTERACTIVE); }

  open() {
    if (this.rl) return;
    this.rl = readline.createInterface({input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY)});
    const give = line => { const w = this.waiting; this.waiting = null; w(line); };
    this.rl.on('line', line => (this.waiting ? give(line) : this.queue.push(line)));
    this.rl.on('close', () => { this.ended = true; if (this.waiting) give(''); });
    this.rl.on('SIGINT', () => { console.log(); process.exit(130); });
  }

  async ask(question, def = '') {
    this.open();
    let line = '';
    if (this.queue.length) { process.stdout.write(question + '\n'); line = this.queue.shift(); } else if (!this.ended) {
      this.rl.setPrompt(question);
      this.rl.prompt();
      line = await new Promise(res => { this.waiting = res; });
    }
    return line.trim() || def;
  }

  /** Numbered choice; returns the 0-based index. */
  async choose(question, options, def = 1) {
    options.forEach((o, i) => console.log(`  ${i + 1}. ${o}`));
    for (;;) {
      const n = Number(await this.ask(`${question} [${def}]: `, String(def)));
      if (Number.isInteger(n) && n >= 1 && n <= options.length) return n - 1;
      console.log(yellow(`  Type a number from 1 to ${options.length}.`));
    }
  }

  close() { if (this.rl) { this.rl.close(); this.rl = null; } }
}

async function interactive(opts, env, prompter) {
  console.log('');
  const menu = [
    ['gtx', 'Google Translate: free, no key, instant (plain machine translation)'],
    ['anthropic', 'Claude: most natural dialogue'],
    ['openai', 'OpenAI (ChatGPT)'],
    ['gemini', 'Gemini'],
    ['deepseek', 'DeepSeek: cheap'],
    ['openrouter', 'OpenRouter: one key, many models, some free'],
  ];
  menu.forEach(([id, text], i) => {
    const def = PROVIDERS[id];
    const ready = !def.env || def.keyOptional || env[def.env] ? green(' ✓') : '';
    console.log(`  ${i + 1}. ${text}${ready}`);
  });
  console.log(`  ${menu.length + 1}. Other (type its id; see --list-providers)`);
  const defIdx = env.ANTHROPIC_API_KEY ? '2' : '1';
  const pick = await prompter.ask(`\nEngine [${defIdx}]: `, defIdx);
  let id = menu[Number(pick) - 1]?.[0] || resolveId(pick);
  if (!id) id = resolveId(await prompter.ask('Provider id: '));
  if (!id) throw new UsageError('Unknown engine');
  opts.provider = id;
  const def = PROVIDERS[id];
  if (def.env && !def.keyOptional && !def.free && !env[def.env]) {
    const key = await prompter.ask(`${def.env} (used for this run only, not saved): `);
    if (!key) throw new UsageError('A key is required for this engine');
    opts['api-key'] = key;
  }
  opts.to = (await prompter.ask('Translate to (code or name, comma separated) [he]: ', 'he')).split(',').map(s => s.trim());
  const folder = await prompter.ask('File or folder [.]: ', '.');
  if (def.kind !== 'mt') {
    const genres = Object.keys(GENRES);
    console.log(`\n  ${genres.map((g, i) => `${i + 1}. ${g}`).join('   ')}`);
    opts.genre = genres[Number(await prompter.ask('Content type [1]: ', '1')) - 1] || 'movie';
    const d = await prompter.ask('Optional: one line about the title (helps with gender and tone): ');
    if (d) opts.description = d;
  }
  return [folder.replace(/^["']|["']$/g, '')];
}

const primarySpec = (opts, settings, env) => opts.provider || settings.provider || (env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN ? 'anthropic' : 'gtx');

function printModelRows(models, limit) {
  const shown = models.slice(0, limit);
  const w = Math.min(48, Math.max(...shown.map(m => m.id.length)));
  shown.forEach((m, i) => console.log(`  ${String(i + 1).padStart(2)}. ${cyan(m.id.padEnd(w))}  ${formatPrice(m.price, m.approx)}${m.isDefault ? dim('  (default)') : ''}`));
  return shown;
}

async function pickFromList(prompter, models, current) {
  let view = models;
  for (;;) {
    const shown = printModelRows(view, 20);
    if (view.length > shown.length) console.log(dim(`  …and ${view.length - shown.length} more: type part of a name to search`));
    const defIdx = Math.max(0, shown.findIndex(m => m.id === current)) + 1;
    const a = await prompter.ask(`Model [${defIdx}] (a number, or text to search): `, String(defIdx));
    if (/^\d+$/.test(a) && shown[Number(a) - 1]) return shown[Number(a) - 1];
    const exact = models.find(m => m.id === a);
    if (exact) return exact;
    const hits = models.filter(m => `${m.id} ${m.name || ''}`.toLowerCase().includes(a.toLowerCase()));
    if (hits.length === 1) return hits[0];
    if (hits.length) { view = hits; continue; }
    if (/^y/i.test(await prompter.ask(`"${a}" is not in the list. Use it anyway? [y/N]: `, 'n'))) return {id: a, price: null};
    view = models;
  }
}

/** Ask which model to use, from the provider's own list, unless one is already set. */
async function chooseModel(opts, settings, env, prompter, always) {
  const [rawId, ...specModel] = String(primarySpec(opts, settings, env)).split(':');
  const id = resolveId(rawId);
  const def = id && PROVIDERS[id];
  if (!def || def.kind === 'mt') return;
  const preset = opts.model || specModel.join(':') || (settings.models && settings.models[id]) || (opts.provider ? '' : settings.model);
  if (preset && !always) return;
  const url = opts.url || settings.url || (def.urlEnv && env[def.urlEnv]);
  const hasKey = opts['api-key'] || env[def.env] || (id === 'anthropic' && env.ANTHROPIC_AUTH_TOKEN);
  if ((def.needsUrl && !url) || (def.env && !def.keyOptional && !def.free && !hasKey)) return; // reported when the engine is built

  console.log(dim(`\nGetting the model list from ${def.label}…`));
  const {models, live, error, source} = await listModels(id, {env, apiKey: opts['api-key'], url, pricing: settings.pricing});
  if (!live && error) console.log(yellow(`  The live list is not available (${error.slice(0, 120)}); showing ${source === 'public' ? `${def.label.replace(/ \(.*\)$/, '')}'s models from the public list at models.dev` : 'the built-in one'}.`));
  if (!models.length) {
    const typed = await prompter.ask('Model name: ');
    if (typed) opts.model = typed;
    return;
  }
  console.log(bold(`Which ${def.label} model?`));
  const picked = await pickFromList(prompter, models, preset || def.model);
  opts.model = picked.id;
  if (/^y/i.test(await prompter.ask(`Use ${picked.id} with ${def.label} from now on, without asking? [Y/n]: `, 'y'))) {
    try {
      const file = rememberModel(id, picked.id, opts.config);
      console.log(dim(`  Saved in ${file}. Ask again any time with --choose-model, or pass -m <model>.`));
    } catch (err) {
      console.log(yellow(`  Could not save the choice: ${err.message}`));
    }
  }
}

/** Price table for this run: config.json "pricing", plus the price found for the chosen model, and whether that is an estimate. */
async function runPricing(primary, settings) {
  const pricing = {...(settings.pricing || {})};
  if (primary.kind !== 'llm') return {pricing, approx: false};
  const {price, approx} = priceInfo(await loadCatalog(), primary.id, primary.model, pricing);
  if (price) pricing[primary.model] = price;
  return {pricing, approx};
}

async function printModels(opts, settings, env) {
  const id = resolveId(String(primarySpec(opts, settings, env)).split(':')[0]);
  if (!id) throw new UsageError('Unknown provider. See --list-providers.');
  const def = PROVIDERS[id];
  if (def.kind === 'mt') { console.log(`${def.label} is a translation engine: it has no models to choose from.`); return 0; }
  const {models, live, error, needsKey, source} = await listModels(id, {env, apiKey: opts['api-key'], url: opts.url || settings.url, pricing: settings.pricing});
  const which = source === 'public' ? 'public list from models.dev' : 'built-in list';
  console.log(`\n${bold(def.label)}${live ? '' : yellow(needsKey ? `  (${which}: add a key to see the models your account can use)` : `  (${which}; the live one is not available: ${String(error).slice(0, 120)})`)}`);
  if (!models.length) { console.log(dim('  No models known. Pass the name with -m.')); return 1; }
  printModelRows(models, models.length);
  console.log(dim('\nPrices are USD per million tokens. Those marked ~ come from public price lists (models.dev, OpenRouter) and are estimates: your provider may bill differently.'));
  if (needsKey) console.log(yellow(`\n${keyHelp(id)}`));
  return 0;
}

/**
 * Series notes (characters, genders, terms) live in each series' own folder.
 * Returns Map(dir -> {file|null, glossary}); asks where to keep them when `prompter` is given.
 */
async function seriesNotes(files, targets, chain, opts, settings, prompter) {
  const empty = () => Object.fromEntries(targets.map(t => [t, null]));
  const dirs = new Map();
  for (const f of files) { const d = path.dirname(path.resolve(f)); dirs.set(d, (dirs.get(d) || 0) + 1); }
  const out = new Map();
  const off = opts['no-glossary'] || settings.glossary === false || !chain.some(p => p.kind === 'llm');
  const fixed = opts.glossary || (typeof settings.glossary === 'string' ? settings.glossary : null);

  for (const [dir, count] of dirs) {
    let file = null;
    let fresh = false;
    const name = path.basename(dir) || dir;
    if (off) file = null;
    else if (fixed) file = path.resolve(notesPath(fixed));
    else {
      const found = findNotes(dir);
      if (found && prompter) {
        const n = countNotes(found);
        console.log(`\n${bold('Series notes')} found for "${name}": ${found} ${dim(`(${n.characters} characters, ${n.terms} terms)`)}`);
        const pick = await prompter.choose('Choice', ['Use them, and add what is new', 'Start over: replace them with what this run learns', 'Ignore them for this run']);
        file = pick === 2 ? null : found;
        fresh = pick === 1;
      } else if (found) file = found;
      else if (prompter) {
        const here = path.join(dir, NOTES_FILE);
        const parent = path.join(path.dirname(dir), NOTES_FILE);
        console.log(`\n${bold('Series notes')}: none yet for "${name}" (${count} file${count > 1 ? 's' : ''}).`);
        console.log(dim('  They keep character names, genders and terms, so every episode is translated the same way.'));
        console.log('Where should they be kept?');
        const pick = await prompter.choose('Choice', [`This folder      ${dim(here)}`, `Parent folder    ${dim(parent)}  (shared by the folders inside it, e.g. all seasons)`, 'Another folder', 'Nowhere: do not keep notes']);
        if (pick === 0) file = here;
        else if (pick === 1) file = parent;
        else if (pick === 2) {
          const typed = (await prompter.ask('Folder: ')).replace(/^["']|["']$/g, '');
          file = typed ? path.resolve(notesPath(typed)) : here;
          if (typed) console.log(dim(`  To use it again next time: --glossary "${typed}"`));
        }
      } else if (count > 1 && !opts['dry-run']) file = path.join(dir, NOTES_FILE); // a folder of episodes: keep notes without asking
    }
    out.set(dir, {file, glossary: file && !fresh ? loadNotes(file, targets) : empty()});
  }
  return out;
}

async function runValidate(rest, opts, settings, env) {
  const [srcFile, trFile] = rest;
  if (!srcFile || !trFile) throw new UsageError('Usage: srt-translate validate <source> <translated> --to <lang> [--fix]');
  const to = normalizeLang((opts.to || [settings.to || 'he'])[0]);
  const read = f => formats.parse(decodeBuffer(fs.readFileSync(f), opts.encoding).text, null, f);
  const src = read(srcFile);
  const tr = read(trFile);
  const issues = validateDocs(src, tr, to);
  if (!issues.length) { console.log(green(`✓ ${path.basename(trFile)}: ${tr.cues.length} subtitles, no problems found`)); return 0; }
  console.log(yellow(`${issues.length} problem(s) in ${path.basename(trFile)}:`));
  for (const it of issues.slice(0, 40)) console.log(`  ${it.index >= 0 ? `#${it.index + 1}` : '   '} ${it.reason}${it.index >= 0 ? dim(`  ${tr.cues[it.index].text.replace(/\n/g, ' / ').slice(0, 60)}`) : ''}`);
  if (issues.length > 40) console.log(dim(`  …and ${issues.length - 40} more`));
  if (!opts.fix) return 1;
  if (src.cues.length !== tr.cues.length) { console.log(red('Cannot fix: the two files have a different number of subtitles.')); return 1; }

  const bad = new Set(issues.filter(i => i.index >= 0 && i.reason !== 'timestamp differs from source').map(i => i.index));
  const chain = buildChain(opts, settings, env);
  const print = progressPrinter();
  console.log(`\nRe-translating ${bad.size} line(s) with ${chain[0].label}; timing is taken from the source.`);
  const res = await translateContent({
    content: decodeBuffer(fs.readFileSync(srcFile), opts.encoding).text, filename: path.basename(srcFile), to: [to], from: opts.from, chain,
    existing: tr.cues.map((cue, i) => (bad.has(i) ? null : cue.text)), cache: false, analyze: false, force: true,
    genre: opts.genre, description: opts.description, format: tr.format,
    onProgress: p => print.update(p), onEvent: m => print.event(m),
  });
  print.end();
  fs.copyFileSync(trFile, trFile + '.bak');
  fs.writeFileSync(trFile, res.outputs[0].content, 'utf8');
  const left = res.reports[0].failed.length;
  console.log(left ? yellow(`Fixed ${bad.size - left}, ${left} still failing. Previous version kept as ${path.basename(trFile)}.bak`) : green(`✓ Fixed. Previous version kept as ${path.basename(trFile)}.bak`));
  return left ? 1 : 0;
}

async function main(argv = process.argv.slice(2)) {
  const {opts, rest} = parseArgs(argv);
  if (opts.help) { console.log(HELP); return 0; }
  if (opts.version) { console.log(pkg.version); return 0; }

  const {env, settings} = loadConfig(process.cwd(), opts.config);
  if (opts['list-providers']) { printProviders(env); return 0; }
  if (opts['list-languages']) {
    console.log(Object.entries(LANGUAGES).map(([k, v]) => `${k.padEnd(7)}${v}`).join('\n'));
    console.log(dim('\nAny other language code is passed through to the engine as-is.'));
    return 0;
  }

  if (opts['list-models']) return printModels(opts, settings, env);

  const openUI = () => require('./server').serve({
    port: num(opts.port, 'port') || 3210, strictPort: opts.port !== undefined, env, settings, open: !opts['no-open'], configFile: opts.config,
  });
  if (rest[0] === 'serve' || rest[0] === 'ui') return openUI();
  if (rest[0] === 'validate') return runValidate(rest.slice(1), opts, settings, env);

  const terminalOnly = rest[0] === 'cli';
  if (terminalOnly) rest.shift();
  const prompter = new Prompter();
  let menu = false;
  let inputs = [...(opts.input || []), ...rest];
  if (!inputs.length) {
    if (!Prompter.enabled || opts.yes) throw new UsageError('No input files. Run with --help for usage.');
    console.log(bold('\n🎬 Subtitle translator'));
    if (!terminalOnly) {
      console.log('\nHow would you like to work?');
      const where = await prompter.choose('Choice', [
        `In the browser ${dim('(recommended: a page that opens on this computer, easier to use)')}`,
        'Here in the terminal',
      ]);
      if (where === 0) {
        prompter.close();
        return openUI();
      }
    }
    menu = true;
    inputs = await interactive(opts, env, prompter);
  }

  const targets = [...new Set((opts.to || [].concat(settings.to || 'he')).map(normalizeLang).filter(Boolean))];
  if (opts.format && !formats.FORMATS.includes(opts.format)) throw new UsageError(`--format must be one of ${formats.FORMATS.join(', ')}`);
  const files = collectInputs(inputs, targets, {recursive: opts.recursive});
  if (!files.length) { console.log(yellow('No subtitle files found (srt, vtt, ass, ssa, lrc).')); return 1; }

  if (opts.extract) {
    for (const f of files) {
      const doc = formats.parse(decodeBuffer(fs.readFileSync(f), opts.encoding).text, null, f);
      const dest = path.join(opts['out-dir'] || path.dirname(f), path.basename(f, path.extname(f)) + '.txt');
      fs.mkdirSync(path.dirname(dest), {recursive: true});
      fs.writeFileSync(dest, formats.extractText(doc), 'utf8');
      console.log(`${green('✓')} ${dest} (${doc.cues.length} lines)`);
    }
    return 0;
  }

  const canAsk = Prompter.enabled && !opts.yes;
  if (canAsk) await chooseModel(opts, settings, env, prompter, menu || opts['choose-model']);
  const chain = buildChain(opts, settings, env);
  const primary = chain[0];
  const {pricing, approx} = await runPricing(primary, settings);
  approxCost = approx;
  const notes = await seriesNotes(files, targets, chain, opts, settings, canAsk && !opts['dry-run'] ? prompter : null);
  prompter.close();
  let instructions = opts.instructions || settings.instructions;
  if (instructions && instructions.startsWith('@')) instructions = fs.readFileSync(instructions.slice(1), 'utf8').trim();

  console.log(`\n${bold('Engine:')} ${primary.label}${primary.model ? ` (${primary.model})` : ''}${primary.kind === 'llm' ? dim(`  ${formatPrice(pricing[primary.model], approxCost)}`) : ''}${chain.length > 1 ? dim(`  fallback: ${chain.slice(1).map(p => p.id).join(' → ')}`) : ''}`);
  console.log(`${bold('Target:')} ${targets.map(t => `${langName(t)} [${t}]`).join(', ')}   ${bold('Files:')} ${files.length}${opts['dry-run'] ? yellow('   DRY RUN') : ''}`);

  const abort = new AbortController();
  process.once('SIGINT', () => { console.log(yellow('\nCancelling… progress so far is cached; run the same command to resume.')); abort.abort(new Error('cancelled')); });

  const started = Date.now();
  const total = {ok: 0, partial: 0, failed: 0, cost: 0, costKnown: true, input: 0, output: 0};
  const rawLog = opts['log-raw'];
  const savedNotes = new Set();
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    console.log(`\n${cyan(`[${i + 1}/${files.length}]`)} ${path.basename(file)}`);
    const print = progressPrinter();
    const note = notes.get(path.dirname(path.resolve(file)));
    try {
      const res = await translateFile(file, {
        to: targets, from: opts.from || settings.from, chain, glossary: note.glossary,
        genre: opts.genre || settings.genre, description: opts.description || settings.description, instructions,
        analyze: !(opts['no-analyze'] || settings.analyze === false),
        batchSize: num(opts['batch-size'], 'batch-size') || settings.batchSize,
        contextBefore: num(opts.context, 'context') ?? settings.context,
        concurrency: num(opts.concurrency, 'concurrency') || settings.concurrency,
        maxLineLength: num(opts['max-line-length'], 'max-line-length') || settings.maxLineLength,
        wrap: !opts['no-wrap'], rtlMarks: opts['rtl-marks'] || settings.rtlMarks,
        bilingual: opts.bilingual, originalFirst: opts['original-first'], bilingualFormat: opts['bilingual-format'], format: opts.format,
        outDir: opts['out-dir'], force: opts.force, dryRun: opts['dry-run'], cache: !opts['no-cache'],
        encoding: opts.encoding, pricing, signal: abort.signal,
        onProgress: p => print.update(p), onEvent: m => print.event(m),
        onRaw: rawLog ? r => fs.appendFileSync(rawLog, JSON.stringify({time: new Date().toISOString(), file: path.basename(file), ...r}) + '\n') : undefined,
      });
      print.end();
      if (res.encoding && res.encoding !== 'utf-8') console.log(dim(`  input encoding: ${res.encoding}`));
      let bad = false;
      for (const r of res.reports) {
        describeReport(r, primary).forEach(l => console.log(l));
        if (r.failed?.length) bad = true;
        if (r.usage) { total.input += r.usage.input; total.output += r.usage.output; if (r.cost === null) total.costKnown = false; else total.cost += r.cost; }
        if (r.estimate) { if (r.estimate.cost === null) total.costKnown = false; else total.cost += r.estimate.cost; }
      }
      if (bad) total.partial++; else total.ok++;
      // Written after every file, so an interrupted season keeps what it learned.
      if (note.file && !opts['dry-run'] && saveNotes(note.file, note.glossary)) savedNotes.add(note.file);
    } catch (err) {
      print.end();
      if (abort.signal.aborted) return 130;
      console.log(red(`  ✗ ${err.message}`));
      total.failed++;
      if (err.fatal) { console.log(red('  Stopping: every other file would fail the same way.')); break; }
    }
  }

  for (const f of savedNotes) console.log(dim(`\nSeries notes saved: ${f}\n  Edit this file to fix a name or a term once for the whole series.`));

  const secs = ((Date.now() - started) / 1000).toFixed(1);
  const costLine = primary.kind === 'llm' ? `, ${opts['dry-run'] ? 'estimated ' : ''}cost ${total.costKnown ? usd(total.cost) : 'unknown for this model'}` : '';
  console.log(`\n${bold('Done')} in ${secs}s: ${green(`${total.ok} ok`)}${total.partial ? yellow(`, ${total.partial} with untranslated lines`) : ''}${total.failed ? red(`, ${total.failed} failed`) : ''}${costLine}`);
  return total.failed || total.partial ? 1 : 0;
}

function run() {
  main().finally(() => process.stdin.pause()).then(code => { if (typeof code === 'number') process.exitCode = code; }, err => {
    if (err instanceof UsageError) { console.error(red(err.message)); process.exitCode = 2; } else { console.error(red(`Error: ${err.message}`)); process.exitCode = 1; }
  });
}

module.exports = {main, run, parseArgs, buildChain, UsageError};
