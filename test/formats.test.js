'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {parse, serialize, withEdits, detectFormat, extractText} = require('../src/formats');
const {decodeBuffer} = require('../src/encoding');
const {outputName, baseName, isOutputFile} = require('../src/translate');
const {parseDotEnv} = require('../src/config');

const SRT = `1
00:00:01,000 --> 00:00:03,500
Hello there.
How are you?

2
00:00:04,000 --> 00:00:06,000 X1:100 X2:200
<i>Fine.</i>

3
00:01:00,5 --> 00:01:02,000
Last one`;

test('srt: parses cues, timing and multi-line text', () => {
  const doc = parse(SRT);
  assert.equal(doc.format, 'srt');
  assert.equal(doc.cues.length, 3);
  assert.equal(doc.cues[0].text, 'Hello there.\nHow are you?');
  assert.equal(doc.cues[0].start, 1000);
  assert.equal(doc.cues[0].end, 3500);
  assert.equal(doc.cues[2].start, 60500);
});

test('srt: BOM, CRLF, missing numbers and a blank line inside a cue', () => {
  const messy = '﻿00:00:01,000 --> 00:00:02,000\r\nfirst\r\n\r\nstill first\r\n\r\n7\r\n00:00:03,000 --> 00:00:04,000\r\nsecond\r\n\r\n\r\n';
  const doc = parse(messy);
  assert.equal(doc.cues.length, 2);
  assert.equal(doc.cues[0].text, 'first\n\nstill first');
  assert.equal(doc.cues[1].number, '7');
  assert.equal(doc.cues[1].text, 'second');
});

test('srt: output keeps numbering and timing lines byte for byte', () => {
  const doc = parse(SRT);
  const out = serialize(doc, ['A', 'B', 'C']);
  assert.match(out, /^1\n00:00:01,000 --> 00:00:03,500\nA\n\n2\n00:00:04,000 --> 00:00:06,000 X1:100 X2:200\nB\n\n3\n00:01:00,5 --> 00:01:02,000\nC\n$/);
  assert.throws(() => serialize(doc, ['only one']), /count/);
});

test('vtt: NOTE/STYLE blocks and cue ids survive, only cue text changes', () => {
  const vtt = 'WEBVTT - title\n\nNOTE a comment\nwith two lines\n\nSTYLE\n::cue { color: red }\n\nintro\n00:01.000 --> 00:02.500 align:start\nHello\n\n00:00:03.000 --> 00:00:04.000\nWorld\n';
  const doc = parse(vtt);
  assert.equal(doc.format, 'vtt');
  assert.equal(doc.cues.length, 2);
  assert.equal(doc.cues[0].id, 'intro');
  assert.equal(doc.cues[0].start, 1000);
  const out = serialize(doc, ['שלום', 'עולם']);
  assert.ok(out.includes('NOTE a comment\nwith two lines'));
  assert.ok(out.includes('::cue { color: red }'));
  assert.ok(out.includes('intro\n00:01.000 --> 00:02.500 align:start\nשלום'));
  assert.ok(out.includes('00:00:03.000 --> 00:00:04.000\nעולם'));
});

const ASS = `[Script Info]
Title: x

[V4+ Styles]
Format: Name, Fontname
Style: Default,Arial

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Comment: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,not dialogue
Dialogue: 0,0:00:01.00,0:00:03.50,Default,,0,0,0,,{\\an8}Hello, world\\Nsecond {\\i1}line{\\i0}
Dialogue: 0,0:00:04.00,0:00:05.00,Default,,0,0,0,,{\\p1}m 0 0 l 10 10{\\p0}
Dialogue: 0,0:00:06.00,0:00:07.00,Sign,,0,0,0,,Bye`;

test('ass: text with commas, tags and drawings', () => {
  const doc = parse(ASS);
  assert.equal(doc.format, 'ass');
  assert.equal(doc.cues.length, 2);
  assert.equal(doc.cues[0].text, 'Hello, world\nsecond line');
  assert.equal(doc.cues[0].start, 1000);
  const out = serialize(doc, ['שלום, עולם\nשורה', 'ביי']);
  assert.ok(out.includes('Dialogue: 0,0:00:01.00,0:00:03.50,Default,,0,0,0,,{\\an8}שלום, עולם\\Nשורה'));
  assert.ok(out.includes('{\\p1}m 0 0 l 10 10{\\p0}'));
  assert.ok(out.includes('Comment: 0,0:00:00.00'));
  assert.ok(out.includes('Sign,,0,0,0,,ביי'));
});

test('edits from the compare view change only the subtitles edited', () => {
  // ASS: the line not edited keeps its inline style tags byte for byte.
  const ass = withEdits(parse(ASS), {1: 'Goodbye'});
  assert.strictEqual(ass, ASS.replace(',,Bye', ',,Goodbye'));
  // SRT: timing and numbering stay; a blank line typed into a subtitle cannot split it in two.
  const srt = parse(SRT);
  const out = withEdits(srt, {0: 'Hi.\r\n\r\nAll good?  '});
  assert.match(out, /^1\n00:00:01,000 --> 00:00:03,500\nHi\.\nAll good\?\n\n2\n00:00:04,000 --> 00:00:06,000 X1:100 X2:200\n<i>Fine\.<\/i>\n/);
  assert.strictEqual(parse(out).cues.length, srt.cues.length);
  assert.strictEqual(withEdits(srt, {}), serialize(srt, srt.cues.map(c => c.text)));
});

test('lrc: metadata kept, repeated time tags handled', () => {
  const lrc = '[ar:Artist]\n[00:01.00]First line\n[00:05.50][01:05.50]Chorus\n[00:09.00]\n';
  const doc = parse(lrc);
  assert.equal(doc.cues.length, 2);
  const out = serialize(doc, ['א', 'ב']);
  assert.ok(out.includes('[ar:Artist]'));
  assert.ok(out.includes('[00:01.00]א'));
  assert.ok(out.includes('[00:05.50][01:05.50]ב'));
});

test('conversion and bilingual output', () => {
  const doc = parse(SRT);
  const tr = ['א', '<i>ב</i>', 'ג'];
  const vtt = serialize(doc, tr, {format: 'vtt'});
  assert.match(vtt, /^WEBVTT\n\n00:00:01\.000 --> 00:00:03\.500\nא\n/);
  const ass = serialize(doc, tr, {format: 'ass'});
  assert.ok(ass.includes('Dialogue: 0,0:00:04.00,0:00:06.00,Default,,0,0,0,,{\\i1}ב{\\i0}'));
  const bi = serialize(doc, tr, {bilingual: true});
  assert.ok(bi.includes('א\nHello there.\nHow are you?'));
  const biFirst = serialize(doc, tr, {bilingual: true, originalFirst: true});
  assert.ok(biFirst.includes('Hello there.\nHow are you?\nא'));
  const biAss = serialize(doc, tr, {bilingual: true, format: 'ass'});
  assert.ok(biAss.includes('Style: Secondary'));
  assert.equal((biAss.match(/^Dialogue:/gm) || []).length, 6);
  const back = parse(serialize(parse(vtt), tr, {format: 'srt'}));
  assert.equal(back.cues.length, 3);
  assert.equal(back.cues[2].start, 60500);
});

test('format detection and text extraction', () => {
  assert.equal(detectFormat(SRT), 'srt');
  assert.equal(detectFormat('WEBVTT\n\n00:01.000 --> 00:02.000\nhi'), 'vtt');
  assert.equal(detectFormat(ASS), 'ass');
  assert.equal(detectFormat('[00:01.00]la la'), 'lrc');
  assert.equal(extractText(parse(SRT)), 'Hello there. How are you?\nFine.\nLast one\n');
});

// Build legacy-encoded bytes by inverting TextDecoder (Node cannot encode code pages itself).
function encode(text, encoding) {
  const map = new Map();
  const dec = new TextDecoder(encoding);
  for (let b = 0; b < 256; b++) map.set(dec.decode(Uint8Array.of(b)), b);
  return Buffer.from([...text].map(ch => { if (!map.has(ch)) throw new Error(`cannot encode ${ch}`); return map.get(ch); }));
}

test('encoding detection', () => {
  const he = '1\n00:00:01,000 --> 00:00:02,000\nשלום, מה שלומך היום? אני בסדר גמור, תודה רבה לך.\n';
  const ru = '1\n00:00:01,000 --> 00:00:02,000\nПривет, как дела? Я думаю, что всё будет хорошо. Спасибо тебе большое!\n';
  const fr = '1\n00:00:01,000 --> 00:00:02,000\nÇa va très bien, merci beaucoup. Où est la bibliothèque, s\'il vous plaît ?\n';
  assert.equal(decodeBuffer(Buffer.from(he, 'utf8')).encoding, 'utf-8');
  assert.equal(decodeBuffer(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(he, 'utf8')])).text, he);
  assert.deepEqual(decodeBuffer(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(he, 'utf16le')])), {text: he, encoding: 'utf-16le'});
  assert.deepEqual(decodeBuffer(Buffer.from(he, 'utf16le')), {text: he, encoding: 'utf-16le'});
  assert.deepEqual(decodeBuffer(encode(he, 'windows-1255')), {text: he, encoding: 'windows-1255'});
  assert.deepEqual(decodeBuffer(encode(ru, 'windows-1251')), {text: ru, encoding: 'windows-1251'});
  assert.deepEqual(decodeBuffer(encode(fr, 'windows-1252')), {text: fr, encoding: 'windows-1252'});
  assert.equal(decodeBuffer(encode(ru, 'windows-1251'), 'windows-1251').text, ru);
});

test('output naming and skipping our own outputs', () => {
  assert.equal(baseName('Movie.2020.en.srt'), 'Movie.2020');
  assert.equal(baseName('Movie.2020.English.srt'), 'Movie.2020');
  assert.equal(baseName('Love.Is.srt'), 'Love.Is');
  assert.equal(baseName('Film.fr.srt', 'fr'), 'Film');
  assert.equal(outputName('Movie.en.srt', 'he', {format: 'srt'}), 'Movie.he.srt');
  assert.equal(outputName('Movie.srt', 'he', {format: 'ass', bilingual: true}), 'Movie.he.bilingual.ass');
  assert.equal(isOutputFile('Movie.he.srt', ['he']), true);
  assert.equal(isOutputFile('Movie.HEBREW.srt', ['he']), true);
  assert.equal(isOutputFile('Movie.he.bilingual.ass', ['he']), true);
  assert.equal(isOutputFile('The.He.Man.srt', ['he']), false);
  assert.equal(isOutputFile('Movie.en.srt', ['he']), false);
});

test('.env parsing', () => {
  assert.deepEqual(parseDotEnv('# c\nA=1\nexport B="two words"\nC=\'x\' \nD=val # trailing\n\nbad line'), {A: '1', B: 'two words', C: 'x', D: 'val'});
});
