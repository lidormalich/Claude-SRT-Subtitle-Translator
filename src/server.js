'use strict';

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const {spawn} = require('child_process');

const {createProvider, listProviders, keyHelp} = require('./providers');
const {translateContent, translateFile, collectInputs, outputName, SUB_EXT} = require('./translate');
const formats = require('./formats');
const {decodeBuffer} = require('./encoding');
const {validateDocs} = require('./validate');

const {FORMATS} = formats;
const {normalizeLang, LANGUAGES, isRTL} = require('./languages');
const {GENRES} = require('./prompt');
const {listModels, formatPrice, loadCatalog, priceInfo} = require('./models');
const {NOTES_FILE, findNotes, notesPath, loadNotes, countNotes, saveNotes} = require('./series');
const {rememberModel} = require('./config');

const MAX_BODY = 30 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Upload too large'), {status: 413})); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Open a URL or a folder with the system's default handler. Failing to is harmless. */
function openWith(target) {
  const [cmd, args] = process.platform === 'win32' ? (/^https?:/.test(target) ? ['cmd', ['/c', 'start', '', target]] : ['explorer', [target]])
    : process.platform === 'darwin' ? ['open', [target]] : ['xdg-open', [target]];
  try {
    const child = spawn(cmd, args, {stdio: 'ignore', detached: true, windowsHide: true});
    child.on('error', () => {});
    child.unref();
  } catch { /* nothing to open with */ }
}

const cleanPath = p => path.resolve(String(p || '').trim().replace(/^["']|["']$/g, ''));

/** Folders and subtitle files in a folder, for the page's folder picker. No `dir`: the starting points. */
function browse(dir) {
  if (!dir) {
    const roots = process.platform === 'win32'
      ? 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => `${l}:\\`).filter(d => fs.existsSync(d))
      : ['/'];
    const starts = [process.cwd(), os.homedir(), path.join(os.homedir(), 'Downloads'), path.join(os.homedir(), 'Videos'), ...roots].filter(d => fs.existsSync(d));
    return {dir: '', parent: null, folders: [...new Set(starts)].map(full => ({name: full, path: full})), files: []};
  }
  const full = cleanPath(dir);
  const folders = [];
  const files = [];
  for (const e of fs.readdirSync(full, {withFileTypes: true})) {
    if (e.name.startsWith('.') || e.name.startsWith('$')) continue;
    if (e.isDirectory()) folders.push({name: e.name, path: path.join(full, e.name)});
    else if (SUB_EXT.has(path.extname(e.name).toLowerCase())) files.push({name: e.name, path: path.join(full, e.name)});
  }
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, {numeric: true});
  const parent = path.dirname(full);
  return {dir: full, parent: parent === full ? '' : parent, folders: folders.sort(byName), files: files.sort(byName)};
}

/** What a path holds: the files that would be translated, and the series notes found for each folder. */
function scan(input, targets, recursive) {
  const full = cleanPath(input);
  if (!fs.existsSync(full)) throw new Error(`Not found: ${full}`);
  const files = collectInputs([full], targets, {recursive});
  const dirs = new Map();
  for (const f of files) {
    const d = path.dirname(path.resolve(f));
    dirs.set(d, (dirs.get(d) || 0) + 1);
  }
  // Targets whose translation is already there: skipped on the run unless "redo" is chosen.
  const done = f => targets.filter(to => FORMATS.some(fmt => fs.existsSync(path.join(path.dirname(f), outputName(path.basename(f), to, {format: fmt})))));
  return {
    path: full,
    files: files.map(f => ({path: path.resolve(f), name: path.basename(f), dir: path.dirname(path.resolve(f)), done: done(f)})),
    folders: [...dirs].map(([dir, count]) => {
      const found = findNotes(dir);
      return {dir, name: path.basename(dir) || dir, count, found, counts: found ? countNotes(found) : null, here: path.join(dir, NOTES_FILE), parent: path.join(path.dirname(dir), NOTES_FILE)};
    }),
  };
}

/** The page's choice for one folder, turned into {file, glossary}: the same answers the command line asks for. */
function notesFor(dir, choice, targets) {
  const empty = () => Object.fromEntries(targets.map(t => [t, null]));
  const c = choice || {mode: findNotes(dir) ? 'use' : 'none'};
  let file = null;
  if (c.mode === 'use' || c.mode === 'fresh') file = findNotes(dir);
  else if (c.mode === 'here') file = path.join(dir, NOTES_FILE);
  else if (c.mode === 'parent') file = path.join(path.dirname(dir), NOTES_FILE);
  else if (c.mode === 'other' && c.path) file = path.resolve(notesPath(cleanPath(c.path)));
  return {file, glossary: file && c.mode !== 'fresh' ? loadNotes(file, targets) : empty()};
}

// validateDocs' reasons, as short codes the page shows in its own language.
const issueCode = reason => (reason.startsWith('timestamp') ? 'timing' : reason.startsWith('unexpected') ? 'script' : reason);

/**
 * A translation next to its source, subtitle by subtitle, for the page's compare view.
 * Each row has both timings and what looks wrong: timing, empty, untranslated, script (letters from another alphabet).
 */
function compare(source, translation) {
  const src = formats.parse(source.text, null, source.name);
  const tr = formats.parse(translation.text, null, translation.name);
  // A converted file lists its subtitles in time order, so the source is compared in that order too.
  const srcCues = tr.format === src.format ? src.cues : [...src.cues].sort((a, b) => a.start - b.start);
  const issues = new Map();
  for (const it of validateDocs({cues: srcCues}, tr, translation.to)) {
    if (it.index >= 0) issues.set(it.index, [...(issues.get(it.index) || []), issueCode(it.reason)]);
  }
  return {
    source: {name: source.name, count: src.cues.length},
    translation: {name: translation.name, count: tr.cues.length, to: translation.to || null},
    rows: tr.cues.map((c, i) => ({
      time: [c.start, c.end],
      sourceTime: srcCues[i] ? [srcCues[i].start, srcCues[i].end] : null,
      source: srcCues[i] ? srcCues[i].text : null,
      text: c.text,
      issues: issues.get(i) || [],
    })),
  };
}

/**
 * Local web UI. Binds to 127.0.0.1 only: it can use the API keys on this machine and
 * read and write subtitle files, so it must not be reachable from the network.
 * @param {object} o {port, env, settings, open: open the browser, strictPort: fail instead of trying the next port, configFile}
 */
function serve({port = 3210, env, settings = {}, open = false, strictPort = false, configFile} = {}) {
  const jobs = new Map();
  const page = fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'));
  const texts = fs.readFileSync(path.join(__dirname, '..', 'web', 'i18n.js'));
  const remembered = {...(settings.models || {})};
  const json = (res, code, data) => {
    res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(JSON.stringify(data));
  };

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      // Requests must come from this page: blocks other websites from driving the local server.
      // The Host check also stops DNS-rebinding, where a remote page points its own name at 127.0.0.1.
      const origin = req.headers.origin;
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '') || (origin && new URL(origin).host !== req.headers.host)) {
        return json(res, 403, {error: 'Request refused: this server only answers its own page on localhost'});
      }

      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY'});
        return res.end(page);
      }
      if (req.method === 'GET' && url.pathname === '/i18n.js') {
        // The page's texts in every language it offers.
        res.writeHead(200, {'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store'});
        return res.end(texts);
      }
      if (req.method === 'GET' && url.pathname === '/api/meta') {
        return json(res, 200, {
          providers: listProviders().map(p => ({
            ...p,
            ready: !p.needsKey || Boolean(env[p.env]) || (p.id === 'anthropic' && Boolean(env.ANTHROPIC_AUTH_TOKEN)),
            urlReady: !p.urlEnv || Boolean(env[p.urlEnv]),
            remembered: remembered[p.id] || null,
            keyHelp: p.needsKey ? keyHelp(p.id) : null,
          })),
          languages: LANGUAGES,
          rtl: Object.keys(LANGUAGES).filter(isRTL),
          genres: Object.keys(GENRES),
          cwd: process.cwd(),
          defaults: {
            to: [].concat(settings.to || 'he').flatMap(s => String(s).split(',')).map(normalizeLang).filter(Boolean),
            from: settings.from || 'auto',
            provider: settings.provider || (env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN ? 'anthropic' : 'gtx'),
            genre: settings.genre || 'movie',
          },
        });
      }
      const m = url.pathname.match(/^\/api\/job\/([\w-]+)(\/cancel|\/output|\/compare|\/source|\/edited)?$/);
      if (m && !m[2] && req.method === 'GET') {
        const job = jobs.get(m[1]);
        if (!job) return json(res, 404, {error: 'No such job'});
        // Polled while the job runs: names only. The page asks for a translation's text with /output when it is shown or saved.
        const files = job.files.map(f => ({...f, outputs: f.outputs.map(o => ({to: o.to, name: o.name}))}));
        return json(res, 200, {status: job.status, engine: job.engine, approx: job.approx, notesSaved: job.notesSaved, onDisk: job.onDisk, files});
      }
      if (req.method !== 'POST') return json(res, 404, {error: 'Not found'});
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');

      if (m) {
        const job = jobs.get(m[1]);
        if (!job) return json(res, 404, {error: 'No such job'});
        if (m[2] === '/cancel') {
          job.abort.abort(new Error('cancelled'));
          return json(res, 200, {ok: true});
        }
        // Only files of this job: its sources, and the translations it produced.
        const fi = Number(body.file);
        const f = job.files[fi];
        if (!f) return json(res, 404, {error: 'No such file'});
        const source = () => ({name: f.name, text: decodeBuffer(job.onDisk ? fs.readFileSync(f.path) : job.sources[fi]).text});
        if (m[2] === '/source') return json(res, 200, {name: f.name, content: source().text});
        const out = (job.onDisk ? f.written : f.outputs)[Number(body.index)];
        if (!out) return json(res, 404, {error: 'No such translation'});
        const translation = {name: out.name, to: out.to, text: job.onDisk ? fs.readFileSync(out.path, 'utf8') : out.content};
        // The whole translated file, for the preview and the Save button.
        if (m[2] === '/output') return json(res, 200, {name: out.name, content: translation.text});
        if (m[2] === '/compare') return json(res, 200, compare(source(), translation));
        // '/edited': the translation with the subtitles changed on the page, everything else as it was.
        const doc = formats.parse(translation.text, null, translation.name);
        const edits = body.edits && typeof body.edits === 'object' && !Array.isArray(body.edits) ? body.edits : {};
        for (const [k, v] of Object.entries(edits)) {
          if (!/^\d+$/.test(k) || Number(k) >= doc.cues.length || typeof v !== 'string') return json(res, 400, {error: 'These edits do not match the translation'});
        }
        return json(res, 200, {name: out.name, content: formats.withEdits(doc, edits)});
      }
      if (url.pathname === '/api/models') {
        const out = await listModels(body.provider, {env, apiKey: body.apiKey || undefined, url: body.url || undefined, pricing: settings.pricing});
        return json(res, 200, {
          live: out.live, error: out.error, needsKey: out.needsKey, source: out.source,
          models: out.models.map(x => ({id: x.id, name: x.name, price: x.price, approx: x.approx, priceText: formatPrice(x.price, x.approx), isDefault: x.isDefault})),
        });
      }
      if (url.pathname === '/api/browse') return json(res, 200, browse(body.dir));
      if (url.pathname === '/api/scan') {
        const to = [].concat(body.to || 'he').map(normalizeLang).filter(Boolean);
        return json(res, 200, scan(body.path, to, Boolean(body.recursive)));
      }
      if (url.pathname === '/api/open-folder') {
        const dir = cleanPath(body.path);
        if (!fs.statSync(dir).isDirectory()) throw new Error('Not a folder');
        openWith(dir);
        return json(res, 200, {ok: true});
      }
      if (url.pathname === '/api/translate') {
        const o = body.options || {};
        const to = [...new Set([].concat(o.to || 'he').map(normalizeLang).filter(Boolean))];
        if (!to.length) throw new Error('Choose at least one language to translate to');
        const shared = {env, effort: o.effort || undefined};
        const chain = [createProvider(o.provider || 'gtx', {...shared, apiKey: o.apiKey || undefined, url: o.url || undefined, model: o.model || undefined})];
        for (const f of [].concat(o.fallback || (chain[0].fallback ? [chain[0].fallback] : []))) {
          try { chain.push(createProvider(f, shared)); } catch { /* fallback without a key: skip */ }
        }
        const primary = chain[0];
        const llm = primary.kind === 'llm';
        const pricing = {...(settings.pricing || {})};
        let approx = false;
        if (llm) {
          const found = priceInfo(await loadCatalog(), primary.id, primary.model, pricing);
          if (found.price) pricing[primary.model] = found.price;
          approx = found.approx;
          if (o.rememberModel && remembered[primary.id] !== primary.model) {
            try { rememberModel(primary.id, primary.model, configFile); remembered[primary.id] = primary.model; } catch { /* not worth failing the job for */ }
          }
        }

        // Files on this computer (written next to them, like the command line) or files dropped on the page (downloaded).
        const onDisk = Array.isArray(body.paths) && body.paths.length > 0;
        const inputs = onDisk
          ? body.paths.map(p => ({path: cleanPath(p), name: path.basename(cleanPath(p))}))
          : (body.files || []).map(f => ({name: path.basename(String(f.name)), data: f.data}));
        if (!inputs.length) throw new Error('Nothing to translate: choose a folder or files first');
        const notes = new Map();
        const noNotes = () => ({file: null, glossary: Object.fromEntries(to.map(t => [t, null]))});
        if (onDisk) for (const dir of new Set(inputs.map(f => path.dirname(f.path)))) notes.set(dir, llm ? notesFor(dir, (body.notes || {})[dir], to) : noNotes());
        const shareUploads = noNotes();

        const id = crypto.randomUUID();
        const abort = new AbortController();
        const job = {
          id, status: 'running', abort, onDisk, notesSaved: [],
          // Dropped files, kept for the compare view and the original's download. Never sent with the progress.
          sources: onDisk ? [] : inputs.map(f => Buffer.from(String(f.data || ''), 'base64')),
          engine: `${primary.label}${primary.model ? ` (${primary.model})` : ''}`,
          approx,
          files: inputs.map(f => ({name: f.name, path: f.path || null, dir: f.path ? path.dirname(f.path) : null, progress: {}, note: '', reports: null, outputs: [], written: [], error: null})),
        };
        jobs.set(id, job);
        json(res, 200, {id});

        const common = {
          to, from: o.from, chain, genre: o.genre, description: o.description, instructions: o.instructions, analyze: o.analyze !== false,
          bilingual: Boolean(o.bilingual), originalFirst: Boolean(o.originalFirst), format: o.format || undefined,
          bilingualFormat: o.bilingualFormat || undefined, rtlMarks: Boolean(o.rtlMarks), force: Boolean(o.force), pricing, signal: abort.signal,
        };
        (async () => {
          for (let i = 0; i < inputs.length; i++) {
            const state = job.files[i];
            const hooks = {onProgress: p => { state.progress[p.to] = {done: p.done, total: p.total}; }, onEvent: msg => { state.note = msg; }};
            try {
              if (onDisk) {
                const note = notes.get(path.dirname(inputs[i].path));
                const out = await translateFile(inputs[i].path, {...common, ...hooks, glossary: note.glossary});
                state.reports = out.reports;
                state.written = out.written.map(w => ({path: w, name: path.basename(w), to: (out.reports.find(r => r.name === path.basename(w)) || {}).to}));
                if (note.file && saveNotes(note.file, note.glossary) && !job.notesSaved.includes(note.file)) job.notesSaved.push(note.file);
              } else {
                const out = await translateContent({...common, ...hooks, buffer: job.sources[i], filename: inputs[i].name, glossary: shareUploads.glossary});
                state.reports = out.reports;
                state.outputs = out.outputs;
              }
            } catch (err) {
              state.error = err.message;
              if (err.fatal || abort.signal.aborted) {
                for (const rest of job.files.slice(i + 1)) rest.error = abort.signal.aborted ? 'cancelled' : 'skipped: same error as above';
                break;
              }
            }
          }
          job.status = abort.signal.aborted ? 'cancelled' : 'done';
          setTimeout(() => jobs.delete(id), 3600000).unref();
        })();
        return undefined;
      }
      return json(res, 404, {error: 'Not found'});
    } catch (err) {
      return json(res, err.status || 400, {error: err.code === 'ENOENT' ? 'That folder or file does not exist' : err.message});
    }
  });

  return new Promise((resolve, reject) => {
    let tries = 0;
    server.on('error', err => {
      if (err.code === 'EADDRINUSE' && !strictPort && tries < 20) { tries++; server.listen(port + tries, '127.0.0.1'); return; }
      reject(err.code === 'EADDRINUSE' ? new Error(`Port ${port + tries} is in use: try --port ${port + tries + 1}`) : err);
    });
    server.on('listening', () => {
      const address = `http://localhost:${server.address().port}`;
      console.log(`\nSubtitle translator is open at  ${address}\nIt is reachable from this computer only. Keep this window open while you use the page; press Ctrl+C to stop.`);
      if (open) openWith(address);
    });
    server.listen(port, '127.0.0.1');
    process.once('SIGINT', () => { server.close(); resolve(130); });
  });
}

module.exports = {serve, openWith, browse, scan};
