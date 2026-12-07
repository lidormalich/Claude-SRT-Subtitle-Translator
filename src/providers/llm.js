'use strict';

const {fetchJSON, HttpError, RefusalError, TruncatedError} = require('../http');

// Each function: ({system, user, model, key, url, temperature, effort, signal}) -> {text, usage: {input, output}}

function chatUrl(url) {
  const u = url.replace(/\/+$/, '');
  if (/\/chat\/completions$/.test(u) || /[?&]api-version=/.test(u)) return u;
  return (/\/v\d+$/.test(u) ? u : u + '/v1') + '/chat/completions';
}

async function openaiChat(p) {
  const headers = {'Content-Type': 'application/json'};
  if (p.key) {
    if (p.spec.authHeader) headers[p.spec.authHeader] = p.key;
    else headers.Authorization = `Bearer ${p.key}`;
  }
  const body = {
    model: p.model,
    messages: [{role: 'system', content: p.system}, {role: 'user', content: p.user}],
    stream: false,
  };
  // Sent only when asked for: several current reasoning models reject any non-default temperature.
  if (p.temperature !== undefined) body.temperature = p.temperature;
  if (p.effort) body.reasoning_effort = p.effort;

  let data;
  try {
    data = await fetchJSON(chatUrl(p.url), {headers, body, signal: p.signal});
  } catch (err) {
    const optional = ['temperature', 'reasoning_effort'].filter(k => k in body && err instanceof HttpError && err.status === 400 && String(err.body).includes(k));
    if (!optional.length) throw err;
    for (const k of optional) delete body[k];
    data = await fetchJSON(chatUrl(p.url), {headers, body, signal: p.signal});
  }
  const choice = data.choices && data.choices[0];
  if (!choice) throw new Error(`Unexpected response: ${JSON.stringify(data).slice(0, 200)}`);
  if (choice.finish_reason === 'content_filter') throw new RefusalError('Blocked by the provider content filter');
  const msg = choice.message || {};
  if (msg.refusal) throw new RefusalError(String(msg.refusal).slice(0, 200));
  let text = msg.content;
  if (Array.isArray(text)) text = text.map(x => x.text || '').join('');
  if (choice.finish_reason === 'length') throw new TruncatedError();
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty response from model');
  // Open-weight reasoning models often inline their reasoning.
  text = text.replace(/<think>[\s\S]*?<\/think>/g, '');
  const u = data.usage || {};
  return {text, usage: {input: u.prompt_tokens || 0, output: u.completion_tokens || 0}};
}

// Models that take output_config.effort. Older ones (Haiku 4.5, Sonnet 4.5...) reject it.
const CLAUDE_EFFORT = /claude-(fable|mythos|opus-(4-[5-8]|[5-9])|sonnet-(4-6|[5-9])|haiku-[5-9])/;

async function anthropicChat(p) {
  const headers = {'Content-Type': 'application/json', 'anthropic-version': '2023-06-01'};
  // An OAuth token (ANTHROPIC_AUTH_TOKEN, e.g. from `ant auth print-credentials --access-token`) goes in Authorization.
  if (/^sk-ant-(?!oat)/.test(p.key) || !p.bearer) headers['x-api-key'] = p.key;
  else headers.Authorization = `Bearer ${p.key}`;

  const body = {
    model: p.model,
    max_tokens: 16000,
    // The system prompt (rules + glossary) is identical for every batch of a file, so let it be cached.
    system: [{type: 'text', text: p.system, cache_control: {type: 'ephemeral'}}],
    messages: [{role: 'user', content: p.user}],
  };
  // No temperature: current Claude models reject sampling parameters. Depth is set by effort;
  // translation does not need deep reasoning, so default low (faster and cheaper).
  if (CLAUDE_EFFORT.test(p.model)) body.output_config = {effort: p.effort || 'low'};

  let data;
  try {
    data = await fetchJSON(p.url || 'https://api.anthropic.com/v1/messages', {headers, body, signal: p.signal});
  } catch (err) {
    if (!(body.output_config && err instanceof HttpError && err.status === 400 && /output_config|effort/.test(String(err.body)))) throw err;
    delete body.output_config;
    data = await fetchJSON(p.url || 'https://api.anthropic.com/v1/messages', {headers, body, signal: p.signal});
  }
  if (data.stop_reason === 'refusal') throw new RefusalError(`Claude declined (${data.stop_details?.category || 'refusal'})`);
  // Thinking blocks can precede the answer: never read content[0] blindly.
  const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  if (data.stop_reason === 'max_tokens') throw new TruncatedError();
  if (!text.trim()) throw new Error('Empty response from Claude');
  const u = data.usage || {};
  return {
    text,
    usage: {
      input: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0),
      output: u.output_tokens || 0,
      cached: u.cache_read_input_tokens || 0,
    },
  };
}

async function geminiChat(p) {
  const base = (p.url || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const body = {
    systemInstruction: {parts: [{text: p.system}]},
    contents: [{role: 'user', parts: [{text: p.user}]}],
    generationConfig: {},
  };
  if (p.temperature !== undefined) body.generationConfig.temperature = p.temperature;
  if (p.effort) body.generationConfig.thinkingConfig = {thinkingLevel: p.effort};
  const data = await fetchJSON(`${base}/models/${encodeURIComponent(p.model)}:generateContent`, {
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': p.key},
    body,
    signal: p.signal,
  });
  if (data.promptFeedback?.blockReason) throw new RefusalError(`Gemini blocked the prompt (${data.promptFeedback.blockReason})`);
  const cand = data.candidates && data.candidates[0];
  if (!cand) throw new Error(`Unexpected response: ${JSON.stringify(data).slice(0, 200)}`);
  if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION'].includes(cand.finishReason)) {
    throw new RefusalError(`Gemini blocked the response (${cand.finishReason})`);
  }
  if (cand.finishReason === 'MAX_TOKENS') throw new TruncatedError();
  const text = (cand.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join('');
  if (!text.trim()) throw new Error('Empty response from Gemini');
  const u = data.usageMetadata || {};
  return {text, usage: {input: u.promptTokenCount || 0, output: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)}};
}

module.exports = {openai: openaiChat, anthropic: anthropicChat, gemini: geminiChat, chatUrl};
