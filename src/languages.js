'use strict';

// code -> English name. Any other BCP-47 code still works: it is passed through
// to the engine as-is and named by its code in LLM prompts.
const LANGUAGES = {
  af: 'Afrikaans', am: 'Amharic', ar: 'Arabic', az: 'Azerbaijani', be: 'Belarusian',
  bg: 'Bulgarian', bn: 'Bengali', bs: 'Bosnian', ca: 'Catalan', cs: 'Czech',
  cy: 'Welsh', da: 'Danish', de: 'German', el: 'Greek', en: 'English',
  es: 'Spanish', et: 'Estonian', eu: 'Basque', fa: 'Persian', fi: 'Finnish',
  fil: 'Filipino', fr: 'French', ga: 'Irish', gl: 'Galician', gu: 'Gujarati',
  he: 'Hebrew', hi: 'Hindi', hr: 'Croatian', hu: 'Hungarian', hy: 'Armenian',
  id: 'Indonesian', is: 'Icelandic', it: 'Italian', ja: 'Japanese', ka: 'Georgian',
  kk: 'Kazakh', km: 'Khmer', kn: 'Kannada', ko: 'Korean', lt: 'Lithuanian',
  lv: 'Latvian', mk: 'Macedonian', ml: 'Malayalam', mn: 'Mongolian', mr: 'Marathi',
  ms: 'Malay', my: 'Burmese', nb: 'Norwegian', ne: 'Nepali', nl: 'Dutch',
  pa: 'Punjabi', pl: 'Polish', pt: 'Portuguese', 'pt-br': 'Brazilian Portuguese',
  ro: 'Romanian', ru: 'Russian', si: 'Sinhala', sk: 'Slovak', sl: 'Slovenian',
  sq: 'Albanian', sr: 'Serbian', sv: 'Swedish', sw: 'Swahili', ta: 'Tamil',
  te: 'Telugu', th: 'Thai', tr: 'Turkish', uk: 'Ukrainian', ur: 'Urdu',
  uz: 'Uzbek', vi: 'Vietnamese', yi: 'Yiddish', zh: 'Chinese (Simplified)',
  'zh-tw': 'Chinese (Traditional)',
};

const ALIASES = {iw: 'he', no: 'nb', 'zh-cn': 'zh', 'zh-hans': 'zh', 'zh-hant': 'zh-tw', tl: 'fil', jp: 'ja', kr: 'ko', ua: 'uk', cn: 'zh', heb: 'he', eng: 'en'};

const RTL = new Set(['he', 'ar', 'fa', 'ur', 'yi']);

// Unicode scripts that identify a language's writing system.
const SCRIPT = {
  Hebrew: /[֐-׿יִ-ﭏ]/gu,
  Arabic: /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/gu,
  Cyrillic: /[Ѐ-ԯ]/gu,
  Greek: /[Ͱ-Ͽἀ-῿]/gu,
  Han: /[㐀-䶿一-鿿]/gu,
  Kana: /[぀-ヿ]/gu,
  Hangul: /[가-힯ᄀ-ᇿ]/gu,
  Thai: /[฀-๿]/gu,
  Devanagari: /[ऀ-ॿ]/gu,
  Armenian: /[԰-֏]/gu,
  Georgian: /[Ⴀ-ჿ]/gu,
};

const LANG_SCRIPTS = {
  he: ['Hebrew'], yi: ['Hebrew'], ar: ['Arabic'], fa: ['Arabic'], ur: ['Arabic'],
  ru: ['Cyrillic'], uk: ['Cyrillic'], bg: ['Cyrillic'], be: ['Cyrillic'], mk: ['Cyrillic'],
  kk: ['Cyrillic'], mn: ['Cyrillic'], el: ['Greek'], zh: ['Han'], 'zh-tw': ['Han'],
  ja: ['Han', 'Kana'], ko: ['Hangul', 'Han'], th: ['Thai'], hi: ['Devanagari'],
  mr: ['Devanagari'], ne: ['Devanagari'], hy: ['Armenian'], ka: ['Georgian'],
};

function normalizeLang(input) {
  if (!input) return null;
  const raw = String(input).trim();
  const lower = raw.toLowerCase().replace(/_/g, '-');
  if (lower === 'auto') return 'auto';
  if (ALIASES[lower]) return ALIASES[lower];
  if (LANGUAGES[lower]) return lower;
  for (const [code, name] of Object.entries(LANGUAGES)) {
    if (name.toLowerCase() === lower) return code;
  }
  const base = lower.split('-')[0];
  if (ALIASES[base]) return ALIASES[base];
  if (lower === 'chinese') return 'zh';
  return lower;
}

const langName = code => (code === 'auto' ? 'the source language' : LANGUAGES[code] || code);
const isRTL = code => RTL.has(code);
const scriptsOf = code => LANG_SCRIPTS[code] || null;

function countScript(text, script) {
  const m = text.match(SCRIPT[script]);
  return m ? m.length : 0;
}

/** Cheap script-based guess, only used for messages and to skip already-translated files. */
function guessLanguage(text) {
  const letters = (text.match(/\p{L}/gu) || []).length;
  if (letters < 20) return null;
  const share = s => countScript(text, s) / letters;
  if (share('Hebrew') > 0.4) return 'he';
  if (share('Arabic') > 0.4) return 'ar';
  if (share('Cyrillic') > 0.4) return 'ru';
  if (share('Greek') > 0.4) return 'el';
  if (share('Hangul') > 0.3) return 'ko';
  if (share('Kana') > 0.1) return 'ja';
  if (share('Han') > 0.4) return 'zh';
  if (share('Thai') > 0.4) return 'th';
  return null;
}

// Engine-specific language codes.
const googleCode = c => ({he: 'iw', zh: 'zh-CN', 'zh-tw': 'zh-TW', nb: 'no', 'pt-br': 'pt', fil: 'tl'}[c] || c);
const azureCode = c => ({zh: 'zh-Hans', 'zh-tw': 'zh-Hant', 'pt-br': 'pt', sr: 'sr-Cyrl'}[c] || c);
const deeplTarget = c => ({en: 'EN-US', pt: 'PT-PT', 'pt-br': 'PT-BR', zh: 'ZH-HANS', 'zh-tw': 'ZH-HANT'}[c] || c.toUpperCase());
const deeplSource = c => ({'pt-br': 'PT', 'zh-tw': 'ZH'}[c] || c.split('-')[0].toUpperCase());

module.exports = {
  LANGUAGES, SCRIPT, normalizeLang, langName, isRTL, scriptsOf, countScript,
  guessLanguage, googleCode, azureCode, deeplTarget, deeplSource,
};
