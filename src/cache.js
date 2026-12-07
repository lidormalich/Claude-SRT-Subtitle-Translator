'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const sha = s => crypto.createHash('sha1').update(s).digest('hex');

function defaultCacheDir() {
  if (process.env.SRT_TRANSLATE_CACHE) return process.env.SRT_TRANSLATE_CACHE;
  const base = process.platform === 'win32'
    ? process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
    : process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache');
  return path.join(base, 'srt-translate');
}

/**
 * One small JSON file per (source file, target, provider, model, settings) job.
 * Every translated line is written as it arrives, so an interrupted run resumes
 * and only pays for what is still missing.
 */
class JobCache {
  constructor(jobKey, {dir, enabled = true} = {}) {
    this.enabled = enabled;
    this.file = path.join(dir || defaultCacheDir(), `${sha(jobKey).slice(0, 24)}.json`);
    this.data = {lines: {}, analysis: null};
    this.dirty = false;
    if (!enabled) return;
    try {
      const loaded = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (loaded && typeof loaded.lines === 'object') this.data = loaded;
    } catch { /* no cache yet */ }
  }

  /** A line is keyed with its neighbours: the same words in another scene may translate differently. */
  static lineKey(prev, text, next) {
    return sha(`${prev ?? ''}\u0001${text}\u0001${next ?? ''}`).slice(0, 20);
  }

  get(key) { return this.enabled ? this.data.lines[key] : undefined; }
  set(key, value) { this.data.lines[key] = value; this.dirty = true; }
  get analysis() { return this.enabled ? this.data.analysis : null; }
  set analysis(v) { this.data.analysis = v; this.dirty = true; }

  save() {
    if (!this.enabled || !this.dirty) return;
    try {
      fs.mkdirSync(path.dirname(this.file), {recursive: true});
      const tmp = `${this.file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data));
      fs.renameSync(tmp, this.file);
      this.dirty = false;
    } catch { /* a cache that cannot be written is not worth failing the job for */ }
  }
}

module.exports = {JobCache, sha, defaultCacheDir};
