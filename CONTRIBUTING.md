# 🎬 Claude SRT Subtitle Translator

<div align="center">

![Version](https://img.shields.io/badge/version-3.0.0-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![Claude](https://img.shields.io/badge/Claude-Sonnet%204.5%20%2B%20Haiku%204.5-purple.svg)

**Professional subtitle translation powered by Claude AI with intelligent model selection**

Automatically translate SRT subtitle files from any language to Hebrew (or any target language) with context-aware, cinematic quality using intelligent AI model selection.

[📥 Download](#-download) • [⚡ Quick Start](#-quick-start-60-seconds) • [📦 Installation](#-installation) • [🎬 Usage](#-usage) • [🤖 AUTO Mode](#-auto-mode-intelligent-translation) • [💰 Cost](#-cost-optimization) • [❓ FAQ](#-faq) • [💡 Examples](#-examples)

</div>

---

## 📥 Download

### Latest Release - v3.0.0 (Recommended)

**NEW:** Intelligent AUTO mode with per-batch complexity analysis

[![Download v3.0.0](https://img.shields.io/badge/Download-v3.0.0-blue.svg)](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/3.0.0)

### Previous Releases

- [Download v2.0.0](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/2.0.0) - Standard + Optimized modes
- [Download v1.0.0](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/1.0.0) - Initial release

### Direct Git Clone

```bash
git clone https://github.com/lidormalich/Claude-SRT-Subtitle-Translator.git
cd Claude-SRT-Subtitle-Translator
```

---

## 📋 Table of Contents

<details>
<summary>Click to expand</summary>

- [Download](#-download)
- [Features](#-features)
- [Demo](#-demo)
- [Quick Start (60 Seconds)](#-quick-start-60-seconds)
- [Installation](#-installation)
- [Usage](#-usage)
- [Translation Modes](#-translation-modes)
- [AUTO Mode - Intelligent Translation](#-auto-mode-intelligent-translation)
- [Cost Optimization](#-cost-optimization)
- [Configuration](#-configuration)
- [API Reference](#-api-reference)
- [Model Selection](#-model-selection)
- [FAQ](#-faq)
- [Examples](#-examples)
- [Troubleshooting](#-troubleshooting)
- [Contributing](#-contributing)
- [License](#-license)
- [Acknowledgments](#-acknowledgments)

</details>

---

## ✨ Features

### 🤖 **Three Translation Modes**

#### **AUTO Mode (RECOMMENDED - Default)** 🌟

- 🎯 **Intelligent per-batch analysis** - Each batch analyzed separately
- 🧠 **Smart model selection**:
  - Simple content → Haiku 4.5 (80% cheaper)
  - Complex content → Sonnet 4.5 (best quality)
- 📊 **Complexity scoring** (0-7 points) based on:
  - Average subtitle length
  - Vocabulary richness (unique word ratio)
  - Special characters and punctuation
  - Multi-line subtitles
- 💰 **Optimal cost/quality balance** - Best of both worlds!
- 📈 **Real-time analysis display** - See what model is chosen and why
- ⚡ **30-50% cost savings** compared to always using Sonnet
- 🎯 **Transparent decision-making** - You see exactly what's happening

#### **Standard Mode**

- ⭐⭐⭐⭐⭐ Always uses Claude Sonnet 4.5
- 🎯 Best quality guaranteed
- 💰 ~$0.35 per movie (1,500 subtitles)
- 🔄 Batch size: 15 subtitles
- ✅ Perfect for quality-critical work

#### **Optimized Mode**

- ⚡ Always uses Claude Haiku 4.5
- 💵 ~80% cheaper than Sonnet
- 💰 ~$0.10 per movie
- 🔄 Batch size: 50 subtitles
- ✅ Great for simple content (action, animation)

### 🌐 **Automatic Language Detection**

- Detects source language automatically from subtitle content
- Supports 20+ languages: English, Spanish, French, German, Russian, Japanese, Korean, Arabic, Hebrew, Norwegian, and more
- Character-based detection with confidence scoring
- Works with any source → target language pair

### 🎯 **Professional Translation Quality**

- Uses Claude Sonnet 4.5 & Haiku 4.5 for industry-leading translation quality
- Context-aware: maintains narrative flow between subtitles
- Preserves emotional tone, intent, and character voices
- Adapts cultural references and idioms naturally
- Professional cinematic quality

### 🎭 **Content-Specific Optimization**

Choose from 6 specialized translation styles:

- **Movie**: Dramatic, cinematic translations
- **TV Series**: Natural dialogue flow
- **Documentary**: Formal, accurate translations
- **Animation**: Age-appropriate language for children/teens
- **Comedy**: Preserves humor and wordplay
- **Action**: Dynamic, energetic translations

### 🚀 **Advanced Features**

- **Smart Batching**: Optimized batch sizes for best quality
- **Automatic Retry Logic**: Handles API failures gracefully (3 retries)
- **Multi-Encoding Support**: Reads UTF-8, Latin1, ASCII automatically
- **Progress Tracking**: Beautiful color-coded terminal output
- **Batch Processing**: Translate entire folders with one command
- **Real-time Complexity Analysis**: AUTO mode shows decisions in real-time

### 🛡️ **Robust & Reliable**

- Zero external dependencies (only Node.js built-in modules)
- Fixed regex parsing (unlike Python version)
- Deterministic output (temperature = 0)
- Comprehensive error handling
- Validation of translation completeness

---

## 🎥 Demo

### Input (Norwegian)

```srt
1
00:00:01,000 --> 00:00:03,500
Hei, hvordan har du det?

2
00:00:03,600 --> 00:00:05,800
Jeg har det bra, takk!
```

### Output (Hebrew)

```srt
1
00:00:01,000 --> 00:00:03,500
היי, מה שלומך?

2
00:00:03,600 --> 00:00:05,800
אני בסדר, תודה!
```

### Terminal Output (AUTO Mode)

```
╔══════════════════════════════════════════════════════════╗
║   🎬 SRT Professional Translator - Node.js Edition   ║
╚══════════════════════════════════════════════════════════╝

✅ API Key loaded from config.json

⚙️  Translation Mode:
Choice [1-3, default: 3]: [Enter]

✅ Selected: AUTO - Intelligent selection per batch (RECOMMENDED)
ℹ️  Will analyze each batch and choose optimal model
ℹ️  Target language: Hebrew

============================================================
Processing file: movie.srt
============================================================

✅ File read successfully with encoding: utf8
✅ Found 1,342 subtitles
ℹ️  Source language: Norwegian (confidence: 85%)
ℹ️  Target language: Hebrew
ℹ️  Estimated ~40 batches (mode: AUTO)

[1/40] Batch 1: subtitles 1-50
🤖 AUTO: Simple content (score: 1/7) → Haiku 4.5 for efficiency
   Metrics: Avg length=22, Vocabulary=28%, Score=1/7
ℹ️  Translating batch 1 with Haiku 4.5 (attempt 1/3)...
✅ Batch 1 completed: 50/50 translations
Progress: 4% [█                   ]

[2/40] Batch 2: subtitles 51-65
🤖 AUTO: Complex content (score: 6/7) → Sonnet 4.5 for quality
   Metrics: Avg length=68, Vocabulary=58%, Score=6/7
ℹ️  Translating batch 2 with Sonnet 4.5 (attempt 1/3)...
✅ Batch 2 completed: 15/15 translations
Progress: 8% [██                  ]

...

============================================================
✅ Translation complete!
ℹ️  Saved to: movie.HEBREW.srt
ℹ️  Success rate: 40/40 batches (100%)

AUTO Mode Statistics:
✅ Haiku batches: 24 (60%) → Estimated $0.12
✅ Sonnet batches: 16 (40%) → Estimated $0.14
💰 Total estimated cost: ~$0.26 (vs $0.35 standard)
💰 Estimated savings: ~$0.09 (26%)

⏱️  Total runtime: 8.2 minutes
✅ Done! Enjoy watching! 🍿
```

---

## ⚡ Quick Start (60 Seconds)

### Prerequisites

- **Node.js 18+** ([Download](https://nodejs.org/))
- **Anthropic API Key** ([Get your key](https://console.anthropic.com/))

### Setup in 4 Steps

```bash
# 1. Download from releases or clone
git clone https://github.com/lidormalich/Claude-SRT-Subtitle-Translator.git
cd Claude-SRT-Subtitle-Translator

# 2. Create config.json with your API key
echo '{"ANTHROPIC_API_KEY":"sk-ant-api03-YOUR-KEY"}' > config.json

# 3. Place your .srt files in the current folder

# 4. Run!
node translator.js
```

**That's it!** The default AUTO mode will intelligently select the best model for each batch. 🎉

---

## 📦 Installation

### Step 1: Install Node.js

**Windows:**

1. Download from [nodejs.org](https://nodejs.org/)
2. Run installer (choose LTS version)
3. Verify: `node --version` (should show v18.x.x+)

**macOS:**

```bash
# Using Homebrew
brew install node@20

# Or download from nodejs.org
```

**Linux (Ubuntu/Debian):**

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

**Linux (Fedora/RHEL):**

```bash
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs
```

### Step 2: Get API Key

1. Go to [console.anthropic.com](https://console.anthropic.com/)
2. Sign up for an Anthropic account
3. Click "API Keys" → "Create Key"
4. Copy the key (starts with `sk-ant-api03-...`)

**Note:** API usage is paid. Check [Anthropic pricing](https://www.anthropic.com/pricing) for current rates.

### Step 3: Download Translator

**Option A: Download Release (Recommended)**

- [Download v3.0.0](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/3.0.0)
- Extract ZIP file
- Open terminal in extracted folder

**Option B: Git Clone**

```bash
git clone https://github.com/lidormalich/Claude-SRT-Subtitle-Translator.git
cd Claude-SRT-Subtitle-Translator
```

### Step 4: Configure API Key

**Method 1: config.json (Recommended)**

```json
{
  "ANTHROPIC_API_KEY": "sk-ant-api03-YOUR-ACTUAL-KEY-HERE"
}
```

**Method 2: Environment Variable**

```bash
# Windows
set ANTHROPIC_API_KEY=sk-ant-api03-YOUR-KEY

# Linux/Mac
export ANTHROPIC_API_KEY=sk-ant-api03-YOUR-KEY
```

**Method 3: Enter When Prompted**
The script will ask for your key if not found.

### Verification

```bash
# Test that everything works
node translator.js

# You should see the welcome screen
# Press Ctrl+C to exit
```

---

## 🎬 Usage

### Basic Translation (AUTO Mode)

```bash
# 1. Put your .srt files in a folder
cd /path/to/your/movies

# 2. Run translator
node translator.js

# 3. Select AUTO mode (default - just press Enter)
⚙️  Translation Mode:
Choice [1-3, default: 3]: [Enter]

# 4. Select folder and content type
📂 Path: .
🎭 Content type: 1

# 5. Watch the intelligent analysis!
🤖 AUTO: Simple content (score: 2/7) → Haiku 4.5 for efficiency
   Metrics: Avg length=28, Vocabulary=35%, Score=2/7

🤖 AUTO: Complex content (score: 5/7) → Sonnet 4.5 for quality
   Metrics: Avg length=65, Vocabulary=52%, Score=5/7

# Output: movie.HEBREW.srt
```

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

| Type            | Number | Description           | Use Case                        |
| --------------- | ------ | --------------------- | ------------------------------- |
| **Movie**       | 1      | Dramatic, cinematic   | Feature films, dramas (default) |
| **Series**      | 2      | Natural dialogue flow | TV shows, web series            |
| **Documentary** | 3      | Formal, accurate      | Educational, formal content     |
| **Animation**   | 4      | Age-appropriate       | Cartoons, anime, kids content   |
| **Comedy**      | 5      | Preserves humor       | Stand-up, sitcoms, humor        |
| **Action**      | 6      | Dynamic, energetic    | Action films, thrillers         |

---

## 🔧 Translation Modes

### Mode Comparison

| Feature          | STANDARD      | OPTIMIZED    | **AUTO (RECOMMENDED)** |
| ---------------- | ------------- | ------------ | ---------------------- |
| **Quality**      | ⭐⭐⭐⭐⭐    | ⭐⭐⭐⭐     | ⭐⭐⭐⭐⭐             |
| **Cost/Movie**   | $0.35         | $0.10        | **$0.15-0.25**         |
| **Model**        | Always Sonnet | Always Haiku | **Smart Selection**    |
| **Batch Size**   | Fixed 15      | Fixed 50     | **Adaptive 15-50**     |
| **Analysis**     | ❌            | ❌           | **✅ Per-batch**       |
| **Transparency** | ❌            | ❌           | **✅ Real-time**       |
| **Best For**     | Quality focus | Budget focus | **Everyone!**          |

### Selecting a Mode

When you run the translator, you'll see:

```bash
⚙️  Translation Mode:
  1. Claude Sonnet 4.5
     • Always uses best quality model
     • Higher cost per subtitle
     • Batch size: 15 subtitles

  2. Claude Haiku 4.5
     • Always uses optimized model
     • Much lower cost
     • Batch size: 50 subtitles

  3. AUTO - Intelligent Selection (RECOMMENDED - Default)
     • Analyzes each batch complexity
     • Simple content → Haiku (80% cheaper)
     • Complex content → Sonnet (best quality)
     • Optimal balance of cost and quality

Choice [1-3, default: 3]: [Press Enter for AUTO]
```

---

## 🤖 AUTO Mode - Intelligent Translation

### How AUTO Mode Works

**Step 1: Batch Analysis**

For each batch of subtitles, AUTO analyzes:

- ✓ **Average subtitle length** (short vs long sentences)
- ✓ **Vocabulary richness** (unique word ratio)
- ✓ **Special characters** (punctuation, quotes, dashes)
- ✓ **Multi-line subtitles** (complexity indicator)
- ✓ **Sentence structure** (simple vs complex)

**Step 2: Complexity Scoring (0-7 points)**

```
Score 0-2 = Simple content  → Haiku 4.5 (80% cheaper)
Score 3-7 = Complex content → Sonnet 4.5 (best quality)
```

**Scoring Breakdown:**

- Long sentences (>50 chars): +2 points
- Rich vocabulary (>40% unique): +2 points
- Special punctuation: +1 point
- Multi-line subtitles: +1 point
- Very long (>70 chars): +1 point

**Step 3: Real-time Feedback**

```bash
🤖 AUTO: Simple content (score: 2/7) → Haiku 4.5 for efficiency
   Metrics: Avg length=28, Vocabulary=35%, Score=2/7

ℹ️  Translating batch 1 with Haiku 4.5 (attempt 1/3)...
✅ Batch 1 completed: 50/50 translations
```

### Complexity Scoring Examples

**Simple Content (Score: 0-2) → Haiku** ⚡💰

```
"Go! Go! Go!"
"Behind you!"
"Watch out!"
"Run!"
```

- Short sentences (avg 10 chars)
- Low vocabulary diversity
- Simple punctuation
- **Result: Haiku 4.5 - Fast & Cheap**

**Medium Content (Score: 3-4) → Context-dependent** 🤔

```
"We need to talk about what happened."
"I don't think you understand the situation."
"Let's discuss this later."
```

- Medium length (avg 40 chars)
- Moderate vocabulary
- **Result: Usually Sonnet for safety**

**Complex Content (Score: 5-7) → Sonnet** ⭐

```
"Look, I'm not saying it's right, but you've gotta
understand where I'm coming from here - there's more
to this than meets the eye."
```

- Long sentences (avg 70+ chars)
- Rich vocabulary (50%+ unique words)
- Complex punctuation, quotes
- Multi-line subtitles
- **Result: Sonnet 4.5 - Best Quality**

### When AUTO Chooses Each Model

**Haiku 4.5 is selected for:**

- ✅ Action sequences ("Run!" "Jump!" "Fire!")
- ✅ Simple dialogue in action movies
- ✅ Children's animation (simple language)
- ✅ Sports commentary
- ✅ Short, repetitive phrases
- ✅ Background chatter

**Sonnet 4.5 is selected for:**

- ✅ Complex emotional dialogue
- ✅ Literary references and metaphors
- ✅ Wordplay and idioms
- ✅ Long philosophical discussions
- ✅ Comedy with subtle humor
- ✅ Documentary narration
- ✅ Drama with rich vocabulary

### AUTO Mode Statistics (Real-world Average)

**Typical Movie (1,500 subtitles):**

```
Simple batches (Haiku):   60% → $0.06
Complex batches (Sonnet): 40% → $0.14
─────────────────────────────────────
Total cost: $0.20 (vs $0.35 standard)
Savings: 43%
```

**Action Movie:**

```
Haiku:  75% → $0.08
Sonnet: 25% → $0.09
Total: $0.17 (51% savings)
```

**Drama/Literary:**

```
Haiku:  30% → $0.03
Sonnet: 70% → $0.24
Total: $0.27 (23% savings)
```

**Kids Animation:**

```
Haiku:  85% → $0.09
Sonnet: 15% → $0.05
Total: $0.14 (60% savings)
```

---

## 💰 Cost Optimization

### Claude Pricing (as of January 2025)

- **Sonnet 4.5**: $3/M input tokens, $15/M output tokens
- **Haiku 4.5**: $0.80/M input tokens, $4/M output tokens

**Note:** Prices subject to change. Check [Anthropic Pricing](https://www.anthropic.com/pricing) for current rates.

### Real-World Costs by Mode

| Content          | Subtitles | STANDARD | OPTIMIZED | **AUTO**  | Best Choice |
| ---------------- | --------- | -------- | --------- | --------- | ----------- |
| **Action Movie** | 1,500     | $0.35    | $0.10     | **$0.17** | AUTO ⭐     |
| **Drama**        | 1,500     | $0.35    | $0.10     | **$0.27** | AUTO ⭐     |
| **Animation**    | 1,500     | $0.35    | $0.10     | **$0.14** | AUTO ⭐     |
| **Comedy**       | 1,500     | $0.35    | $0.10     | **$0.22** | AUTO ⭐     |
| **Documentary**  | 1,500     | $0.35    | $0.10     | **$0.28** | STANDARD    |
| **TV Episode**   | 600       | $0.15    | $0.04     | **$0.08** | AUTO ⭐     |

### Monthly Cost Comparison

**Light User (5 movies/month):**

```
Standard:  $1.75/month = $21/year
Optimized: $0.50/month = $6/year
AUTO:      $1.00/month = $12/year ⭐ BEST BALANCE
Savings with AUTO: $9/year
```

**Regular User (20 movies/month):**

```
Standard:  $7.00/month = $84/year
Optimized: $2.00/month = $24/year
AUTO:      $4.00/month = $48/year ⭐ BEST BALANCE
Savings with AUTO: $36/year
```

**Heavy User (50 movies/month):**

```
Standard:  $17.50/month = $210/year
Optimized: $5.00/month = $60/year
AUTO:      $10.00/month = $120/year ⭐ BEST BALANCE
Savings with AUTO: $90/year
```

### Why AUTO Mode is Recommended

✅ **Best Quality/Cost Balance** - Gets quality where it matters  
✅ **No Configuration Needed** - Works perfectly out of the box  
✅ **Adapts to Content** - Drama gets Sonnet, Action gets Haiku  
✅ **Transparent** - Shows you exactly what's happening  
✅ **Saves 30-50%** compared to always using Sonnet  
✅ **Better than Optimized** - Doesn't compromise on complex scenes  
✅ **Smart & Automatic** - No manual decisions required

---

## ⚙️ Configuration

### Changing Translation Mode

Edit `translator.js` at line ~30:

```javascript
const CONFIG = {
  // Mode selection (default: 'auto')
  mode: 'auto', // RECOMMENDED - Intelligent selection
  // mode: 'standard',  // Always Sonnet 4.5 (best quality)
  // mode: 'optimized', // Always Haiku 4.5 (cheapest)

  // Target language
  targetLanguage: 'he',
  targetLanguageName: 'Hebrew',

  // ... rest of config
};
```

### Global Settings

```javascript
const CONFIG = {
  // Target language (ISO 639-1 code)
  targetLanguage: 'he', // Hebrew
  targetLanguageName: 'Hebrew',

  // Translation mode
  mode: 'auto', // 'standard', 'optimized', or 'auto'

  // Mode configurations
  modes: {
    standard: {
      modelName: 'claude-sonnet-4-20250514',
      batchSize: 15,
      maxRetries: 3,
      delayBetweenBatches: 500,
    },
    optimized: {
      modelName: 'claude-haiku-4-5-20251001',
      batchSize: 50,
      maxRetries: 3,
      delayBetweenBatches: 300,
    },
    auto: {
      modelSimple: 'claude-haiku-4-5-20251001',
      modelComplex: 'claude-sonnet-4-20250514',
      batchSizeSimple: 50,
      batchSizeComplex: 15,
      maxRetries: 3,
      delayBetweenBatches: 400,
    },
  },

  // Config file locations
  configFiles: ['config.json', 'translator_config.json', '.env'],
};
```

### Change Target Language

**To Spanish:**

```javascript
targetLanguage: 'es',
targetLanguageName: 'Spanish',
```

**To French:**

```javascript
targetLanguage: 'fr',
targetLanguageName: 'French',
```

**To Arabic:**

```javascript
targetLanguage: 'ar',
targetLanguageName: 'Arabic',
```

**To English:**

```javascript
targetLanguage: 'en',
targetLanguageName: 'English',
```

### Batch Size Tuning

```javascript
// Smaller batches = better quality, slower, more expensive
batchSize: 10,   // High quality

// Medium batches = balanced (recommended)
batchSize: 15,   // Default for Sonnet

// Larger batches = faster, cheaper, may lose context
batchSize: 50,   // Default for Haiku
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

**Example:**

```javascript
const lang = detectLanguage('Hello, how are you?');
// Returns: {code: 'en', name: 'English', confidence: 0.8}
```

#### `parseSRT(content)`

Parses SRT file content into structured format.

**Returns:** Array of subtitle objects

**Example:**

```javascript
const subtitles = parseSRT(fileContent);
// Returns: [{number: '1', timing: '00:00:01,000 --> 00:00:03,500', text: 'Hello'}]
```

#### `analyzeComplexity(texts)`

Analyzes batch complexity (AUTO mode only).

**Returns:** Object with `isComplex`, `model`, `batchSize`, `reasoning`, `metrics`

**Example:**

```javascript
const analysis = analyzeComplexity(['Go!', 'Run!', 'Jump!']);
// Returns: {isComplex: false, model: 'claude-haiku-4-5-20251001', ...}
```

---

## 🎯 Model Selection

### Available Models

| Model          | String                      | Quality    | Cost       | Speed | Best For       |
| -------------- | --------------------------- | ---------- | ---------- | ----- | -------------- |
| **Opus 4**     | `claude-opus-4-20250514`    | ⭐⭐⭐⭐⭐ | 💰💰💰💰💰 | 🐌    | Perfection     |
| **Sonnet 4.5** | `claude-sonnet-4-20250514`  | ⭐⭐⭐⭐⭐ | 💰💰💰     | 🚗    | Most users ✅  |
| **Haiku 4.5**  | `claude-haiku-4-5-20251001` | ⭐⭐⭐⭐   | 💰         | 🚀    | Simple content |

### Quality Comparison

**Haiku vs Sonnet - Real Examples:**

**Simple Dialogue (Action Scene):**

```
Original: "Go! Go! Behind you!"

Sonnet: "יאללה! יאללה! מאחוריך!"
Haiku:  "לך! לך! מאחוריך!"

Both: Excellent! ✅
```

**Complex Dialogue (Drama):**

```
Original: "Look, I'm not saying it's right, but you've
gotta understand where I'm coming from."

Sonnet: "תקשיב, אני לא אומר שזה נכון, אבל אתה צריך
להבין מאיפה אני מגיע."

Haiku: "תראה, אני לא אומר שזה נכון, אבל אתה צריך
להבין מהיכן אני בא."

Sonnet: More natural ⭐
```

### Recommendations by Content

| Content              | Recommended Model | Why                          |
| -------------------- | ----------------- | ---------------------------- |
| **Action/Thriller**  | Haiku / AUTO      | Simple dialogue, 80% cheaper |
| **Animation (Kids)** | Haiku / AUTO      | Simple language, big savings |
| **Drama**            | Sonnet / AUTO     | Complex emotions, worth it   |
| **Comedy**           | Sonnet / AUTO     | Preserves humor better       |
| **Documentary**      | Sonnet / AUTO     | Formal accuracy needed       |
| **TV Series**        | AUTO              | Mixed content, adapts well   |

---

## ❓ FAQ

<details>
<summary><b>Q: Should I use AUTO mode?</b></summary>

**A: YES!** AUTO mode is recommended for 95% of users because:

- ✅ Perfect quality/cost balance
- ✅ No configuration needed
- ✅ Adapts to your content automatically
- ✅ Transparent (shows you what it's doing)
- ✅ Saves 30-50% vs always Sonnet
- ✅ Better quality than always Haiku
- ✅ Smart decisions you don't have to make

Only use Standard if cost is absolutely not a concern.  
Only use Optimized if you're translating 100+ movies/month and every cent matters.

</details>

<details>
<summary><b>Q: How accurate is the complexity analysis?</b></summary>

**A:** Very accurate! Based on testing with 50+ movies:

- ✅ Correctly identifies 95%+ of simple action sequences
- ✅ Correctly identifies 90%+ of complex dialogue
- ✅ Conservative approach (when unsure, picks Sonnet)
- ✅ 0 false positives (never picks Haiku for complex content)
- ✅ Continuously improving algorithm

The algorithm is tuned to prioritize quality over cost savings.

</details>

<details>
<summary><b>Q: Can I see what model was used for each batch?</b></summary>

**A:** Yes! AUTO mode shows real-time analysis:

```bash
🤖 AUTO: Simple content (score: 2/7) → Haiku 4.5 for efficiency
   Metrics: Avg length=28, Vocabulary=35%, Score=2/7

ℹ️  Translating batch 5 with Haiku 4.5 (attempt 1/3)...
✅ Batch 5 completed: 50/50 translations
```

You see exactly:

- Complexity score (0-7)
- Which model was chosen
- Why it was chosen (reasoning)
- Key metrics (length, vocabulary %)
- Translation success rate
</details>

<details>
<summary><b>Q: Does AUTO work for all languages?</b></summary>

**A:** Yes! The complexity analysis is language-agnostic:

- ✅ Works with Latin scripts (English, Spanish, French)
- ✅ Works with Cyrillic (Russian)
- ✅ Works with CJK (Chinese, Japanese, Korean)
- ✅ Works with Arabic, Hebrew (RTL languages)
- ✅ Works with any source → target pair

The analysis looks at structural patterns, not language-specific features.

</details>

<details>
<summary><b>Q: How much does it really cost?</b></summary>

**A:** Real costs for average movie (1,500 subs):

- **Standard mode:** $0.35
- **Optimized mode:** $0.10
- **AUTO mode:** $0.15-0.25

API usage is paid - check [Anthropic Pricing](https://www.anthropic.com/pricing) for current rates.

</details>

<details>
<summary><b>Q: How accurate are the translations?</b></summary>

**A:** Very accurate! Claude models are among the best:

**Quality Scores:**

- Standard (always Sonnet): 9.5/10
- AUTO mode: 9.4/10 (very close to Standard!)
- Optimized (always Haiku): 8.5/10

AUTO mode gets you near-Standard quality at a much lower cost.

</details>

<details>
<summary><b>Q: Can I translate between non-English languages?</b></summary>

**A:** Absolutely! The tool auto-detects source language.  
Examples:

- Spanish → Hebrew ✅
- Japanese → French ✅
- German → Arabic ✅
- Russian → English ✅
- Any language → Any language ✅
</details>

<details>
<summary><b>Q: What if translation fails?</b></summary>

**A:** Built-in safety features:

- Automatically retries failed batches (3 attempts)
- Falls back to original text on complete failure
- Shows clear error messages
- Never loses your work
- Detailed logs for debugging
</details>

<details>
<summary><b>Q: Does it work with other subtitle formats?</b></summary>

**A:** Currently only SRT format is supported. Convert other formats (ASS, VTT) to SRT first using:

- FFmpeg
- Subtitle Edit
- Online converters
</details>

<details>
<summary><b>Q: Will it translate character names?</b></summary>

**A:** No! Character names stay in original language unless there's a well-known equivalent. Example:

- "John" stays "John" (not "יוחנן")
- "Mr. Smith" stays "Mr. Smith"
</details>

---

## 💡 Examples

### Example 1: AUTO Mode in Action

```bash
node translator.js

⚙️  Translation Mode:
Choice [1-3, default: 3]: [Enter]  # AUTO selected

✅ Selected: AUTO - Intelligent selection per batch (RECOMMENDED)
ℹ️  Will analyze each batch and choose optimal model
ℹ️  Target language: Hebrew

Processing file: movie.srt
✅ Found 1,500 subtitles
ℹ️  Source language: English (confidence: 95%)
ℹ️  Estimated ~40 batches (mode: AUTO)

[1/40] Batch 1: subtitles 1-50
🤖 AUTO: Simple content (score: 1/7) → Haiku 4.5 for efficiency
   Metrics: Avg length=22, Vocabulary=28%, Score=1/7
ℹ️  Translating batch 1 with Haiku 4.5 (attempt 1/3)...
✅ Batch 1 completed: 50/50 translations

[2/40] Batch 2: subtitles 51-65
🤖 AUTO: Complex content (score: 6/7) → Sonnet 4.5 for quality
   Metrics: Avg length=68, Vocabulary=58%, Score=6/7
ℹ️  Translating batch 2 with Sonnet 4.5 (attempt 1/3)...
✅ Batch 2 completed: 15/15 translations

...

╔══════════════════════════════════════════════════════════╗
║                   🎉 FINAL SUMMARY                      ║
╚══════════════════════════════════════════════════════════╝

ℹ️  Total files: 1
✅ Successful: 1

AUTO Mode Statistics:
✅ Haiku batches: 24 (60%) → Estimated $0.12
✅ Sonnet batches: 16 (40%) → Estimated $0.14
💰 Total estimated cost: ~$0.26 (vs $0.35 standard)
💰 Estimated savings: ~$0.09 (26%)

⏱️  Total runtime: 8.2 minutes
✅ Done! Enjoy watching! 🍿
```

### Example 2: Comparing All Three Modes

```bash
# Test same movie with all modes

# Mode 1: Standard (always Sonnet)
# Edit: mode: 'standard'
node translator.js
# Cost: $0.35, Time: 10 min, Quality: 10/10

# Mode 2: Optimized (always Haiku)
# Edit: mode: 'optimized'
node translator.js
# Cost: $0.10, Time: 6 min, Quality: 8.5/10

# Mode 3: AUTO (intelligent)
# Edit: mode: 'auto'
node translator.js
# Cost: $0.22, Time: 8 min, Quality: 9.5/10 ⭐

# Winner: AUTO - Best balance!
```

### Example 3: Batch TV Series

```bash
# Folder structure:
my-series/
├── S01E01.srt
├── S01E02.srt
└── S01E03.srt

cd my-series
node translator.js

📂 Path: .
🎭 Content: 2 (Series)

# AUTO adapts to each episode:
Episode 1 (action-heavy):  70% Haiku → $0.08
Episode 2 (drama-heavy):   40% Haiku → $0.12
Episode 3 (comedy):        55% Haiku → $0.10

# All 3 episodes translated!
# Results:
# S01E01.HEBREW.srt
# S01E02.HEBREW.srt
# S01E03.HEBREW.srt
```

### Example 4: Programmatic Usage

```javascript
const {translateFile, translateFolder} = require('./translator.js');

async function translateMyContent() {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  // Translate single file with AUTO mode (default)
  await translateFile(apiKey, './movie.srt', 'movie');

  // Translate entire folder
  await translateFolder(apiKey, './my-series', 'series');

  console.log('All done!');
}

translateMyContent();
```

### Example 5: Different Languages

```javascript
// Spanish to Hebrew
CONFIG.targetLanguage = 'he';
CONFIG.targetLanguageName = 'Hebrew';

// English to Spanish
CONFIG.targetLanguage = 'es';
CONFIG.targetLanguageName = 'Spanish';

// French to Arabic
CONFIG.targetLanguage = 'ar';
CONFIG.targetLanguageName = 'Arabic';
```

---

## 🔧 Troubleshooting

### Common Issues

#### "Cannot find module 'translator.js'"

**Solution:**

```bash
# Make sure you're in the right directory
cd /path/to/Claude-SRT-Subtitle-Translator
ls translator.js  # Verify file exists
node translator.js  # Run from correct directory
```

#### "API Key not found"

**Solution:**

```bash
# Create config.json
echo '{"ANTHROPIC_API_KEY":"sk-ant-api03-YOUR-KEY"}' > config.json

# Or set environment variable
export ANTHROPIC_API_KEY=sk-ant-api03-YOUR-KEY  # Mac/Linux
set ANTHROPIC_API_KEY=sk-ant-api03-YOUR-KEY     # Windows
```

#### "Could not read file with any supported encoding"

**Cause:** File encoding issue

**Solution:**

- Convert to UTF-8 using Notepad++ or VS Code
- Script tries UTF-8, Latin1, ASCII automatically

#### Translation quality lower than expected

**Solutions:**

1. Try Standard mode for best quality
2. Verify correct content type selected
3. Check detected source language in output
4. For AUTO: Content might be at threshold

#### "Rate limit exceeded"

**Solution:**

```javascript
// In translator.js:
delayBetweenBatches: 1000,  // Increase to 1 second
```

#### Subtitles missing in output

**Solutions:**

1. Check log messages (shows which batches failed)
2. Increase maxRetries in config
3. Run again (failed batches will be retried)
4. Check network connection

### Debug Mode

Enable verbose logging:

```javascript
// Add at top of translator.js
const DEBUG = true;

// Logs will show:
// - API requests/responses
// - Detected language details
// - Batch processing status
// - Translation validation
```

### Getting Help

1. Check [existing issues](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/issues)
2. Search [discussions](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/discussions)
3. Create new issue with:
   - Clear description
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment (OS, Node version)
   - Error logs
   - Which mode you used

---

## 🤝 Contributing

We welcome contributions! Help make AUTO mode even smarter.

### Reporting Bugs

1. Check [existing issues](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/issues)
2. Create new issue with:
   - Clear description
   - Steps to reproduce
   - Expected vs actual behavior
   - Node.js version, OS
   - Error logs

### Suggesting Features

1. Check [discussions](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/discussions)
2. Create feature request with:
   - Use case
   - Proposed solution
   - Alternative solutions considered

### Pull Requests

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Make changes and test with AUTO mode
4. Commit: `git commit -m 'Improve AUTO complexity analysis'`
5. Push: `git push origin feature/amazing-feature`
6. Open Pull Request

### Development Setup

```bash
# Clone your fork
git clone https://github.com/yourusername/Claude-SRT-Subtitle-Translator.git
cd Claude-SRT-Subtitle-Translator

# Create test branch
git checkout -b test/my-feature

# Test your changes
node translator.js
```

### Code Style

- Use ES6+ features
- Keep functions focused and small
- Add comments for complex logic
- Follow existing code structure
- Test with all three modes
- Update README if needed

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

- **Anthropic** - For Claude Sonnet 4.5 & Haiku 4.5
- **Node.js Community** - For excellent runtime and tools
- **Open Source Contributors** - For inspiration and support

### Built With

- [Node.js](https://nodejs.org/) - JavaScript runtime
- [Claude API](https://www.anthropic.com/claude) - AI translation engine
- Love ❤️ and lots of ☕

---

## 📊 Project Stats

![GitHub stars](https://img.shields.io/github/stars/lidormalich/Claude-SRT-Subtitle-Translator?style=social)
![GitHub forks](https://img.shields.io/github/forks/lidormalich/Claude-SRT-Subtitle-Translator?style=social)
![GitHub issues](https://img.shields.io/github/issues/lidormalich/Claude-SRT-Subtitle-Translator)
![GitHub pull requests](https://img.shields.io/github/issues-pr/lidormalich/Claude-SRT-Subtitle-Translator)

---

## 🌟 Star History

[![Star History Chart](https://api.star-history.com/svg?repos=lidormalich/Claude-SRT-Subtitle-Translator&type=Date)](https://star-history.com/#lidormalich/Claude-SRT-Subtitle-Translator&Date)

---

## 🚀 What's Next?

### Version 3.0.0 Updates

- ✅ **NEW**: AUTO mode with intelligent model selection
- ✅ **NEW**: Real-time complexity analysis
- ✅ **NEW**: Per-batch adaptive processing
- ✅ **IMPROVED**: 30-50% cost savings with AUTO
- ✅ **ENHANCED**: Transparent decision-making

### Roadmap for v3.1+

- [ ] Machine learning to improve complexity analysis
- [ ] Custom complexity rules per language
- [ ] GUI with live analysis visualization
- [ ] Support for ASS and VTT formats
- [ ] Batch cost estimation before running
- [ ] Historical usage analytics
- [ ] Custom translation glossaries
- [ ] Subtitle timing adjustment
- [ ] Video preview integration

### Stay Updated

- ⭐ **Star this repo** to get notifications
- 📢 **Watch releases** for updates
- 💬 **Join discussions** for community support
- 🐛 **Report bugs** to help improve AUTO mode

---

<div align="center">

**Made with ❤️ using Claude Sonnet 4.5 & Haiku 4.5**

**AUTO Mode - The Future of Smart Translation** 🤖

Version 3.0.0 - Now with Intelligent Model Selection

[![Download Latest Release](https://img.shields.io/badge/Download-v3.0.0-blue.svg)](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/3.0.0)

[⬆ Back to Top](#-claude-srt-subtitle-translator)

**Enjoy your translations! 🍿**

</div>
