'use strict';

// Legacy code pages worth guessing, with the letters we expect to see if the guess is right.
const CANDIDATES = [
  {name: 'windows-1255', good: /[א-ת]/g, bad: /[ְ-ׇװ-״]/g},
  {name: 'windows-1251', good: /[А-яЁёЄ-ї]/g, bad: /[ЂЃЉ-Џђѓљ-џ]/g},
  {name: 'windows-1256', good: /[ء-ي]/g, bad: /[À-ÿ]/g},
  {name: 'windows-1253', good: /[Α-ω]/g, bad: null},
  {name: 'windows-1254', latin: true, good: /[a-zA-ZçÇğĞıİöÖşŞüÜ]/g, bad: /[À-ÆÈ-ÕØ-Ûß-æè-õø-û]/g, needs: /[ğĞışŞİ]/},
  {name: 'windows-1250', latin: true, good: /[a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻčďěňřšťůžČĎĚŇŘŠŤŮŽáéíúýőűäöü]/g, bad: null, needs: /[ąęłńśźżčďěňřšťůžőű]/},
  {name: 'windows-1252', latin: true, good: /[a-zA-ZÀ-ÖØ-öø-ÿŒœŠšŸŽž]/g, bad: null},
];

const MULTIBYTE = [
  {name: 'gbk', good: /[一-鿿]/g},
  {name: 'big5', good: /[一-鿿]/g},
  {name: 'shift_jis', good: /[぀-ヿ一-鿿]/g},
  {name: 'euc-kr', good: /[가-힯]/g},
];

function tryDecode(buf, name, fatal) {
  try {
    return new TextDecoder(name, {fatal}).decode(buf);
  } catch {
    return null;
  }
}

const count = (s, re) => (re ? (s.match(re) || []).length : 0);

function looksUtf16(buf) {
  const n = Math.min(buf.length & ~1, 4000);
  if (n < 8) return null;
  let evenZero = 0;
  let oddZero = 0;
  for (let i = 0; i < n; i += 2) {
    if (buf[i] === 0) evenZero++;
    if (buf[i + 1] === 0) oddZero++;
  }
  const pairs = n / 2;
  if (oddZero / pairs > 0.4 && evenZero / pairs < 0.1) return 'utf-16le';
  if (evenZero / pairs > 0.4 && oddZero / pairs < 0.1) return 'utf-16be';
  return null;
}

/**
 * Decode a subtitle file of unknown encoding.
 * Order: BOM -> strict UTF-8 -> BOM-less UTF-16 -> best-scoring legacy code page.
 * @returns {{text: string, encoding: string}}
 */
function decodeBuffer(buf, forced) {
  if (forced) {
    const text = tryDecode(buf, forced, false);
    if (text === null) throw new Error(`Unsupported encoding: ${forced}`);
    return {text: text.replace(/^﻿/, ''), encoding: forced};
  }
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return {text: tryDecode(buf.subarray(3), 'utf-8', false), encoding: 'utf-8'};
  }
  if (buf[0] === 0xff && buf[1] === 0xfe) return {text: tryDecode(buf.subarray(2), 'utf-16le', false), encoding: 'utf-16le'};
  if (buf[0] === 0xfe && buf[1] === 0xff) return {text: tryDecode(buf.subarray(2), 'utf-16be', false), encoding: 'utf-16be'};

  const utf8 = tryDecode(buf, 'utf-8', true);
  if (utf8 !== null) return {text: utf8, encoding: 'utf-8'};

  const u16 = looksUtf16(buf);
  if (u16) return {text: tryDecode(buf, u16, false), encoding: u16};

  let best = null;
  const consider = (name, text, score) => {
    if (text !== null && (!best || score > best.score)) best = {name, text, score};
  };

  for (const c of MULTIBYTE) {
    const text = tryDecode(buf, c.name, true);
    if (text === null) continue;
    const high = count(text, /[^\x00-\x7F]/g);
    if (!high) continue;
    // Multi-byte decoders rarely succeed in strict mode on the wrong data, so a clean decode is strong evidence.
    consider(c.name, text, (count(text, c.good) / high) * 1.5);
  }

  for (const c of CANDIDATES) {
    const text = tryDecode(buf, c.name, false);
    if (text === null) continue;
    const high = count(text, /[^\x00-\x7F]/g);
    if (!high) continue;
    if (c.needs && !c.needs.test(text)) continue;
    // Hebrew, Russian, Arabic or Greek text is mostly non-ASCII letters; accented Latin text is mostly ASCII.
    // Without this, French in windows-1252 scores well as Cyrillic.
    const highShare = high / Math.max(1, high + count(text, /[A-Za-z]/g));
    if (c.latin ? highShare > 0.4 : highShare < 0.4) continue;
    const goodHigh = count(text.replace(/[\x00-\x7F]/g, ''), c.good);
    const junk = count(text, /[�\u0080-\u009F]/g);
    let score = (goodHigh - 2 * count(text, c.bad) - 3 * junk) / high;
    if (c.name === 'windows-1252') score *= 0.8; // generic fallback: only wins when nothing specific fits
    consider(c.name, text, score);
  }

  if (best && best.score > 0.3) return {text: best.text, encoding: best.name};
  return {text: tryDecode(buf, 'windows-1252', false) || buf.toString('latin1'), encoding: 'windows-1252'};
}

module.exports = {decodeBuffer};
