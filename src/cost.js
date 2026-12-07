'use strict';

// USD per million tokens [input, output]. Only prices we are sure of are listed. The public price list
// (src/models.js) wins over this table: it is for when that list cannot be read, and for library callers
// that pass no prices. Add your own under "pricing" in config.json: {"model-id": [input, output]}.
const PRICES = {
  'claude-fable-5-2': [8, 40],
  'claude-opus-5-5': [4, 20],
  'claude-opus-5': [5, 25],
  'claude-sonnet-5-5': [2, 10],
  'claude-sonnet-5': [2, 10],
  'claude-sonnet-4-6': [3, 15],
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-haiku-4-5': [1, 5],
};

function priceOf(model, custom) {
  if (!model) return null;
  const table = {...PRICES, ...(custom || {})};
  if (table[model]) return table[model];
  if (/[:-]free$/.test(model)) return [0, 0];
  return null;
}

/** @returns {number|null} USD, or null when the model's price is unknown. */
function costOf(usage, model, custom) {
  const p = priceOf(model, custom);
  if (!p) return null;
  return (usage.input * p[0] + usage.output * p[1]) / 1e6;
}

const formatUSD = v => (v === null ? 'unknown (no price on file for this model)' : v === 0 ? 'free' : v < 0.01 ? '<$0.01' : `$${v.toFixed(2)}`);

module.exports = {PRICES, priceOf, costOf, formatUSD};
