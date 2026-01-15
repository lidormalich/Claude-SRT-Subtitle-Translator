// UTILITIES

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

const LANGUAGE_NAMES = {
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  ru: 'Russian',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  ar: 'Arabic',
  tr: 'Turkish',
  nl: 'Dutch',
  pl: 'Polish',
  sv: 'Swedish',
  da: 'Danish',
  no: 'Norwegian',
  fi: 'Finnish',
  he: 'Hebrew',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logError(message) {
  console.error(`${colors.red}❌ ${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function detectLanguage(text) {
  if (!text || text.length < 20) {
    return {code: 'en', name: 'English', confidence: 0.5};
  }

  // Character-based detection
  const latin = (text.match(/[a-zA-Z]/g) || []).length;
  const cyrillic = (text.match(/[а-яА-Я]/g) || []).length;
  const arabic = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const cjk = (text.match(/[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) || [])
    .length;
  const hebrew = (text.match(/[\u0590-\u05FF]/g) || []).length;

  const totalChars = text.replace(/[\s\d\W]/g, '').length;

  if (totalChars === 0) {
    return {code: 'en', name: 'English', confidence: 0.3};
  }

  // Check ratios
  if (cyrillic / totalChars > 0.3)
    return {code: 'ru', name: 'Russian', confidence: 0.7};
  if (arabic / totalChars > 0.3)
    return {code: 'ar', name: 'Arabic', confidence: 0.7};
  if (cjk / totalChars > 0.3)
    return {code: 'ja', name: 'Japanese/Chinese/Korean', confidence: 0.7};
  if (hebrew / totalChars > 0.3)
    return {code: 'he', name: 'Hebrew', confidence: 0.7};

  // Latin script - identify specific language
  const lowerText = text.toLowerCase();
  if (/\b(the|and|is|are|was|were|have|has)\b/.test(lowerText)) {
    return {code: 'en', name: 'English', confidence: 0.8};
  }
  if (/\b(el|la|los|las|de|que|y|es)\b/.test(lowerText)) {
    return {code: 'es', name: 'Spanish', confidence: 0.8};
  }
  if (/\b(le|la|les|de|que|et|est)\b/.test(lowerText)) {
    return {code: 'fr', name: 'French', confidence: 0.8};
  }
  if (/\b(der|die|das|und|ist|sind)\b/.test(lowerText)) {
    return {code: 'de', name: 'German', confidence: 0.8};
  }
  if (/\b(og|er|en|det|som)\b/.test(lowerText)) {
    return {code: 'no', name: 'Norwegian', confidence: 0.8};
  }

  return {code: 'en', name: 'English', confidence: 0.6};
}

function analyzeComplexity(texts, autoMode) {
  const avgLength = texts.reduce((sum, t) => sum + t.length, 0) / texts.length;
  const allText = texts.join(' ').toLowerCase();
  const words = allText.split(/\s+/);
  const uniqueWords = new Set(words).size;
  const totalWords = words.length;
  const uniqueRatio = uniqueWords / totalWords;

  const hasLongSentences = avgLength > 50;
  const hasRichVocabulary = uniqueRatio > 0.4;
  const hasSpecialChars = /[!?…—"'«»]/.test(allText);
  const hasMultipleLines = texts.some(t => t.includes('\n'));

  let complexityScore = 0;
  if (hasLongSentences) complexityScore += 2;
  if (hasRichVocabulary) complexityScore += 2;
  if (hasSpecialChars) complexityScore += 1;
  if (hasMultipleLines) complexityScore += 1;
  if (avgLength > 70) complexityScore += 1;

  const isComplex = complexityScore >= 3;

  return {
    isComplex,
    model: isComplex ? autoMode.modelComplex : autoMode.modelSimple,
    batchSize: isComplex ? autoMode.batchSizeComplex : autoMode.batchSizeSimple,
    reasoning: isComplex
      ? `Complex content (score: ${complexityScore}/7) → Sonnet 4.5 for quality`
      : `Simple content (score: ${complexityScore}/7) → Haiku 4.5 for efficiency`,
    metrics: {
      avgLength: Math.round(avgLength),
      uniqueRatio: Math.round(uniqueRatio * 100),
      complexityScore,
    },
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
  colors,
  LANGUAGE_NAMES,
  log,
  logError,
  logSuccess,
  logInfo,
  logWarning,
  detectLanguage,
  analyzeComplexity,
  sleep,
};
