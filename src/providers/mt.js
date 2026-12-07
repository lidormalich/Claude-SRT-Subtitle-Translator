'use strict';

const {fetchJSON} = require('../http');
const {googleCode, azureCode, deeplTarget, deeplSource, langName} = require('../languages');

// Each engine: (lines[], {from, to, key, url, model, region, signal}) -> translated lines[], same length and order.
// `from` may be 'auto'. Lines are single-line strings (the pipeline splits cues).

const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};
const unescapeHtml = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') {
    const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : m;
  }
  return ENT[e.toLowerCase()] ?? m;
});

function expect(arr, n, who) {
  if (!Array.isArray(arr) || arr.length !== n || arr.some(x => typeof x !== 'string')) {
    throw new Error(`Invalid response from ${who}`);
  }
  return arr;
}

async function oneByOne(lines, fn) {
  const out = [];
  for (const line of lines) out.push(await fn(line));
  return out;
}

// Google's website-translation gateway. The key below is the public one embedded in
// Google's own translate widget, not a secret. Free and rate-limited.
const GTX_URL = 'https://translate-pa.googleapis.com/v1/translateHtml';
const GTX_PUBLIC_KEY = 'AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520';

async function gtx(lines, o) {
  const data = await fetchJSON(o.url || GTX_URL, {
    headers: {'Content-Type': 'application/json+protobuf', 'X-Goog-API-Key': GTX_PUBLIC_KEY},
    body: [[lines.map(escapeHtml), googleCode(o.from), googleCode(o.to)], 'te_lib'],
    signal: o.signal,
    timeout: 60000,
  });
  return expect(data && data[0], lines.length, 'Google Translate (free)').map(unescapeHtml);
}

// The translator built into Microsoft Edge (Azure Translator behind it). Free, no key.
async function edge(lines, o) {
  const from = o.from === 'auto' ? '' : azureCode(o.from);
  const url = `https://edge.microsoft.com/translate/translatetext?from=${encodeURIComponent(from)}&to=${encodeURIComponent(azureCode(o.to))}&isEnterpriseClient=false`;
  const data = await fetchJSON(url, {headers: {'Content-Type': 'application/json'}, body: lines, signal: o.signal, timeout: 60000});
  return expect(Array.isArray(data) ? data.map(d => d?.translations?.[0]?.text) : null, lines.length, 'Edge Translate');
}

async function google(lines, o) {
  const body = {q: lines, target: googleCode(o.to), format: 'text'};
  if (o.from !== 'auto') body.source = googleCode(o.from);
  const data = await fetchJSON('https://translation.googleapis.com/language/translate/v2', {
    headers: {'Content-Type': 'application/json', 'X-Goog-Api-Key': o.key},
    body,
    signal: o.signal,
  });
  return expect(data?.data?.translations?.map(t => t.translatedText), lines.length, 'Google Cloud Translation');
}

async function deepl(lines, o) {
  const host = /:fx$/.test(o.key) ? 'api-free.deepl.com' : 'api.deepl.com';
  const body = {text: lines, target_lang: deeplTarget(o.to), split_sentences: '0', preserve_formatting: true};
  if (o.from !== 'auto') body.source_lang = deeplSource(o.from);
  const data = await fetchJSON(o.url || `https://${host}/v2/translate`, {
    headers: {'Content-Type': 'application/json', Authorization: `DeepL-Auth-Key ${o.key}`},
    body,
    signal: o.signal,
  });
  return expect(data?.translations?.map(t => t.text), lines.length, 'DeepL');
}

async function azure(lines, o) {
  const from = o.from === 'auto' ? '' : `&from=${azureCode(o.from)}`;
  const headers = {'Content-Type': 'application/json', 'Ocp-Apim-Subscription-Key': o.key};
  if (o.region) headers['Ocp-Apim-Subscription-Region'] = o.region;
  const data = await fetchJSON(`https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=${azureCode(o.to)}${from}`, {
    headers,
    body: lines.map(Text => ({Text})),
    signal: o.signal,
  });
  return expect(Array.isArray(data) ? data.map(d => d?.translations?.[0]?.text) : null, lines.length, 'Azure Translator');
}

const qwenMt = (lines, o) => oneByOne(lines, async text => {
  const data = await fetchJSON(o.url, {
    headers: {'Content-Type': 'application/json', Authorization: `Bearer ${o.key}`},
    body: {
      model: o.model,
      messages: [{role: 'user', content: text}],
      translation_options: {source_lang: o.from === 'auto' ? 'auto' : langName(o.from), target_lang: langName(o.to)},
      stream: false,
    },
    signal: o.signal,
  });
  const out = data?.choices?.[0]?.message?.content;
  if (typeof out !== 'string') throw new Error('Invalid response from Qwen-MT');
  return out.trim();
});

const CHUNK = {gtx: 40, edge: 40, google: 100, deepl: 50, azure: 50, 'qwen-mt': 10};

module.exports = {
  engines: {gtx, edge, google, deepl, azure, 'qwen-mt': qwenMt},
  CHUNK,
  unescapeHtml,
};
