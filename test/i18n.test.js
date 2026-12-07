'use strict';
// The browser page's languages: every language has every text, with the same placeholders,
// and every text the page asks for exists.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const I18N = require('../web/i18n');
const {GENRES} = require('../src/prompt');

const FORMS = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);
const holes = s => new Set([...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]));
const allHoles = v => (typeof v === 'string' ? holes(v) : new Set(Object.values(v).flatMap(s => [...holes(s)])));
const page = fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'), 'utf8');

test('page languages: English, Hebrew, Russian, Arabic, Spanish, French; Hebrew and Arabic right to left', () => {
  assert.deepStrictEqual(Object.keys(I18N), ['en', 'he', 'ru', 'ar', 'es', 'fr']);
  assert.deepStrictEqual(Object.keys(I18N).filter(l => I18N[l].dir === 'rtl'), ['he', 'ar']);
  for (const l of Object.keys(I18N)) assert.ok(I18N[l].name, l);
});

test('every language has every text, with the same placeholders and valid plural forms', () => {
  const en = I18N.en.s;
  for (const [lang, {s}] of Object.entries(I18N)) {
    assert.deepStrictEqual(Object.keys(s).filter(k => !(k in en)), [], `${lang}: texts English does not have`);
    for (const [key, ref] of Object.entries(en)) {
      const v = s[key];
      assert.ok(v !== undefined, `${lang}: missing ${key}`);
      if (typeof v === 'object') {
        assert.ok(typeof v.other === 'string', `${lang}: ${key} needs an "other" form`);
        for (const f of Object.keys(v)) assert.ok(FORMS.has(f), `${lang}: ${key} has an unknown plural form "${f}"`);
        for (const [f, text] of Object.entries(v)) assert.strictEqual(typeof text, 'string', `${lang}: ${key}.${f}`);
      } else assert.strictEqual(typeof v, 'string', `${lang}: ${key}`);
      assert.deepStrictEqual([...allHoles(v)].sort(), [...allHoles(ref)].sort(), `${lang}: ${key} placeholders`);
      assert.ok(String(typeof v === 'object' ? v.other : v).trim(), `${lang}: ${key} is empty`);
    }
  }
});

test('every text the page asks for exists', () => {
  const en = I18N.en.s;
  // Whole names only: T('step.' + id) is checked below with the names it is built from.
  const used = [...page.matchAll(/\bT[ES]?\('(\w+\.\w+)'/g)].map(m => m[1]);
  assert.ok(used.length > 150, `found ${used.length} texts in the page`);
  // Translator messages and engine notes are looked up through tables: 'srv.…' and 'label.…'.
  used.push(...[...page.matchAll(/'((?:srv|label)\.\w+)'/g)].map(m => m[1]));
  assert.deepStrictEqual([...new Set(used.filter(k => !(k in en)))], [], 'texts missing from i18n.js');
  // Texts the page builds from a name.
  for (const id of ['engine', 'key', 'model', 'langs', 'files', 'about', 'output', 'review']) assert.ok(`step.${id}` in en, `step.${id}`);
  for (const id of ['engine', 'model', 'langs', 'files', 'about', 'output', 'review']) assert.ok(`lead.${id}` in en, `lead.${id}`);
  for (const g of Object.keys(GENRES)) assert.ok(`genre.${g}` in en, `genre.${g}`);
  const blurbs = page.match(/^const BLURBS = \[([^\]]+)\]/m);
  assert.ok(blurbs, 'BLURBS list in the page');
  for (const id of blurbs[1].match(/[\w-]+/g)) assert.ok(`blurb.${id}` in en, `blurb.${id}`);
  // Nothing in English is left unused.
  const dynamic = /^(step|lead|genre|blurb)\./;
  assert.deepStrictEqual(Object.keys(en).filter(k => !dynamic.test(k) && !used.includes(k)), [], 'texts the page never uses');
});
