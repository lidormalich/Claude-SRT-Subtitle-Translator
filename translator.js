/**
 * SRT Professional Translator - Node.js Edition
 * Automatic subtitle translation using Claude AI
 *
 * Features:
 * - Three translation modes: Standard, Optimized, and AUTO (intelligent)
 * - Automatic language detection
 * - Smart batch processing with complexity analysis
 * - Retry logic
 * - Progress tracking
 */

const fs = require('fs').promises;
const path = require('path');
const readline = require('readline');

const {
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
} = require('./utils');

// ============================================================================
// CONFIGURATION - Edit these values as needed
// ============================================================================

const CONFIG = {
  targetLanguage: 'he',
  targetLanguageName: 'Hebrew',

  mode: 'auto', // 'standard', 'optimized', or 'auto'

  modes: {
    standard: {
      modelName: 'claude-sonnet-4-20250514',
      batchSize: 15,
      maxRetries: 3,
      delayBetweenBatches: 500,
      description: 'Claude Sonnet 4.5 - Always best quality, higher cost',
    },
    optimized: {
      modelName: 'claude-haiku-4-5-20251001',
      batchSize: 50,
      maxRetries: 3,
      delayBetweenBatches: 300,
      description: 'Claude Haiku 4.5 - Always optimized, much lower cost',
    },
    auto: {
      modelSimple: 'claude-haiku-4-5-20251001',
      modelComplex: 'claude-sonnet-4-20250514',
      batchSizeSimple: 50,
      batchSizeComplex: 15,
      maxRetries: 3,
      delayBetweenBatches: 400,
      description: 'AUTO - Intelligent selection per batch (RECOMMENDED)',
    },
  },
  configFiles: ['config.json', 'translator_config.json', '.env'],
  encodings: ['utf8', 'latin1', 'ascii'],
};

async function loadApiKey() {
  if (process.env.ANTHROPIC_API_KEY) {
    logSuccess('API Key loaded from environment variable');
    return process.env.ANTHROPIC_API_KEY;
  }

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
    mode: 'auto', // 'standard', 'optimized', or 'auto'
  };

  try {
    await fs.writeFile(configPath, JSON.stringify(template, null, 2));
    logInfo(`Created config template: ${configPath}`);
    logInfo('Edit this file and add your API key');
  } catch (err) {
    logWarning(`Could not create config template: ${err.message}`);
  }
}

// SRT PARSING
function parseSRT(content) {
  const subtitles = [];
  const blocks = content.split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 3) continue;

    const number = lines[0].trim();
    const timing = lines[1].trim();
    const text = lines.slice(2).join('\n').trim();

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
// CLAUDE API
// ============================================================================

async function callClaudeAPI(apiKey, systemPrompt, userContent, modelName) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: modelName,
      max_tokens: 8000,
      system: systemPrompt,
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
) {
  // Determine model and settings based on mode
  let modelName, batchSize, maxRetries, analysis;

  if (CONFIG.mode === 'auto') {
    analysis = analyzeComplexity(texts, CONFIG.modes.auto);
    modelName = analysis.model;
    batchSize = analysis.batchSize;
    maxRetries = CONFIG.modes.auto.maxRetries;

    // Show analysis for AUTO mode
    log(`  🤖 AUTO: ${analysis.reasoning}`, 'cyan');
    log(
      `     Metrics: Avg length=${analysis.metrics.avgLength}, Vocabulary=${analysis.metrics.uniqueRatio}%, Score=${analysis.metrics.complexityScore}/7`,
      'cyan',
    );
  } else {
    const mode = CONFIG.modes[CONFIG.mode];
    modelName = mode.modelName;
    batchSize = mode.batchSize;
    maxRetries = mode.maxRetries;
  }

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
        `Translating batch ${batchNum} with ${
          modelName.includes('sonnet') ? 'Sonnet 4.5' : 'Haiku 4.5'
        } (attempt ${attempt}/${maxRetries})...`,
      );

      const response = await callClaudeAPI(
        apiKey,
        systemPrompt,
        userContent,
        modelName,
      );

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

  // Calculate initial batch size (will be dynamic in AUTO mode)
  const initialBatchSize =
    CONFIG.mode === 'auto'
      ? CONFIG.modes.auto.batchSizeSimple // Start with optimistic size
      : CONFIG.modes[CONFIG.mode].batchSize;

  const totalBatches = Math.ceil(subtitles.length / initialBatchSize);
  logInfo(
    `Estimated ~${totalBatches} batches (mode: ${CONFIG.mode.toUpperCase()})`,
  );

  // Translate batches
  const allTranslations = [];
  let successCount = 0;
  let failCount = 0;
  let currentBatchNum = 0;

  for (let i = 0; i < subtitles.length; ) {
    currentBatchNum++;

    // Determine batch size dynamically for AUTO mode
    let currentBatchSize = initialBatchSize;
    if (CONFIG.mode === 'auto') {
      // Peek ahead to analyze this batch
      const peekBatch = subtitles
        .slice(i, i + initialBatchSize)
        .map(s => s.text);
      const analysis = analyzeComplexity(peekBatch, CONFIG.modes.auto);
      currentBatchSize = analysis.batchSize;
    }

    const batch = subtitles.slice(i, i + currentBatchSize);
    const texts = batch.map(s => s.text);

    const progress = `[${currentBatchNum}/${totalBatches}]`;
    log(
      `\n${progress} Batch ${currentBatchNum}: subtitles ${i + 1}-${Math.min(
        i + currentBatchSize,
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
        currentBatchNum,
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
      const delay =
        CONFIG.mode === 'auto'
          ? CONFIG.modes.auto.delayBetweenBatches
          : CONFIG.modes[CONFIG.mode].delayBetweenBatches;

      if (i + currentBatchSize < subtitles.length) {
        await sleep(delay);
      }

      i += currentBatchSize;
    } catch (err) {
      logError(`Failed to translate batch ${currentBatchNum}: ${err.message}`);
      allTranslations.push(...texts);
      failCount++;
      i += currentBatchSize;
    }
  }

  // Save translated file
  const outputPath = getOutputPath(filePath);
  await writeSRTFile(outputPath, subtitles, allTranslations);

  log('\n' + '='.repeat(60), 'cyan');
  logSuccess('Translation complete!');
  logInfo(`Saved to: ${outputPath}`);
  logInfo(
    `Success rate: ${successCount}/${currentBatchNum} batches (${Math.round(
      (successCount / currentBatchNum) * 100,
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

  // Select translation mode
  log('\n⚙️  Translation Mode:', 'blue');
  log('  1. Claude Sonnet 4.5', 'yellow');
  log('     • Always uses best quality model');
  log('     • Higher cost per subtitle');
  log('     • Batch size: 15 subtitles');
  log('');
  log('  2. Claude Haiku 4.5', 'yellow');
  log('     • Always uses optimized model');
  log('     • Much lower cost');
  log('     • Batch size: 50 subtitles');
  log('');
  log('  3. ✅ AUTO - Intelligent Selection (RECOMMENDED - Default)', 'yellow');
  log('     • Analyzes each batch complexity');
  log('     • Simple content → Haiku (80% cheaper)');
  log('     • Complex content → Sonnet (best quality)');
  log('     • Optimal balance of cost and quality');

  const modeChoice =
    (await question(rl, '\nChoice [1-3, default: 3]: ')) || '3';
  const modeMap = {
    1: 'standard',
    2: 'optimized',
    3: 'auto',
  };
  CONFIG.mode = modeMap[modeChoice] || 'auto';

  const currentMode = CONFIG.modes[CONFIG.mode];

  log('\n' + '='.repeat(60), 'green');
  logSuccess(`Selected: ${currentMode.description}`);
  if (CONFIG.mode === 'auto') {
    logInfo('Will analyze each batch and choose optimal model');
  } else {
    logInfo(`Model: ${currentMode.modelName}`);
    logInfo(`Batch size: ${currentMode.batchSize}`);
  }
  logInfo(`Target language: ${CONFIG.targetLanguageName}`);
  log('='.repeat(60), 'green');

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
  log('  1. Movie (default)', 'yellow');
  log('     • Cinematic, dramatic translation style');
  log('');
  log('  2. TV Series', 'yellow');
  log('     • Natural dialogue flow');
  log('');
  log('  3. Documentary', 'yellow');
  log('     • Formal and accurate style');
  log('');
  log('  4. Animation', 'yellow');
  log('     • Appropriate for children/teens');
  log('');
  log('  5. Comedy', 'yellow');
  log('     • Preserves humor and wordplay');
  log('');
  log('  6. Action', 'yellow');
  log('     • Dynamic and energetic style');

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
