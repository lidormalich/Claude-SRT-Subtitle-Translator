'use strict';

const {SCRIPT, scriptsOf, countScript, isRTL} = require('./languages');

const letters = s => (s.match(/\p{L}/gu) || []).length;
const plain = s => s.replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '');

/** True when there is nothing to translate (music notes, numbers, punctuation only). */
const isTrivial = text => letters(plain(text)) === 0;

/**
 * Sanity-check one translated line. Returns null when fine, otherwise a short reason.
 * Catches the failures LLMs actually produce: blanks, lines left in the source
 * language, and characters from an unrelated script.
 */
function checkTranslation(source, output, to) {
  const src = plain(source);
  const out = plain(output || '');
  if (!out.trim()) return 'empty';
  const want = scriptsOf(to);
  if (!want) return null;

  const inTarget = want.reduce((n, s) => n + countScript(out, s), 0);
  const srcInTarget = want.reduce((n, s) => n + countScript(src, s), 0);
  // A sentence-length line with no target-script letters was not translated.
  // Short lines are exempt: names, "OK", brands and numbers legitimately stay as they are.
  if (inTarget === 0 && srcInTarget === 0 && letters(src) >= 12 && src.trim().split(/\s+/).length >= 3) return 'untranslated';

  for (const script of Object.keys(SCRIPT)) {
    if (want.includes(script)) continue;
    if (countScript(out, script) > 0 && countScript(src, script) === 0) return `unexpected ${script} characters`;
  }
  return null;
}

/** Leading ASS-style position tags such as {\an8} must survive untouched. */
function splitLeadTags(text) {
  const lead = (text.match(/^(?:\{\\[^}]*\}\s*)+/) || [''])[0];
  return {lead, body: text.slice(lead.length)};
}

const visibleLength = s => plain(s).length;

/** Re-balance over-long lines into at most `maxLines` lines without touching dialogue dashes or tags with attributes. */
function wrapText(text, max = 42, maxLines = 2) {
  const lines = text.split('\n');
  if (lines.every(l => visibleLength(l) <= max)) return text;
  if (lines.some(l => /^\s*[-–—]/.test(l)) && lines.length > 1) return text;
  if (/<[^>]*\s[^>]*>/.test(text)) return text;
  const words = text.replace(/\n/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length < 2) return text;
  const total = visibleLength(words.join(' '));
  const n = Math.min(maxLines, Math.max(2, Math.ceil(total / max)));
  const target = total / n;
  const out = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    const linesLeft = n - out.length;
    if (cur && linesLeft > 1 && visibleLength(next) > target && Math.abs(visibleLength(cur) - target) <= Math.abs(visibleLength(next) - target)) {
      out.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) out.push(cur);
  return out.join('\n');
}

/**
 * Prefix RTL lines with U+200F so players that pick direction from the first strong
 * character still render lines that start with a digit, dash or Latin name correctly.
 */
function addRtlMarks(text, to) {
  if (!isRTL(to)) return text;
  return text.split('\n').map(l => (/[֐-ࣿ]/.test(l) && !l.startsWith('‏') ? '‏' + l : l)).join('\n');
}

/** Compare a finished translation against its source file. Returns a list of {index, reason}. */
function validateDocs(sourceDoc, translatedDoc, to) {
  const issues = [];
  if (sourceDoc.cues.length !== translatedDoc.cues.length) {
    issues.push({index: -1, reason: `cue count differs: source ${sourceDoc.cues.length}, translation ${translatedDoc.cues.length}`});
  }
  const n = Math.min(sourceDoc.cues.length, translatedDoc.cues.length);
  for (let i = 0; i < n; i++) {
    const s = sourceDoc.cues[i];
    const t = translatedDoc.cues[i];
    if (Math.abs(s.start - t.start) > 10 || Math.abs((s.end ?? 0) - (t.end ?? 0)) > 10) issues.push({index: i, reason: 'timestamp differs from source'});
    if (isTrivial(s.text)) continue;
    const why = checkTranslation(s.text, t.text, to);
    if (why) issues.push({index: i, reason: why});
  }
  return issues;
}

module.exports = {isTrivial, checkTranslation, splitLeadTags, wrapText, addRtlMarks, validateDocs, plain};
