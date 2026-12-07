'use strict';

// Programmatic API.
const {translateContent, translateFile, collectInputs} = require('./translate');
const {translateTexts, analyze} = require('./pipeline');
const {createProvider, listProviders} = require('./providers');
const {loadConfig} = require('./config');
const formats = require('./formats');
const {decodeBuffer} = require('./encoding');
const {validateDocs} = require('./validate');

module.exports = {
  translateContent, translateFile, collectInputs, translateTexts, analyze,
  createProvider, listProviders, loadConfig, formats, decodeBuffer, validateDocs,
  listModels: require('./models').listModels, findPrice: require('./models').findPrice, series: require('./series'),
};
