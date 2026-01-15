# 📚 Usage Examples

Complete examples for common use cases with Claude SRT Subtitle Translator.

---

## 📖 Table of Contents

- [Basic Usage](#basic-usage)
- [Batch Processing](#batch-processing)
- [Programmatic Usage](#programmatic-usage)
- [Advanced Configurations](#advanced-configurations)
- [Real-World Scenarios](#real-world-scenarios)
- [Troubleshooting Examples](#troubleshooting-examples)

---

## 🎬 Basic Usage

### Example 1: Translate a Single Movie

```bash
# Setup
cd /path/to/your/movies
ls
# movie.srt

# Run translator
node translator.js

# Prompts
📂 Path to folder with SRT files:
Path: .                    # Press Enter for current directory

🎭 Content type:
Choice [1-6, default: 1]: 1  # Select "Movie"

# Output
# ✅ Translation complete!
# 💾 Saved to: movie.HEBREW.srt
```

**Result:**

```
Before: movie.srt (English)
After:  movie.HEBREW.srt (Hebrew)
```

---

### Example 2: Translate TV Series

```bash
# Folder structure
tv-show/
├── S01E01.srt
├── S01E02.srt
└── S01E03.srt

# Run
cd tv-show
node translator.js

# Select content type
🎭 Content type:
Choice [1-6, default: 1]: 2  # TV Series

# All 3 episodes translated automatically
# S01E01.HEBREW.srt
# S01E02.HEBREW.srt
# S01E03.HEBREW.srt
```

---

### Example 3: Documentary Translation

```bash
# Documentary requires formal, accurate translation
node translator.js

🎭 Content type:
Choice [1-6, default: 1]: 3  # Documentary

# Translation will use formal Hebrew style
```

---

## 📦 Batch Processing

### Example 4: Entire Movie Collection

```bash
# Folder structure
movies/
├── action-movie.srt
├── drama-movie.srt
├── comedy-movie.srt
└── thriller-movie.srt

cd movies
node translator.js

# All 4 movies translated
# Output:
# action-movie.HEBREW.srt
# drama-movie.HEBREW.srt
# comedy-movie.HEBREW.srt
# thriller-movie.HEBREW.srt
```

---

### Example 5: Mixed Content Processing

```javascript
// custom-translate.js
const {translateFile} = require('./translator.js');

async function translateMixedContent() {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  const files = [
    {path: 'movie.srt', type: 'movie'},
    {path: 'series-ep1.srt', type: 'series'},
    {path: 'documentary.srt', type: 'documentary'},
    {path: 'anime.srt', type: 'animation'},
  ];

  for (const file of files) {
    console.log(`\nTranslating ${file.path} as ${file.type}...`);
    await translateFile(apiKey, file.path, file.type);
  }

  console.log('\n✅ All files translated!');
}

translateMixedContent();
```

**Run:**

```bash
node custom-translate.js
```

---

## 💻 Programmatic Usage

### Example 6: Integration with Your App

```javascript
// my-app.js
const {translateFile, translateFolder} = require('./translator.js');

async function myTranslationWorkflow() {
  const apiKey = 'sk-ant-api03-...';

  // Translate single file
  const output1 = await translateFile(apiKey, './movie.srt', 'movie');
  console.log(`Saved to: ${output1}`);

  // Translate folder
  await translateFolder(apiKey, './my-series', 'series');

  console.log('Workflow complete!');
}

myTranslationWorkflow().catch(console.error);
```

---

### Example 7: Custom Translation Pipeline

```javascript
// pipeline.js
const fs = require('fs').promises;
const {translateFile} = require('./translator.js');

async function translationPipeline(inputFolder, outputFolder) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  // 1. Find all SRT files
  const files = await fs.readdir(inputFolder);
  const srtFiles = files.filter(f => f.endsWith('.srt'));

  console.log(`Found ${srtFiles.length} files to translate\n`);

  // 2. Translate each file
  for (const file of srtFiles) {
    const inputPath = `${inputFolder}/${file}`;

    try {
      console.log(`Processing: ${file}`);
      await translateFile(apiKey, inputPath, 'movie');

      // 3. Move translated file to output folder
      const outputFile = file.replace('.srt', '.HEBREW.srt');
      await fs.rename(
        `${inputFolder}/${outputFile}`,
        `${outputFolder}/${outputFile}`,
      );

      console.log(`✅ Moved to: ${outputFolder}/${outputFile}\n`);
    } catch (err) {
      console.error(`❌ Failed: ${file} - ${err.message}\n`);
    }
  }

  console.log('Pipeline complete!');
}

// Usage
translationPipeline('./input', './output');
```

---

## ⚙️ Advanced Configurations

### Example 8: Multi-Language Translation

```javascript
// multi-language.js
const CONFIG = {
  translations: [
    {target: 'he', name: 'Hebrew'},
    {target: 'es', name: 'Spanish'},
    {target: 'fr', name: 'French'},
  ],
};

async function translateToMultipleLanguages(inputFile) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  for (const lang of CONFIG.translations) {
    console.log(`\nTranslating to ${lang.name}...`);

    // Temporarily change target language
    const originalLang = CONFIG.targetLanguage;
    const originalName = CONFIG.targetLanguageName;

    CONFIG.targetLanguage = lang.target;
    CONFIG.targetLanguageName = lang.name;

    await translateFile(apiKey, inputFile, 'movie');

    // Restore original settings
    CONFIG.targetLanguage = originalLang;
    CONFIG.targetLanguageName = originalName;
  }
}

translateToMultipleLanguages('./movie.srt');
```

---

### Example 9: Quality Control Workflow

```javascript
// quality-control.js
const {translateFile} = require('./translator.js');
const fs = require('fs').promises;

async function translateWithQualityCheck(inputFile) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  // First pass: translate
  console.log('First pass: translating...');
  const outputPath = await translateFile(apiKey, inputFile, 'movie');

  // Quality check: count subtitles
  const original = await fs.readFile(inputFile, 'utf8');
  const translated = await fs.readFile(outputPath, 'utf8');

  const originalCount = (original.match(/\n\n/g) || []).length;
  const translatedCount = (translated.match(/\n\n/g) || []).length;

  console.log(`\n📊 Quality Check:`);
  console.log(`   Original subtitles: ${originalCount}`);
  console.log(`   Translated subtitles: ${translatedCount}`);

  if (Math.abs(originalCount - translatedCount) > 5) {
    console.log('⚠️  Warning: Subtitle count mismatch!');
    console.log('   Consider retranslating with smaller batch size');
  } else {
    console.log('✅ Quality check passed!');
  }
}

translateWithQualityCheck('./movie.srt');
```

---

## 🌍 Real-World Scenarios

### Example 10: Content Creator Workflow

```javascript
// content-creator.js
const {translateFile} = require('./translator.js');
const path = require('path');

async function contentCreatorWorkflow() {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  const projects = [
    {
      name: 'YouTube Video 1',
      file: 'yt-video-1.srt',
      type: 'series', // YouTube = series-like
    },
    {
      name: 'Documentary Project',
      file: 'documentary.srt',
      type: 'documentary',
    },
    {
      name: 'Short Film',
      file: 'short-film.srt',
      type: 'movie',
    },
  ];

  console.log('🎬 Content Creator Translation Workflow\n');

  for (let i = 0; i < projects.length; i++) {
    const project = projects[i];

    console.log(`\n[${i + 1}/${projects.length}] ${project.name}`);
    console.log('─'.repeat(50));

    try {
      await translateFile(apiKey, project.file, project.type);
      console.log(`✅ ${project.name} translated successfully!`);
    } catch (err) {
      console.error(`❌ Failed: ${err.message}`);
    }
  }

  console.log('\n\n🎉 All projects translated!');
}

contentCreatorWorkflow();
```

---

### Example 11: Movie Studio Batch Processing

```javascript
// studio-batch.js
const {translateFolder} = require('./translator.js');
const fs = require('fs').promises;

async function studioBatchProcessing() {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  const folders = [
    {path: './action-movies', type: 'action'},
    {path: './dramas', type: 'movie'},
    {path: './comedies', type: 'comedy'},
    {path: './documentaries', type: 'documentary'},
  ];

  console.log('🎬 Studio Batch Processing\n');

  for (const folder of folders) {
    console.log(`\n📁 Processing: ${folder.path}`);
    console.log('─'.repeat(50));

    try {
      await translateFolder(apiKey, folder.path, folder.type);
      console.log(`✅ Folder complete: ${folder.path}`);
    } catch (err) {
      console.error(`❌ Folder failed: ${err.message}`);
    }
  }

  console.log('\n\n🎉 All folders processed!');
}

studioBatchProcessing();
```

---

## 🔧 Troubleshooting Examples

### Example 12: Handling Large Files

```javascript
// large-file-handler.js
const {translateFile} = require('./translator.js');
const fs = require('fs').promises;

async function handleLargeFile(filePath) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  // Check file size first
  const stats = await fs.stat(filePath);
  const sizeMB = stats.size / (1024 * 1024);

  console.log(`File size: ${sizeMB.toFixed(2)} MB`);

  if (sizeMB > 5) {
    console.log('⚠️  Large file detected!');
    console.log('   Using smaller batch size for stability...');

    // Temporarily reduce batch size
    const originalBatchSize = CONFIG.batchSize;
    CONFIG.batchSize = 10;

    await translateFile(apiKey, filePath, 'movie');

    // Restore
    CONFIG.batchSize = originalBatchSize;
  } else {
    await translateFile(apiKey, filePath, 'movie');
  }
}

handleLargeFile('./huge-movie.srt');
```

---

### Example 13: Retry Failed Translations

```javascript
// retry-handler.js
const {translateFile} = require('./translator.js');

async function retryTranslation(filePath, maxAttempts = 3) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      console.log(`\nAttempt ${attempt}/${maxAttempts}...`);
      await translateFile(apiKey, filePath, 'movie');
      console.log('✅ Success!');
      return;
    } catch (err) {
      console.error(`❌ Attempt ${attempt} failed: ${err.message}`);

      if (attempt < maxAttempts) {
        const delay = attempt * 2000; // Exponential backoff
        console.log(`   Waiting ${delay / 1000}s before retry...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  console.error('\n💥 All retry attempts failed!');
}

retryTranslation('./problematic-file.srt');
```

---

## 🎓 Learning Examples

### Example 14: Understanding API Costs

```javascript
// cost-calculator.js
const fs = require('fs').promises;

async function estimateTranslationCost(filePath) {
  const content = await fs.readFile(filePath, 'utf8');
  const subtitles = content.split(/\n\n/).length;

  // Rough estimation
  const batchSize = 15;
  const batches = Math.ceil(subtitles / batchSize);

  const avgTokensPerBatch = 2000;
  const totalTokens = batches * avgTokensPerBatch;

  const inputCost = (totalTokens * 3) / 1000000; // $3 per 1M tokens
  const outputCost = (totalTokens * 15) / 1000000; // $15 per 1M tokens

  console.log(`\n💰 Cost Estimation for ${filePath}`);
  console.log('─'.repeat(50));
  console.log(`   Subtitles: ${subtitles}`);
  console.log(`   Batches: ${batches}`);
  console.log(`   Estimated tokens: ${totalTokens.toLocaleString()}`);
  console.log(`   Estimated cost: $${(inputCost + outputCost).toFixed(3)}`);
}

estimateTranslationCost('./movie.srt');
```

---

## 📝 Notes

- All examples assume you have `ANTHROPIC_API_KEY` set in your environment or `config.json`
- Examples are for educational purposes - adapt to your specific needs
- Always test with small files first before processing large batches
- Monitor API usage in [Anthropic Console](https://console.anthropic.com/)

---

**Need more examples?** Open an [issue](https://github.com/yourusername/claude-srt-translator/issues) with your use case!
