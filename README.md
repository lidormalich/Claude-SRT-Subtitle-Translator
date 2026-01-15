# 🎬 Claude SRT Subtitle Translator

<div align="center">

![Version](https://img.shields.io/badge/version-2.0.0-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![Claude](https://img.shields.io/badge/Claude-Sonnet%204.5-purple.svg)

**Professional subtitle translation powered by Claude AI**

Automatically translate SRT subtitle files from any language to Hebrew (or any target language) with context-aware, cinematic quality using Claude Sonnet 4.5.

[Features](#-features) • [Installation](#-installation) • [Usage](#-usage) • [Configuration](#-configuration) • [Examples](#-examples) • [Contributing](#-contributing)

</div>

---

## 📋 Table of Contents

- [Features](#-features)
- [Demo](#-demo)
- [Installation](#-installation)
- [Quick Start](#-quick-start)
- [Usage](#-usage)
- [Configuration](#-configuration)
- [API Reference](#-api-reference)
- [Examples](#-examples)
- [Troubleshooting](#-troubleshooting)
- [Cost Estimation](#-cost-estimation)
- [Contributing](#-contributing)
- [License](#-license)
- [Acknowledgments](#-acknowledgments)

---

## ✨ Features

### 🌍 **Automatic Language Detection**

- Detects source language automatically from subtitle content
- Supports 20+ languages including English, Spanish, French, German, Russian, Japanese, Korean, Arabic, Hebrew, Norwegian, and more
- Character-based detection with confidence scoring

### 🎯 **Professional Translation Quality**

- Uses Claude Sonnet 4.5 for industry-leading translation quality
- Context-aware translation that maintains narrative flow
- Preserves emotional tone, intent, and character voices
- Adapts cultural references and idioms to target language

### 🎭 **Content-Specific Optimization**

- **Movie**: Dramatic, cinematic translations
- **TV Series**: Natural dialogue flow
- **Documentary**: Formal, accurate translations
- **Animation**: Age-appropriate language for children/teens
- **Comedy**: Preserves humor and wordplay
- **Action**: Dynamic, energetic translations

### 🚀 **Advanced Features**

- **Smart Batching**: Optimized 15-subtitle batches for best quality
- **Automatic Retry Logic**: Handles API failures gracefully (3 retries)
- **System Prompt Caching**: Reduces cost by ~40% using Claude's caching
- **Multi-Encoding Support**: Reads UTF-8, Latin1, ASCII automatically
- **Progress Tracking**: Beautiful color-coded terminal output
- **Batch Processing**: Translate entire folders with one command

### 🛡️ **Robust & Reliable**

- Zero external dependencies (only Node.js built-in modules)
- Fixed regex parsing (unlike Python version)
- Deterministic output (temperature = 0)
- Comprehensive error handling
- Validation of translation completeness

---

## 🎥 Demo

### Input (Norwegian)

```
1
00:00:01,000 --> 00:00:03,500
Hei, hvordan har du det?

2
00:00:03,600 --> 00:00:05,800
Jeg har det bra, takk!
```

### Output (Hebrew)

```
1
00:00:01,000 --> 00:00:03,500
היי, מה שלומך?

2
00:00:03,600 --> 00:00:05,800
אני בסדר, תודה!
```

### Terminal Output

```
╔══════════════════════════════════════════════════════════╗
║   🎬 SRT Professional Translator - Node.js Edition   ║
║   Model: claude-sonnet-4-20250514                     ║
║   Target: Hebrew                                      ║
║   ✨ Auto Detection | Smart Batching | Quality Focus ║
╚══════════════════════════════════════════════════════════╝

✅ API Key loaded from config.json
✅ Found 1 SRT file(s) to translate

============================================================
File 1/1: movie.srt
============================================================

✅ File read successfully with encoding: utf8
✅ Found 1342 subtitles
ℹ️  Source language: Norwegian (confidence: 85%)
ℹ️  Target language: Hebrew
ℹ️  Processing 90 batches (size: 15)

[1/90] Batch 1: subtitles 1-15
ℹ️  Translating batch 1 (attempt 1/3)...
✅ Batch 1 completed: 15/15 translations
Progress: 1% [█                   ]

...

✅ Translation complete!
ℹ️  Saved to: movie.HEBREW.srt
ℹ️  Success rate: 90/90 batches (100%)

⏱️  Total runtime: 342.5 seconds
✅ Done! Enjoy watching! 🍿
```

---

## 📦 Installation

### Prerequisites

- **Node.js** 18.0.0 or higher ([Download](https://nodejs.org/))
- **Anthropic API Key** ([Get one here](https://console.anthropic.com/))

### Step 1: Clone the Repository

```bash
git clone https://github.com/yourusername/claude-srt-translator.git
cd claude-srt-translator
```

### Step 2: Create Configuration File

Create a `config.json` file in the project root:

```json
{
  "ANTHROPIC_API_KEY": "sk-ant-api03-YOUR-API-KEY-HERE"
}
```

**Alternative**: Set environment variable

```bash
# Windows
set ANTHROPIC_API_KEY=sk-ant-api03-YOUR-KEY-HERE

# Linux/Mac
export ANTHROPIC_API_KEY=sk-ant-api03-YOUR-KEY-HERE
```

### Step 3: Verify Installation

```bash
node --version
# Should output: v18.x.x or higher

node translator.js --help
# Should display usage information
```

---

## 🚀 Quick Start

### Basic Usage

1. Place your `.srt` files in a folder
2. Run the translator:

```bash
node translator.js
```

3. Follow the prompts:
   - Enter folder path (or press Enter for current directory)
   - Select content type (1-6)
   - Wait for translation to complete

### Example

```bash
# Navigate to your subtitles folder
cd /path/to/your/movies

# Run translator
node translator.js

# Follow prompts
📂 Path to folder with SRT files:
Path: .

🎭 Content type:
Choice [1-6, default: 1]: 1

# Wait for magic ✨
```

---

## 📖 Usage

### Command Line Interface

```bash
node translator.js
```

### Programmatic Usage

```javascript
const {translateFile, translateFolder} = require('./translator.js');

// Translate a single file
await translateFile(
  'your-api-key',
  '/path/to/movie.srt',
  'movie', // content type
);

// Translate entire folder
await translateFolder(
  'your-api-key',
  '/path/to/subtitles',
  'series', // content type
);
```

### Content Types

| Type            | Number | Description           | Use Case                |
| --------------- | ------ | --------------------- | ----------------------- |
| **Movie**       | 1      | Dramatic, cinematic   | Feature films, dramas   |
| **Series**      | 2      | Natural dialogue flow | TV shows, web series    |
| **Documentary** | 3      | Formal, accurate      | Educational content     |
| **Animation**   | 4      | Kid-friendly          | Cartoons, anime         |
| **Comedy**      | 5      | Preserves humor       | Stand-up, sitcoms       |
| **Action**      | 6      | Dynamic, energetic    | Action films, thrillers |

---

## ⚙️ Configuration

### Global Settings

Edit the `CONFIG` object at the top of `translator.js`:

```javascript
const CONFIG = {
  // Target language (ISO 639-1 code)
  targetLanguage: 'he', // Hebrew
  targetLanguageName: 'Hebrew',

  // Claude model
  modelName: 'claude-sonnet-4-20250514', // Sonnet 4.5

  // Translation settings
  batchSize: 15, // Subtitles per batch
  maxRetries: 3, // Retry attempts
  delayBetweenBatches: 500, // Milliseconds

  // Config file locations
  configFiles: ['config.json', 'translator_config.json', '.env'],
};
```

### Changing Target Language

```javascript
// For Spanish
targetLanguage: 'es',
targetLanguageName: 'Spanish',

// For French
targetLanguage: 'fr',
targetLanguageName: 'French',

// For Arabic
targetLanguage: 'ar',
targetLanguageName: 'Arabic',
```

### Changing Claude Model

```javascript
// Claude Opus 4 (most powerful, expensive)
modelName: 'claude-opus-4-20250514',

// Claude Haiku 4 (fastest, cheapest)
modelName: 'claude-haiku-4-20250514',

// Claude Sonnet 4.5 (recommended - best balance)
modelName: 'claude-sonnet-4-20250514',
```

### Batch Size Tuning

```javascript
// Smaller batches = better quality, slower, more expensive
batchSize: 10,   // High quality

// Medium batches = balanced (recommended)
batchSize: 15,   // Default

// Larger batches = faster, cheaper, may lose context
batchSize: 25,   // Fast processing
```

---

## 🔌 API Reference

### Core Functions

#### `translateFile(apiKey, filePath, context)`

Translates a single SRT file.

**Parameters:**

- `apiKey` (string): Anthropic API key
- `filePath` (string): Path to SRT file
- `context` (string): Content type ('movie', 'series', etc.)

**Returns:** Promise<string> - Path to translated file

**Example:**

```javascript
const outputPath = await translateFile(
  'sk-ant-api03-...',
  './movie.srt',
  'movie',
);
console.log(`Saved to: ${outputPath}`);
```

#### `translateFolder(apiKey, folderPath, context)`

Translates all SRT files in a folder.

**Parameters:**

- `apiKey` (string): Anthropic API key
- `folderPath` (string): Path to folder containing SRT files
- `context` (string): Content type

**Returns:** Promise<void>

**Example:**

```javascript
await translateFolder('sk-ant-api03-...', './subtitles', 'series');
```

### Helper Functions

#### `detectLanguage(text)`

Detects language from text sample.

**Returns:** Object with `code`, `name`, `confidence`

#### `parseSRT(content)`

Parses SRT file content into structured format.

**Returns:** Array of subtitle objects

---

## 💡 Examples

### Example 1: Basic Translation

```bash
# Translate a single movie
node translator.js

# Input folder: .
# Content type: 1 (Movie)

# Result: movie.HEBREW.srt
```

### Example 2: Batch Processing

```bash
# Folder structure:
movies/
├── movie1.srt
├── movie2.srt
└── movie3.srt

# Run translator
cd movies
node translator.js

# All 3 files translated automatically
# Output:
# movie1.HEBREW.srt
# movie2.HEBREW.srt
# movie3.HEBREW.srt
```

### Example 3: Different Languages

```javascript
// Spanish to Hebrew
CONFIG.targetLanguage = 'he';

// English to Spanish
CONFIG.targetLanguage = 'es';
CONFIG.targetLanguageName = 'Spanish';

// French to Arabic
CONFIG.targetLanguage = 'ar';
CONFIG.targetLanguageName = 'Arabic';
```

### Example 4: Custom Translation Script

```javascript
const {translateFile} = require('./translator.js');

async function translateMyMovies() {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  const movies = [
    {file: 'movie1.srt', type: 'movie'},
    {file: 'series-ep1.srt', type: 'series'},
    {file: 'documentary.srt', type: 'documentary'},
  ];

  for (const movie of movies) {
    console.log(`Translating ${movie.file}...`);
    await translateFile(apiKey, movie.file, movie.type);
  }

  console.log('All done!');
}

translateMyMovies();
```

---

## 🔧 Troubleshooting

### Common Issues

#### "Cannot find module"

**Problem:** `translator.js` not found

**Solution:**

```bash
# Make sure you're in the right directory
cd /path/to/translator

# Check file exists
ls translator.js  # Linux/Mac
dir translator.js  # Windows
```

#### "API Key not found"

**Problem:** No API key configured

**Solution:**

```bash
# Option 1: Create config.json
echo '{"ANTHROPIC_API_KEY":"sk-ant-api03-..."}' > config.json

# Option 2: Set environment variable
export ANTHROPIC_API_KEY=sk-ant-api03-...
```

#### "Could not read file"

**Problem:** Encoding issues with SRT file

**Solution:**

- The translator tries UTF-8, Latin1, ASCII automatically
- If still failing, convert file to UTF-8 first
- Use Notepad++ or VS Code to convert encoding

#### Translation Quality Issues

**Problem:** Poor or inconsistent translations

**Solution:**

```javascript
// Reduce batch size for better context
CONFIG.batchSize = 10;

// Select appropriate content type
// Comedy needs different approach than Documentary

// Check detected language
// Make sure source language is correct
```

#### Rate Limiting

**Problem:** API rate limit errors

**Solution:**

```javascript
// Increase delay between batches
CONFIG.delayBetweenBatches = 1000; // 1 second

// Reduce concurrent requests
CONFIG.batchSize = 10;
```

### Debug Mode

Enable verbose logging:

```javascript
// Add at top of file
const DEBUG = true;

// Logs will show:
// - API requests/responses
// - Detected language details
// - Batch processing status
// - Translation validation
```

### Getting Help

1. Check [Issues](https://github.com/yourusername/claude-srt-translator/issues)
2. Read [Discussions](https://github.com/yourusername/claude-srt-translator/discussions)
3. Review error logs
4. Check API usage in [Anthropic Console](https://console.anthropic.com/)

---

## 💰 Cost Estimation

### Claude Sonnet 4.5 Pricing

- **Input tokens:** $3.00 per million tokens
- **Output tokens:** $15.00 per million tokens

### Cost Examples

#### Average Movie (1,500 subtitles)

```
Batches: 100 (15 per batch)
Input tokens: ~15,000
Output tokens: ~20,000

Cost calculation:
- Input: 15,000 × $3.00 / 1M = $0.045
- Output: 20,000 × $15.00 / 1M = $0.300
- Total: ~$0.35 per movie
```

#### TV Series Season (10 episodes, 600 subtitles each)

```
Total subtitles: 6,000
Estimated cost: ~$2.10 for entire season
```

#### Feature Film (2,000 subtitles)

```
Total subtitles: 2,000
Estimated cost: ~$0.45 per film
```

### Cost Optimization Tips

1. **Use system prompt caching** (already implemented)
   - Saves ~40% on costs
2. **Adjust batch size**

   ```javascript
   CONFIG.batchSize = 20; // Larger = cheaper but less quality
   ```

3. **Use Claude Haiku for simple content**

   ```javascript
   CONFIG.modelName = 'claude-haiku-4-20250514';
   // ~80% cheaper, good for action/simple dialogue
   ```

4. **Monitor usage**
   - Check [Anthropic Console](https://console.anthropic.com/) regularly
   - Set budget alerts

---

## 🤝 Contributing

We love contributions! Here's how you can help:

### Reporting Bugs

1. Check [existing issues](https://github.com/yourusername/claude-srt-translator/issues)
2. Create new issue with:
   - Clear description
   - Steps to reproduce
   - Expected vs actual behavior
   - Node.js version, OS
   - Error logs

### Suggesting Features

1. Check [discussions](https://github.com/yourusername/claude-srt-translator/discussions)
2. Create feature request with:
   - Use case
   - Proposed solution
   - Alternative solutions considered

### Pull Requests

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

### Development Setup

```bash
# Clone your fork
git clone https://github.com/yourusername/claude-srt-translator.git
cd claude-srt-translator

# Create test branch
git checkout -b test/my-feature

# Test your changes
node translator.js

# Run tests (if available)
npm test
```

### Code Style

- Use ES6+ features
- Follow existing code structure
- Add comments for complex logic
- Keep functions focused and small
- Use descriptive variable names

---

## 📄 License

MIT License

Copyright (c) 2025 Claude SRT Subtitle Translator

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

## 🙏 Acknowledgments

- **Anthropic** - For the amazing Claude AI models
- **Node.js Community** - For excellent runtime and tools
- **Open Source Contributors** - For inspiration and support

### Built With

- [Node.js](https://nodejs.org/) - JavaScript runtime
- [Claude API](https://www.anthropic.com/claude) - AI translation engine
- Love ❤️ and lots of ☕

---

## 📊 Project Stats

![GitHub stars](https://img.shields.io/github/stars/yourusername/claude-srt-translator?style=social)
![GitHub forks](https://img.shields.io/github/forks/yourusername/claude-srt-translator?style=social)
![GitHub issues](https://img.shields.io/github/issues/yourusername/claude-srt-translator)
![GitHub pull requests](https://img.shields.io/github/issues-pr/yourusername/claude-srt-translator)

---

## 🌟 Star History

[![Star History Chart](https://api.star-history.com/svg?repos=yourusername/claude-srt-translator&type=Date)](https://star-history.com/#yourusername/claude-srt-translator&Date)

---

<div align="center">

**Made with ❤️ using Claude Sonnet 4.5**

[⬆ Back to Top](#-claude-srt-translator)

</div>
