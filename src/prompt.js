'use strict';

const {langName} = require('./languages');

const GENRES = {
  movie: 'a feature film: cinematic, natural spoken dialogue',
  series: 'a TV series: natural, conversational dialogue with consistent character voices',
  documentary: 'a documentary: accurate, clear and a little more formal',
  animation: 'an animated title: lively and suitable for a younger audience',
  comedy: 'a comedy: keep the jokes funny; adapt wordplay instead of translating it literally',
  action: 'an action title: short, punchy lines',
};

function glossaryBlock(g) {
  if (!g) return '';
  const parts = [];
  if (g.summary) parts.push(`Story so far / what this is: ${g.summary}`);
  if (g.register) parts.push(`Register: ${g.register}`);
  if (g.characters?.length) {
    parts.push('Characters (use these spellings; gender decides verb and adjective forms where the target language marks it):');
    for (const c of g.characters) {
      parts.push(`- ${c.name}${c.target ? ` → ${c.target}` : ''}${c.gender ? ` (${c.gender})` : ''}${c.note ? `, ${c.note}` : ''}`);
    }
  }
  if (g.terms?.length) {
    parts.push('Glossary (always translate these terms this way):');
    for (const t of g.terms) parts.push(`- ${t.source} → ${t.target}`);
  }
  return parts.length ? `\n\n# Reference for this title\n${parts.join('\n')}` : '';
}

function systemPrompt({from, to, genre, description, glossary, instructions}) {
  const target = langName(to);
  const source = from && from !== 'auto' ? langName(from) : null;
  return `You are a professional subtitle translator. Translate ${source ? `from ${source} ` : ''}into ${target}.
This is ${GENRES[genre] || GENRES.movie}.${description ? `\nAbout this title: ${description}` : ''}

# How to translate
- Write what a native ${target} speaker would actually say. Translate meaning and tone, not word order. Adapt idioms, slang and cultural references.
- Subtitles are read in a second or two: keep each one about as long as its source, and never longer than two lines.
- Keep each character's voice, register and emotion consistent across lines. Use the surrounding lines to resolve who is speaking to whom, and choose grammatical gender and number accordingly.
- Names of people and places: use the established ${target} form when one exists, otherwise transliterate consistently. Do not translate names.
- Keep formatting exactly: tags such as <i>…</i>, line breaks inside a subtitle, leading dashes for two speakers, and symbols such as ♪.
- Text in brackets for the hard of hearing ([door slams], (laughs)) is translated too.
- If a line is already in ${target}, or is only a name, number or sound, return it unchanged.${instructions ? `\n- ${instructions}` : ''}${glossaryBlock(glossary)}

# Input and output
You receive JSON: "lines" are the subtitles to translate, each with an "id". "context_before" and "context_after" are neighbouring subtitles given only so you understand the scene: do not translate or return them.
Reply with a JSON array only, one object per line, same ids, same order: [{"id": 1, "text": "…"}]
Every id must appear exactly once. Never merge two subtitles into one, never split one into two, never skip one, even when a sentence continues across subtitles. No commentary, no code fences.`;
}

function userMessage({items, before, after}) {
  const payload = {};
  if (before?.length) payload.context_before = before;
  payload.lines = items;
  if (after?.length) payload.context_after = after;
  return JSON.stringify(payload);
}

function extractJSON(text) {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const candidates = [];
  for (const [open, close] of [['[', ']'], ['{', '}']]) {
    const a = cleaned.indexOf(open);
    const b = cleaned.lastIndexOf(close);
    if (a !== -1 && b > a) candidates.push({a, s: cleaned.slice(a, b + 1)});
  }
  candidates.sort((x, y) => x.a - y.a);
  for (const c of candidates) {
    try {
      return JSON.parse(c.s);
    } catch { /* try the next shape */ }
  }
  return null;
}

/** Accepts [{id,text}], {"1": "…"}, {translations|lines: […]}. Returns Map<id, text>. */
function parseTranslations(text) {
  const out = new Map();
  let data = extractJSON(text);
  if (data && !Array.isArray(data)) {
    const inner = data.translations || data.lines || data.result || data.data;
    if (Array.isArray(inner)) data = inner;
  }
  if (Array.isArray(data)) {
    for (const row of data) {
      if (!row || typeof row !== 'object') continue;
      const id = Number(row.id ?? row.index ?? row.i);
      const value = row.text ?? row.translation ?? row.t;
      if (Number.isInteger(id) && typeof value === 'string' && !out.has(id)) out.set(id, value);
    }
  } else if (data && typeof data === 'object') {
    for (const [k, v] of Object.entries(data)) {
      if (/^\d+$/.test(k) && typeof v === 'string') out.set(Number(k), v);
    }
  }
  return out;
}

function analysisPrompt({from, to, description}) {
  const target = langName(to);
  return {
    system: `You prepare a translation brief for subtitle translators working ${from && from !== 'auto' ? `from ${langName(from)} ` : ''}into ${target}. You are given the dialogue of one title (possibly sampled).${description ? ` About this title: ${description}` : ''}
Reply with one JSON object only:
{
  "summary": "2-3 sentences: what this is and what happens, written for the translator",
  "register": "one sentence on tone and formality the ${target} should have",
  "characters": [{"name": "name as it appears", "target": "name in ${target}", "gender": "male|female|unknown", "note": "optional: role, relation, how they talk"}],
  "terms": [{"source": "recurring term, nickname, place, organisation or invented word", "target": "its ${target} rendering"}]
}
Only list characters and terms that actually appear. Mark gender unknown unless the dialogue makes it clear. At most 30 characters and 40 terms. No commentary.`,
  };
}

module.exports = {GENRES, systemPrompt, userMessage, parseTranslations, extractJSON, analysisPrompt};
