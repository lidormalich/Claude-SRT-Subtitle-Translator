#!/usr/bin/env node
'use strict';

/**
 * Entry point kept for v2/v3 users: `node translator.js` still opens the menu,
 * and translateFile / translateFolder keep their old signatures (Claude only).
 * New code should use `srt-translate` (bin/) or require('./src').
 */

const path = require('path');
const api = require('./src');

function claudeJob(apiKey, context) {
  const {env} = api.loadConfig();
  const chain = [api.createProvider('anthropic', {env, apiKey})];
  return {to: ['he'], chain, genre: context || 'movie', glossary: {he: null}};
}

async function translateFile(apiKey, filePath, context = 'movie') {
  const res = await api.translateFile(filePath, claudeJob(apiKey, context));
  return res.written[0] || null;
}

async function translateFolder(apiKey, folderPath, context = 'movie') {
  const job = claudeJob(apiKey, context);
  const out = [];
  for (const file of api.collectInputs([folderPath], job.to)) {
    const res = await api.translateFile(file, job);
    out.push(...res.written.map(w => path.resolve(w)));
  }
  return out;
}

if (require.main === module) require('./src/cli').run();

module.exports = {translateFile, translateFolder, ...api};
