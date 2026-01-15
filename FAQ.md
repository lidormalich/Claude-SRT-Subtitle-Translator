# ❓ Frequently Asked Questions (FAQ)

Quick answers to common questions about Claude SRT Subtitle Translator.

---

## 📋 Table of Contents

- [General Questions](#general-questions)
- [Installation & Setup](#installation--setup)
- [Usage](#usage)
- [Translation Quality](#translation-quality)
- [Cost & Performance](#cost--performance)
- [Troubleshooting](#troubleshooting)
- [Advanced Topics](#advanced-topics)

---

## 🌟 General Questions

### What is Claude SRT Subtitle Translator?

A professional subtitle translation tool that uses Claude Sonnet 4.5 AI to automatically translate SRT subtitle files from any language to your target language (default: Hebrew) with context-aware, cinematic quality.

### Why use this instead of Google Translate?

- **Context-aware**: Maintains narrative flow across subtitles
- **Natural language**: Not word-for-word translation
- **Content-specific**: Different styles for movies, documentaries, etc.
- **Character voices**: Preserves emotional tone and intent
- **Cultural adaptation**: Adapts idioms and references
- **Professional quality**: Cinema-grade translations

### What languages are supported?

**Source languages** (auto-detected):

- English, Spanish, French, German, Italian, Portuguese
- Russian, Arabic, Hebrew, Turkish, Dutch, Polish
- Japanese, Korean, Chinese (Simplified/Traditional)
- Norwegian, Swedish, Danish, Finnish
- And more (20+ languages)

**Target language** (configurable):

- Default: Hebrew
- Can be changed to any language by editing `CONFIG.targetLanguage`

### Is it free?

The software is **free and open-source** (MIT License), but you need:

- Anthropic API key (requires payment)
- Cost: ~$0.35 per average movie (1,500 subtitles)

### Can I use it commercially?

Yes! MIT License allows commercial use. However:

- Respect copyright laws for subtitles
- You're responsible for API costs
- No warranty provided (see LICENSE)

---

## 🔧 Installation & Setup

### What do I need to install?

1. **Node.js** (version 18 or higher)
2. **Nothing else!** Zero dependencies required

### How do I get an API key?

1. Go to [console.anthropic.com](https://console.anthropic.com/)
2. Sign up or log in
3. Click "API Keys"
4. Create new key
5. Copy key (starts with `sk-ant-api03-...`)

### Where do I put my API key?

**Option 1** (Recommended): Create `config.json`

```json
{
  "ANTHROPIC_API_KEY": "sk-ant-api03-YOUR-KEY-HERE"
}
```

**Option 2**: Environment variable

```bash
export ANTHROPIC_API_KEY=sk-ant-api03-...
```

**Option 3**: Enter manually when prompted

### Do I need Python?

No! This is a Node.js application. The old Python version had issues - this Node.js version is better and has zero dependencies.

---

## 📖 Usage

### How do I translate a single file?

```bash
node translator.js
# Follow prompts
# Enter: .
# Select: 1 (Movie)
```

### How do I translate multiple files?

Put all `.srt` files in one folder and run:

```bash
cd folder-with-subtitles
node translator.js
```

All files are translated automatically!

### What are the content types?

| Type            | When to use                  |
| --------------- | ---------------------------- |
| **Movie**       | Feature films, dramas        |
| **Series**      | TV shows, web series         |
| **Documentary** | Educational content, formal  |
| **Animation**   | Cartoons, anime, kid content |
| **Comedy**      | Stand-up, sitcoms, humor     |
| **Action**      | Action films, thrillers      |

### Can I translate to languages other than Hebrew?

Yes! Edit `translator.js`:

```javascript
const CONFIG = {
  targetLanguage: 'es', // Spanish
  targetLanguageName: 'Spanish',
  // ...
};
```

### What's the output format?

Input: `movie.srt`  
Output: `movie.HEBREW.srt`

The original file is **never modified**.

---

## ✨ Translation Quality

### How accurate are the translations?

Very accurate! Claude Sonnet 4.5 is one of the best translation models:

- Context-aware (understands story)
- Natural language (not robotic)
- Cultural adaptation (local idioms)
- Preserves tone and emotion

### Why are some translations different from literal meaning?

This is intentional! Good subtitle translation:

- Adapts cultural references
- Uses natural local expressions
- Maintains character voice
- Preserves intent over words

Example:

- English: "It's raining cats and dogs"
- Bad: "יורד גשם של חתולים וכלבים" (literal)
- Good: "יורד גשם כמו שטופון" (natural Hebrew)

### Can I improve translation quality?

Yes! Several options:

**1. Reduce batch size** (better context):

```javascript
CONFIG.batchSize = 10; // Smaller = better quality
```

**2. Select correct content type**:

- Comedy needs different approach than Documentary

**3. Use Claude Opus** (more powerful):

```javascript
CONFIG.modelName = 'claude-opus-4-20250514';
```

### Do character names get translated?

No! Character names stay in original language unless there's a well-known Hebrew equivalent (e.g., "John" stays "John", not "יוחנן").

### What about slang and idioms?

Slang and idioms are adapted to natural Hebrew expressions that preserve the meaning and tone.

---

## 💰 Cost & Performance

### How much does it cost?

**Claude Sonnet 4.5 pricing**:

- Input: $3 per million tokens
- Output: $15 per million tokens

**Real costs**:

- Average movie (1,500 subs): ~$0.35
- TV episode (600 subs): ~$0.15
- Short film (500 subs): ~$0.10

### How can I reduce costs?

1. **Use smaller model** (Haiku):

   ```javascript
   CONFIG.modelName = 'claude-haiku-4-20250514';
   ```

   ~80% cheaper, good for simple dialogue

2. **Increase batch size** (less accurate):

   ```javascript
   CONFIG.batchSize = 25;
   ```

3. **Batch process** (system prompt caching):
   - Process multiple files together
   - First file: full cost
   - Next files: ~40% cheaper (caching)

### How long does translation take?

**Average movie** (1,500 subtitles):

- Processing time: 5-10 minutes
- Depends on: Internet speed, API response time

**Factors affecting speed**:

- File size (more subtitles = longer)
- Batch size (larger = faster but lower quality)
- Network latency
- API rate limits

### Can I speed it up?

Yes, but quality may suffer:

```javascript
// Faster, but less quality
CONFIG.batchSize = 25; // Larger batches
CONFIG.delayBetweenBatches = 100; // Shorter delay
```

**Not recommended**: Quality drops significantly above batch size 20.

---

## 🔧 Troubleshooting

### "Cannot find module 'translator.js'"

You're not in the right directory:

```bash
cd /path/to/claude-srt-translator
ls translator.js  # Should show file
```

### "API Key not found"

Create `config.json`:

```bash
echo '{"ANTHROPIC_API_KEY":"sk-ant-api03-YOUR-KEY"}' > config.json
```

### "Could not read file"

**Cause**: Encoding issue

**Solution**: The translator tries multiple encodings automatically, but if it still fails:

1. Open file in Notepad++
2. Convert to UTF-8
3. Save and try again

### Translation is gibberish

**Causes**:

1. Wrong source language detected
2. File corrupted
3. API error

**Solutions**:

```bash
# Check detected language in output
ℹ️  Source language: ??? (confidence: low)

# If wrong, file might be corrupted
# Try opening in text editor to verify
```

### "Rate limit exceeded"

**Solution**: Increase delay between batches:

```javascript
CONFIG.delayBetweenBatches = 2000; // 2 seconds
```

### Some subtitles missing in output

**Cause**: API failure in some batches

**Solution**:

1. Check log messages (shows which batches failed)
2. Reduce batch size for more reliability:
   ```javascript
   CONFIG.batchSize = 10;
   ```
3. The script automatically retries 3 times, but you can increase:
   ```javascript
   CONFIG.maxRetries = 5;
   ```

---

## 🚀 Advanced Topics

### Can I use it programmatically in my app?

Yes!

```javascript
const {translateFile} = require('./translator.js');

await translateFile(apiKey, './movie.srt', 'movie');
```

See [EXAMPLES.md](EXAMPLES.md) for more details.

### Can I modify the translation prompts?

Yes! Edit the `createSystemPrompt` function in `translator.js`:

```javascript
function createSystemPrompt(sourceLanguage, targetLanguage, context) {
  return `You are a professional translator...
    
    // Add your custom instructions here
    `;
}
```

### Does it work offline?

No, it requires internet connection to call Claude API.

### Can I run it on a server?

Yes! Perfect for:

- Automation workflows
- Batch processing services
- Integration with media servers

### Can I translate between two non-English languages?

Yes! The tool auto-detects source language and translates to your configured target language. Example:

- Source: Spanish (auto-detected)
- Target: Hebrew (configured)

### Does it preserve subtitle timing?

Yes! Timing codes (`00:00:01,000 --> 00:00:03,500`) are preserved exactly.

### Can I process ASS or VTT files?

Currently only SRT format is supported. Convert to SRT first using tools like:

- FFmpeg
- Subtitle Edit
- Online converters

### How do I contribute?

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines!

### Is there a GUI version?

Not yet, but it's planned! See [CHANGELOG.md](CHANGELOG.md) for roadmap.

### Can I use GPT-4 instead of Claude?

Not directly, but you can modify the API calls. However, Claude Sonnet 4.5 is specifically optimized for translation tasks.

---

## 📞 Still Have Questions?

- 📖 Check [README.md](README.md) for full documentation
- 💡 See [EXAMPLES.md](EXAMPLES.md) for usage examples
- 🐛 Report bugs in [Issues](https://github.com/yourusername/claude-srt-translator/issues)
- 💬 Ask questions in [Discussions](https://github.com/yourusername/claude-srt-translator/discussions)

---

**Can't find your answer?** [Open a discussion](https://github.com/yourusername/claude-srt-translator/discussions/new)!
