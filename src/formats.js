'use strict';

// Subtitle parsing and writing for SRT, WebVTT, ASS/SSA and LRC.
// Only cue text ever leaves this module for translation; timing, numbering,
// headers and styles are kept locally and re-inserted on output.

const FORMATS = ['srt', 'vtt', 'ass', 'lrc'];

const pad = (n, w = 2) => String(n).padStart(w, '0');

function splitMs(ms) {
  ms = Math.max(0, Math.round(ms));
  return {h: Math.floor(ms / 3600000), m: Math.floor(ms / 60000) % 60, s: Math.floor(ms / 1000) % 60, ms: ms % 1000};
}
const msToSrt = v => { const t = splitMs(v); return `${pad(t.h)}:${pad(t.m)}:${pad(t.s)},${pad(t.ms, 3)}`; };
const msToVtt = v => { const t = splitMs(v); return `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}.${pad(t.ms, 3)}`; };
const msToAss = v => { const t = splitMs(Math.round(v / 10) * 10); return `${t.h}:${pad(t.m)}:${pad(t.s)}.${pad(Math.floor(t.ms / 10))}`; };
const msToLrc = v => { const t = splitMs(v); return `${pad(t.h * 60 + t.m)}:${pad(t.s)}.${pad(Math.floor(t.ms / 10))}`; };

function toMs(h, m, s, frac) {
  const f = frac ? Number((frac + '00').slice(0, 3)) : 0;
  return (Number(h) || 0) * 3600000 + Number(m) * 60000 + Number(s) * 1000 + f;
}

const normalize = content => content.replace(/^﻿/, '').replace(/\r\n?/g, '\n');

function detectFormat(content, filename = '') {
  const head = content.slice(0, 4000);
  if (/^﻿?\s*WEBVTT/.test(head)) return 'vtt';
  if (/^\s*\[Script Info\]/im.test(head) || /^Dialogue:\s/m.test(content)) return 'ass';
  if (/\d{1,3}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,3}:\d{2}:\d{2}/.test(head)) return 'srt';
  if (/^\s*\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/m.test(head)) return 'lrc';
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'ssa') return 'ass';
  return FORMATS.includes(ext) ? ext : null;
}

// ----------------------------------------------------------------- SRT

const SRT_TIME = /^\s*(\d{1,3}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,3}):(\d{2}):(\d{2})[,.](\d{1,3})(.*)$/;

function parseSRT(content) {
  const lines = normalize(content).split('\n');
  const timingAt = [];
  lines.forEach((l, i) => { if (SRT_TIME.test(l)) timingAt.push(i); });

  const cues = [];
  for (let k = 0; k < timingAt.length; k++) {
    const i = timingAt[k];
    const hasNumber = i > 0 && /^\s*\d+\s*$/.test(lines[i - 1]);
    let end = k + 1 < timingAt.length ? timingAt[k + 1] : lines.length;
    // The next cue's number line belongs to that cue, not to this cue's text.
    if (k + 1 < timingAt.length && end > 0 && /^\s*\d+\s*$/.test(lines[end - 1]) && end - 1 > i) end--;
    const textLines = lines.slice(i + 1, end);
    while (textLines.length && !textLines[textLines.length - 1].trim()) textLines.pop();
    while (textLines.length && !textLines[0].trim()) textLines.shift();
    const m = lines[i].match(SRT_TIME);
    cues.push({
      number: hasNumber ? lines[i - 1].trim() : String(cues.length + 1),
      timing: lines[i].trim(),
      start: toMs(m[1], m[2], m[3], m[4]),
      end: toMs(m[5], m[6], m[7], m[8]),
      text: textLines.map(l => l.trimEnd()).join('\n'),
    });
  }
  return {format: 'srt', cues};
}

function writeSRT(doc, texts) {
  const out = [];
  doc.cues.forEach((cue, i) => {
    out.push(cue.number, cue.timing, texts[i], '');
  });
  return out.join('\n');
}

// ----------------------------------------------------------------- VTT

const VTT_TIME = /^\s*(?:(\d{1,3}):)?(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(?:(\d{1,3}):)?(\d{2}):(\d{2})\.(\d{3})(.*)$/;

function parseVTT(content) {
  const blocks = normalize(content).split(/\n{2,}/);
  const items = [];
  const cues = [];
  blocks.forEach((block, bi) => {
    const lines = block.split('\n');
    const ti = lines.findIndex(l => VTT_TIME.test(l));
    if (bi === 0 && /^\s*WEBVTT/.test(lines[0]) && ti === -1) return items.push({raw: block});
    if (ti === -1 || ti > 1 || /^(NOTE|STYLE|REGION)\b/.test(lines[0])) return items.push({raw: block});
    const m = lines[ti].match(VTT_TIME);
    const cue = {
      id: ti === 1 ? lines[0] : null,
      timing: lines[ti].trim(),
      settings: (m[9] || '').trim(),
      start: toMs(m[1], m[2], m[3], m[4]),
      end: toMs(m[5], m[6], m[7], m[8]),
      text: lines.slice(ti + 1).join('\n').trimEnd(),
    };
    if (!cue.text.trim()) return items.push({raw: block});
    items.push({cue: cues.length});
    cues.push(cue);
  });
  if (!items.length || !/^\s*WEBVTT/.test(items[0].raw || '')) items.unshift({raw: 'WEBVTT'});
  return {format: 'vtt', cues, items};
}

function writeVTT(doc, texts) {
  return doc.items.map(item => {
    if (item.raw !== undefined) return item.raw;
    const cue = doc.cues[item.cue];
    return (cue.id !== null ? cue.id + '\n' : '') + cue.timing + '\n' + texts[item.cue];
  }).join('\n\n') + '\n';
}

// ----------------------------------------------------------------- ASS / SSA

function parseAssTime(t) {
  const m = t.trim().match(/^(\d+):(\d{2}):(\d{2})[.:](\d{1,3})$/);
  return m ? toMs(m[1], m[2], m[3], m[4]) : 0;
}

function parseASS(content) {
  const lines = normalize(content).split('\n');
  const cues = [];
  const refs = []; // line index -> cue index
  let section = '';
  let fields = ['Layer', 'Start', 'End', 'Style', 'Name', 'MarginL', 'MarginR', 'MarginV', 'Effect', 'Text'];

  lines.forEach((line, li) => {
    const sec = line.match(/^\s*\[(.+?)\]\s*$/);
    if (sec) { section = sec[1].toLowerCase(); return; }
    if (section !== 'events') return;
    if (/^Format:/i.test(line)) {
      fields = line.replace(/^Format:\s*/i, '').split(',').map(s => s.trim());
      return;
    }
    const m = line.match(/^(Dialogue):\s?(.*)$/);
    if (!m) return;
    const parts = m[2].split(',');
    const n = fields.length;
    if (parts.length < n) return;
    const head = parts.slice(0, n - 1);
    const rawText = parts.slice(n - 1).join(',');
    if (/\\p[1-9]/.test(rawText)) return; // vector drawing, not dialogue
    const lead = (rawText.match(/^(?:\{[^}]*\})+/) || [''])[0];
    const text = rawText.slice(lead.length).replace(/\{[^}]*\}/g, '').replace(/\\[Nn]/g, '\n').replace(/\\h/g, ' ').trim();
    if (!text) return;
    const get = name => head[fields.indexOf(name)] || '';
    refs[li] = cues.length;
    cues.push({head, lead, start: parseAssTime(get('Start')), end: parseAssTime(get('End')), style: get('Style'), text});
  });
  return {format: 'ass', cues, lines, refs};
}

function writeASS(doc, texts) {
  return doc.lines.map((line, li) => {
    const ci = doc.refs[li];
    if (ci === undefined) return line;
    const cue = doc.cues[ci];
    return `Dialogue: ${cue.head.join(',')},${cue.lead}${texts[ci].replace(/\n/g, '\\N')}`;
  }).join('\n');
}

// ----------------------------------------------------------------- LRC

const LRC_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

function parseLRC(content) {
  const lines = normalize(content).split('\n');
  const cues = [];
  const refs = [];
  lines.forEach((line, li) => {
    const m = line.match(/^\s*((?:\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]\s*)+)(.*)$/);
    if (!m || !m[2].trim()) return;
    const first = [...m[1].matchAll(LRC_TAG)][0];
    refs[li] = cues.length;
    cues.push({tags: m[1], start: toMs(0, first[1], first[2], first[3]), end: null, text: m[2].trim()});
  });
  const sorted = [...cues].sort((a, b) => a.start - b.start);
  sorted.forEach((c, i) => { c.end = i + 1 < sorted.length ? Math.max(sorted[i + 1].start, c.start + 500) : c.start + 4000; });
  return {format: 'lrc', cues, lines, refs};
}

function writeLRC(doc, texts) {
  const out = [];
  doc.lines.forEach((line, li) => {
    const ci = doc.refs[li];
    if (ci === undefined) return out.push(line);
    // LRC is one line per timestamp: extra lines repeat the tag (the usual bilingual-LRC convention).
    for (const part of texts[ci].split('\n')) out.push(doc.cues[ci].tags + part);
  });
  return out.join('\n');
}

// ----------------------------------------------------------------- conversion

const stripForSrt = t => t.replace(/<\/?(?:c|v|lang|ruby|rt)\b[^>]*>/gi, '').replace(/<\d{2}:\d{2}(?::\d{2})?\.\d{3}>/g, '');
const stripTags = t => t.replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '');
const srtToAssText = t => t
  .replace(/<(i|b|u)>/gi, (_, x) => `{\\${x.toLowerCase()}1}`)
  .replace(/<\/(i|b|u)>/gi, (_, x) => `{\\${x.toLowerCase()}0}`)
  .replace(/<[^>]+>/g, '')
  .replace(/\n/g, '\\N');

const ASS_HEADER = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,70,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,60,60,50,1
Style: Secondary,Arial,55,&H00FFFF00,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,2.5,1,2,60,60,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;

function sortedCues(doc, texts) {
  return doc.cues.map((c, i) => ({start: c.start, end: c.end, text: texts[i]})).sort((a, b) => a.start - b.start);
}

function convert(doc, texts, format) {
  const cues = sortedCues(doc, texts);
  if (format === 'srt') {
    return cues.map((c, i) => `${i + 1}\n${msToSrt(c.start)} --> ${msToSrt(c.end)}\n${stripForSrt(c.text)}\n`).join('\n');
  }
  if (format === 'vtt') {
    return 'WEBVTT\n\n' + cues.map(c => `${msToVtt(c.start)} --> ${msToVtt(c.end)}\n${c.text}\n`).join('\n');
  }
  if (format === 'ass') {
    const ev = cues.map(c => `Dialogue: 0,${msToAss(c.start)},${msToAss(c.end)},Default,,0,0,0,,${srtToAssText(c.text)}`);
    return ASS_HEADER + '\n' + ev.join('\n') + '\n';
  }
  if (format === 'lrc') {
    return cues.map(c => `[${msToLrc(c.start)}]${stripTags(c.text).replace(/\n/g, ' ')}`).join('\n') + '\n';
  }
  throw new Error(`Unknown output format: ${format}`);
}

/** Bilingual ASS with one style per language (translation large and white, original smaller and cyan). */
function bilingualASS(doc, translations, originalFirst) {
  const ev = [];
  doc.cues.map((c, i) => ({c, i})).sort((a, b) => a.c.start - b.c.start).forEach(({c, i}) => {
    const t = `${msToAss(c.start)},${msToAss(c.end)}`;
    const tr = `Dialogue: 0,${t},Default,,0,0,0,,${srtToAssText(translations[i])}`;
    const or = `Dialogue: 0,${t},Secondary,,0,0,0,,${srtToAssText(c.text)}`;
    // Both are bottom-aligned, so the first event listed sits lower on screen.
    ev.push(...(originalFirst ? [tr, or] : [or, tr]));
  });
  return ASS_HEADER + '\n' + ev.join('\n') + '\n';
}

// ----------------------------------------------------------------- public API

const PARSERS = {srt: parseSRT, vtt: parseVTT, ass: parseASS, lrc: parseLRC};
const WRITERS = {srt: writeSRT, vtt: writeVTT, ass: writeASS, lrc: writeLRC};

function parse(content, format, filename) {
  const fmt = format || detectFormat(content, filename);
  if (!fmt || !PARSERS[fmt]) throw new Error('Unrecognized subtitle format (expected srt, vtt, ass or lrc)');
  return PARSERS[fmt](content);
}

/**
 * @param {object} doc         result of parse()
 * @param {string[]} translations one entry per cue
 * @param {{format?: string, bilingual?: boolean, originalFirst?: boolean}} [opts]
 */
function serialize(doc, translations, opts = {}) {
  const format = opts.format || doc.format;
  if (translations.length !== doc.cues.length) throw new Error('Translation count does not match cue count');
  if (opts.bilingual && format === 'ass' && doc.format !== 'ass') return bilingualASS(doc, translations, opts.originalFirst);
  const texts = opts.bilingual
    ? doc.cues.map((c, i) => (opts.originalFirst ? `${c.text}\n${translations[i]}` : `${translations[i]}\n${c.text}`))
    : translations;
  return format === doc.format ? WRITERS[format](doc, texts) : convert(doc, texts, format);
}

/** Dialogue only, no timing: for summaries or feeding other tools. */
const extractText = doc => doc.cues.map(c => stripTags(c.text).replace(/\n/g, ' ')).join('\n') + '\n';

/**
 * The same document with some subtitles' text replaced: `edits` is {cueIndex: text}.
 * Timing, numbering and everything else are written back as they were; in ASS, lines not edited are kept byte for byte.
 */
function withEdits(doc, edits) {
  const edited = i => Object.hasOwn(edits, i);
  // A blank line would end an SRT or VTT subtitle early: keep the text's lines, drop empty ones.
  const clean = t => String(t).replace(/\r\n?/g, '\n').split('\n').map(l => l.trimEnd()).filter(l => l.trim()).join('\n');
  const texts = doc.cues.map((c, i) => (edited(i) ? clean(edits[i]) : c.text));
  const out = WRITERS[doc.format](doc, texts);
  if (doc.format !== 'ass') return out;
  return out.split('\n').map((line, li) => (doc.refs[li] !== undefined && !edited(doc.refs[li]) ? doc.lines[li] : line)).join('\n');
}

module.exports = {FORMATS, detectFormat, parse, serialize, withEdits, extractText, stripTags, msToSrt};
