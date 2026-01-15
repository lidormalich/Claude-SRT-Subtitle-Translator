#!/usr/bin/env node
/**
 * SRT Professional Translator - Node.js Edition
 * Automatic subtitle translation using Claude Sonnet 4.5
 *
 * Features:
 * - Automatic language detection
 * - Smart batch processing
 * - Retry logic
 * - Progress tracking
 */

const fs = require('fs').promises;
const path = require('path');
const readline = require('readline');

// ============================================================================
// CONFIGURATION - Edit these values as needed
// ============================================================================

const CONFIG = {
  // Target language
  targetLanguage: 'he', // Hebrew (ISO 639-1 code)
  targetLanguageName: 'Hebrew', // Full name for display

  // Claude model
  modelName: 'claude-sonnet-4-20250514', // Claude Sonnet 4.5

  // Translation settings
  batchSize: 15, // SMALL batch size (best quality)
  maxRetries: 3, // Retry attempts for failed translations
  delayBetweenBatches: 500, // Milliseconds between batches

  // API configuration files (tried in order)
  configFiles: ['config.json', 'translator_config.json', '.env'],

  // File encoding to try
  encodings: ['utf8', 'latin1', 'ascii'],
};

// ============================================================================
// UTILITIES
// ============================================================================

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

// ============================================================================
// API KEY MANAGEMENT
// ============================================================================

async function loadApiKey() {
  // Try environment variable first
  if (process.env.ANTHROPIC_API_KEY) {
    logSuccess('API Key loaded from environment variable');
    return process.env.ANTHROPIC_API_KEY;
  }

  // Try config files
  for (const configFile of CONFIG.configFiles) {
    try {
      const configPath = path.join(process.cwd(), configFile);
      const exists = await fs
        .access(configPath)
        .then(() => true)
        .catch(() => false);

      if (!exists) continue;

      const content = await fs.readFile(configPath, 'utf8');

      if (configFile.endsWith('.json')) {
        const config = JSON.parse(content);
        const apiKey = config.ANTHROPIC_API_KEY || config.api_key;
        if (apiKey) {
          logSuccess(`API Key loaded from ${configFile}`);
          return apiKey;
        }
      } else if (configFile.endsWith('.env')) {
        const match = content.match(
          /ANTHROPIC_API_KEY\s*=\s*["']?([^"'\n]+)["']?/,
        );
        if (match && match[1]) {
          logSuccess(`API Key loaded from ${configFile}`);
          return match[1].trim();
        }
      }
    } catch (err) {
      logWarning(`Error reading ${configFile}: ${err.message}`);
    }
  }

  return null;
}

async function createConfigTemplate() {
  const configPath = path.join(process.cwd(), 'config.json');
  const exists = await fs
    .access(configPath)
    .then(() => true)
    .catch(() => false);

  if (exists) return;

  const template = {
    ANTHROPIC_API_KEY: 'sk-ant-api03-YOUR-API-KEY-HERE',
    target_language: CONFIG.targetLanguage,
    model_name: CONFIG.modelName,
    batch_size: CONFIG.batchSize,
  };

  try {
    await fs.writeFile(configPath, JSON.stringify(template, null, 2));
    logInfo(`Created config template: ${configPath}`);
    logInfo('Edit this file and add your API key');
  } catch (err) {
    logWarning(`Could not create config template: ${err.message}`);
  }
}

// ============================================================================
// SRT PARSING
// ============================================================================

function parseSRT(content) {
  const subtitles = [];

  // More robust regex pattern - FIXED VERSION
  // Split by double newlines first, then parse each block
  const blocks = content.split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 3) continue;

    const number = lines[0].trim();
    const timing = lines[1].trim();
    const text = lines.slice(2).join('\n').trim();

    // Validate timing format
    if (timing.includes('-->') && text) {
      subtitles.push({
        number,
        timing,
        text,
        translated: '',
      });
    }
  }

  return subtitles;
}

async function readSRTFile(filePath) {
  // Try multiple encodings
  for (const encoding of CONFIG.encodings) {
    try {
      const content = await fs.readFile(filePath, encoding);
      const subtitles = parseSRT(content);

      if (subtitles.length > 0) {
        logSuccess(`File read successfully with encoding: ${encoding}`);
        return subtitles;
      }
    } catch (err) {
      continue;
    }
  }

  throw new Error(
    `Could not read file with any supported encoding: ${filePath}`,
  );
}

// ============================================================================
// LANGUAGE DETECTION
// ============================================================================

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

// ============================================================================
// CLAUDE API
// ============================================================================

async function callClaudeAPI(apiKey, systemPrompt, userContent) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: CONFIG.modelName,
      max_tokens: 8000,
      system: systemPrompt, // System message - like ChatGPT
      messages: [
        {
          role: 'user',
          content: userContent,
        },
      ],
      temperature: 0, // Deterministic translations
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API Error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  return data.content[0].text;
}

function createSystemPrompt(
  sourceLanguage,
  targetLanguage,
  targetLanguageName,
  context,
) {
  const sourceLangName = LANGUAGE_NAMES[sourceLanguage] || sourceLanguage;

  const contextInstructions = {
    movie: 'This is a cinematic film - translate dramatically and smoothly',
    series: 'This is a TV series - translate naturally with dialogue flow',
    documentary: 'This is a documentary - translate formally and accurately',
    animation:
      'This is an animation - translate appropriately for children/teens',
    comedy: 'This is a comedy - preserve humor and wordplay',
    action: 'This is an action film - translate dynamically and energetically',
  };

  const styleGuide = contextInstructions[context] || 'Translate professionally';

  return `You are a professional subtitle translator specializing in ${sourceLangName} to ${targetLanguageName} translation.

**Your Role:**
${styleGuide}

**Critical Translation Rules:**
1. ✅ Natural, flowing translation - NEVER word-for-word translation
2. ✅ Maintain context and narrative flow between ALL subtitles
3. ✅ Adapt slang, idioms, and cultural references to modern ${targetLanguageName}
4. ✅ Keep proper nouns and character names in original language unless well-known equivalent exists in ${targetLanguageName}
5. ✅ Match subtitle length to original (maximum 2 lines, approximately 40 characters per line)
6. ✅ Preserve emotional tone, intent, and character voice
7. ✅ Each translation must be separated by "---SUBTITLE---"
8. ❌ NEVER add numbering, timestamps, tags, explanations, or commentary
9. ❌ NEVER translate the separator "---SUBTITLE---" itself

**Quality Standards:**
- Professional cinematic quality
- Culturally appropriate for ${targetLanguageName} audience
- Timing-compatible with original video
- Consistent terminology throughout

**Output Format:**
Return ONLY the translated subtitles, each separated by "---SUBTITLE---", nothing else.`;
}

function createUserContent(texts) {
  // Simple, clean format - just the subtitles to translate
  return texts.join('\n---SUBTITLE---\n');
}

async function translateBatch(
  apiKey,
  texts,
  sourceLanguage,
  context,
  batchNum,
  maxRetries = CONFIG.maxRetries,
) {
  const systemPrompt = createSystemPrompt(
    sourceLanguage,
    CONFIG.targetLanguage,
    CONFIG.targetLanguageName,
    context,
  );

  const userContent = createUserContent(texts);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      logInfo(
        `Translating batch ${batchNum} (attempt ${attempt}/${maxRetries})...`,
      );

      const response = await callClaudeAPI(apiKey, systemPrompt, userContent);

      const translations = response
        .split('---SUBTITLE---')
        .map(t => t.trim())
        .filter(t => t.length > 0);

      // Validation - need at least 80% success
      if (translations.length >= texts.length * 0.8) {
        logSuccess(
          `Batch ${batchNum} completed: ${translations.length}/${texts.length} translations`,
        );

        // Fill missing translations with original text
        while (translations.length < texts.length) {
          translations.push(texts[translations.length]);
        }

        return translations.slice(0, texts.length);
      } else {
        logWarning(
          `Batch ${batchNum}: Only ${translations.length}/${texts.length} translations received`,
        );

        if (attempt < maxRetries) {
          logInfo(`Retrying batch ${batchNum}...`);
          await sleep(2000);
          continue;
        }
      }
    } catch (err) {
      logError(
        `Error in batch ${batchNum} (attempt ${attempt}): ${err.message}`,
      );

      if (attempt < maxRetries) {
        logInfo(`Retrying batch ${batchNum}...`);
        await sleep(3000);
        continue;
      }
    }
  }

  // If all retries failed, return original text
  logWarning(
    `Batch ${batchNum} failed after ${maxRetries} attempts - using original text`,
  );
  return texts;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================================================
// TRANSLATION ORCHESTRATION
// ============================================================================

async function translateFile(apiKey, filePath, context = 'movie') {
  log('\n' + '='.repeat(60), 'cyan');
  logInfo(`Processing file: ${path.basename(filePath)}`);
  log('='.repeat(60), 'cyan');

  // Read and parse
  const subtitles = await readSRTFile(filePath);
  logSuccess(`Found ${subtitles.length} subtitles`);

  // Detect language
  const sampleText = subtitles
    .slice(0, 50)
    .map(s => s.text)
    .join(' ');
  const sourceLang = detectLanguage(sampleText);
  logInfo(
    `Source language: ${sourceLang.name} (confidence: ${Math.round(
      sourceLang.confidence * 100,
    )}%)`,
  );
  logInfo(`Target language: ${CONFIG.targetLanguageName}`);

  // Calculate batches
  const totalBatches = Math.ceil(subtitles.length / CONFIG.batchSize);
  logInfo(`Processing ${totalBatches} batches (size: ${CONFIG.batchSize})`);

  // Translate batches
  const allTranslations = [];
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < subtitles.length; i += CONFIG.batchSize) {
    const batchNum = Math.floor(i / CONFIG.batchSize) + 1;
    const batch = subtitles.slice(i, i + CONFIG.batchSize);
    const texts = batch.map(s => s.text);

    const progress = `[${batchNum}/${totalBatches}]`;
    log(
      `\n${progress} Batch ${batchNum}: subtitles ${i + 1}-${Math.min(
        i + CONFIG.batchSize,
        subtitles.length,
      )}`,
      'bright',
    );

    try {
      const translations = await translateBatch(
        apiKey,
        texts,
        sourceLang.code,
        context,
        batchNum,
      );

      allTranslations.push(...translations);
      successCount++;

      // Progress indicator
      const percent = Math.round(((i + batch.length) / subtitles.length) * 100);
      log(
        `Progress: ${percent}% [${'█'.repeat(
          Math.floor(percent / 5),
        )}${' '.repeat(20 - Math.floor(percent / 5))}]`,
        'green',
      );

      // Delay between batches
      if (i + CONFIG.batchSize < subtitles.length) {
        await sleep(CONFIG.delayBetweenBatches);
      }
    } catch (err) {
      logError(`Failed to translate batch ${batchNum}: ${err.message}`);
      allTranslations.push(...texts);
      failCount++;
    }
  }

  // Save translated file
  const outputPath = getOutputPath(filePath);
  await writeSRTFile(outputPath, subtitles, allTranslations);

  log('\n' + '='.repeat(60), 'cyan');
  logSuccess('Translation complete!');
  logInfo(`Saved to: ${outputPath}`);
  logInfo(
    `Success rate: ${successCount}/${totalBatches} batches (${Math.round(
      (successCount / totalBatches) * 100,
    )}%)`,
  );
  log('='.repeat(60), 'cyan');

  return outputPath;
}

function getOutputPath(inputPath) {
  const parsedPath = path.parse(inputPath);
  const suffix = CONFIG.targetLanguageName.toUpperCase();
  return path.join(parsedPath.dir, `${parsedPath.name}.${suffix}.srt`);
}

async function writeSRTFile(filePath, subtitles, translations) {
  const lines = [];

  for (let i = 0; i < subtitles.length; i++) {
    const sub = subtitles[i];
    const translated = translations[i] || sub.text;

    lines.push(sub.number);
    lines.push(sub.timing);
    lines.push(translated);
    lines.push('');
  }

  await fs.writeFile(filePath, lines.join('\n'), 'utf8');
}

// ============================================================================
// FOLDER PROCESSING
// ============================================================================

async function translateFolder(apiKey, folderPath, context = 'movie') {
  const files = await fs.readdir(folderPath);
  const suffix = CONFIG.targetLanguageName.toUpperCase();

  const srtFiles = files.filter(
    f => f.endsWith('.srt') && !f.includes(`.${suffix}.`),
  );

  if (srtFiles.length === 0) {
    logError('No SRT files found to translate');
    return;
  }

  logInfo(`Found ${srtFiles.length} SRT file(s) to translate\n`);

  const stats = {
    total: srtFiles.length,
    success: 0,
    failed: 0,
  };

  for (let i = 0; i < srtFiles.length; i++) {
    const file = srtFiles[i];
    const filePath = path.join(folderPath, file);

    log(`\n${'='.repeat(60)}`, 'bright');
    log(`File ${i + 1}/${srtFiles.length}: ${file}`, 'bright');
    log('='.repeat(60), 'bright');

    try {
      await translateFile(apiKey, filePath, context);
      stats.success++;
    } catch (err) {
      logError(`Critical error in ${file}: ${err.message}`);
      stats.failed++;
    }
  }

  // Final summary
  log('\n' + '='.repeat(60), 'magenta');
  log('🎉 FINAL SUMMARY', 'magenta');
  log('='.repeat(60), 'magenta');
  logInfo(`Total files: ${stats.total}`);
  logSuccess(`Successful: ${stats.success}`);
  if (stats.failed > 0) {
    logError(`Failed: ${stats.failed}`);
  }
  log('='.repeat(60), 'magenta');
}

// ============================================================================
// USER INPUT
// ============================================================================

function createInterface() {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
}

function question(rl, prompt) {
  return new Promise(resolve => {
    rl.question(prompt, answer => {
      resolve(answer.trim());
    });
  });
}

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  console.clear();

  log('╔══════════════════════════════════════════════════════════╗', 'cyan');
  log('║   🎬 SRT Professional Translator - Node.js Edition   ║', 'cyan');
  log(`║   Model: ${CONFIG.modelName.padEnd(45)} ║`, 'cyan');
  log(`║   Target: ${CONFIG.targetLanguageName.padEnd(43)} ║`, 'cyan');
  log('║   ✨ Auto Detection | Smart Batching | Quality Focus ║', 'cyan');
  log('╚══════════════════════════════════════════════════════════╝', 'cyan');

  // Load API key
  let apiKey = await loadApiKey();

  if (!apiKey) {
    log('\n⚠️  API Key not found!\n', 'yellow');
    logInfo('Options:');
    logInfo('  1. Set environment variable: ANTHROPIC_API_KEY');
    logInfo('  2. Create config.json file');
    logInfo('  3. Create .env file');
    logInfo('  4. Enter manually below\n');

    await createConfigTemplate();

    const rl = createInterface();
    apiKey = await question(rl, '\nEnter API Key (or press Enter to exit): ');
    rl.close();

    if (!apiKey) {
      logError('API Key required to continue');
      process.exit(1);
    }
  }

  const rl = createInterface();

  // Select folder
  log('\n📂 Path to folder with SRT files:', 'blue');
  logInfo('  (Press Enter for current directory)');
  const folder = (await question(rl, 'Path: ')) || '.';

  try {
    await fs.access(folder);
  } catch {
    logError(`Folder not found: ${folder}`);
    rl.close();
    process.exit(1);
  }

  // Content type
  log('\n🎭 Content type:', 'blue');
  log('  1. Movie (default)');
  log('  2. TV Series');
  log('  3. Documentary');
  log('  4. Animation');
  log('  5. Comedy');
  log('  6. Action');

  const choice = (await question(rl, '\nChoice [1-6, default: 1]: ')) || '1';
  const contextMap = {
    1: 'movie',
    2: 'series',
    3: 'documentary',
    4: 'animation',
    5: 'comedy',
    6: 'action',
  };
  const context = contextMap[choice] || 'movie';

  rl.close();

  // Start translation
  log('\n' + '='.repeat(60), 'green');
  log('🚀 Starting translation...', 'green');
  logInfo(`Batch size: ${CONFIG.batchSize} (optimized for quality)`);
  log('='.repeat(60), 'green');

  const startTime = Date.now();

  try {
    await translateFolder(apiKey, folder, context);
  } catch (err) {
    logError(`Critical error: ${err.message}`);
    console.error(err);
    process.exit(1);
  }

  const elapsed = (Date.now() - startTime) / 1000;
  log(`\n⏱️  Total runtime: ${elapsed.toFixed(1)} seconds`, 'cyan');
  logSuccess('Done! Enjoy watching! 🍿\n');
}

// Run
if (require.main === module) {
  main().catch(err => {
    logError(`Fatal error: ${err.message}`);
    console.error(err);
    process.exit(1);
  });
}

module.exports = {translateFile, translateFolder};
