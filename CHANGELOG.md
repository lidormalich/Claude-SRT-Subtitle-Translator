# Changelog

All notable changes to Claude-SRT-Subtitle-Translator will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.3.0] - 2026-12-07

### Added

- Models and prices for every provider from [models.dev](https://models.dev), a public list that needs no key and is read once a day. Gateways that showed "price unknown" (Groq, Cerebras, Together, Fireworks, SiliconFlow, OpenCode) now have their own prices. Nvidia's models stay unknown: models.dev lists them at 0
- Without a key, or when a provider does not list its models (Perplexity), the model step shows that provider's current models from models.dev instead of a short built-in list. The page and the terminal say where the list comes from
- Lists that give only model ids get readable names and release dates from models.dev, so the newest come first

### Changed

- A provider's own price in models.dev comes before OpenRouter's. For open models OpenRouter shows its cheapest host, not the provider's price: for DeepSeek's flash model, for example, models.dev lists DeepSeek's $0.15 / $0.60 per million tokens, where OpenRouter shows $0.05 / $0.48
- A price of 0 in models.dev is not shown as free, since it also stands for prices not known yet. Models whose name ends in `-free`, like those ending in `:free`, are free

---

## [4.2.0] - 2026-12-07

### Added

- Browser page: **Compare and edit** on each finished file shows the original and the translation side by side with every subtitle's time. It marks subtitles whose time differs from the original and lines that look wrong (empty, untranslated, letters from another alphabet), with a filter for only those. Any line can be edited and undone. Download the original, the translation, or the translation with your edits; the edited file keeps the translation's name and format, and only the edited subtitles change

### Changed

- Prices come from OpenRouter's public list first, Claude's included, so new prices need no update. The built-in Claude table is used when the list cannot be read, and Claude prices that match it are still shown as exact (no `~`)
- README: documents every option, every `config.json` setting, the cache folder, the encodings read, provider aliases and the extra settings some providers need, and lists every file in the project
- README: corrected what was wrong. OpenRouter prices are exact, not estimates. The terminal asks fewer questions than the page and in another order. Only lines that got no translation make the exit code 1. Long lines are split in two, not cut to 42 characters
- The terminal no longer says the steps are the same as on the page
- README screenshots in English only

---

## [4.1.0] - 2026-12-07

### Added

- Browser page in six languages: English, Hebrew, Russian, Arabic, Spanish and French. It opens in the browser's language; the 🌐 menu at the top switches and remembers the choice
- Hebrew and Arabic pages are laid out right to left. File names, paths, model names and code keep their own order inside them
- Language names on the page come from the browser, in the page's language

### Fixed

- Browser page: the save button for dropped files was unreadable (grey text on blue). It now says "Save the translation" and where the file goes
- Browser page: the preview showed only the first 30 lines (about 8 subtitles), so a finished file looked cut short. It now shows the whole translation
- Browser page: translations saved next to the originals now say so clearly, with a "Save a copy" button
- OpenRouter prices were marked "~" as estimates. They come from OpenRouter's own list, so they are what it bills

---

## [4.0.0] - 2026-12-07

Rewrite. One modular code base replaces `translator.js`, `translator-optimized.js` and `utils.js`.

### Added

- Start scripts: double-click `start.bat` (Windows) or `start.command` (macOS), or run `./start.sh` or `npm start`; `npm run ui` and `npm run cli` skip the question
- 35 engines: Claude, OpenAI, Gemini, DeepSeek, Mistral, Grok and other LLMs; gateways (OpenRouter, Groq, Cerebras, Nvidia, ...); DeepL, Google, Azure, Qwen-MT
- Free translation with no key: Google (`gtx`) and Microsoft Edge (`edge`), each the other's fallback
- `--fallback`: lines an engine fails on or refuses go to the next engine
- WebVTT, ASS/SSA and LRC support, format conversion, bilingual output (styled ASS or stacked), several target languages per run
- Pre-pass that learns characters, gender and terms; `--description`, `--instructions`, season-wide `--glossary`
- Scene-aware batching with surrounding lines as context
- Per-line ids with validation: missing, merged, untranslated or wrong-script lines are re-requested individually
- Resume after interruption (per-line cache), `--dry-run` cost estimate, real token usage and cost reporting
- `validate` command with `--fix`, `--extract`, `--rtl-marks`, line re-wrapping
- Command-line flags, `.env` support for every provider, key rotation
- Run with no files and the tool asks: browser page or terminal. Both walk through the same steps (engine, key, model with prices, languages, files, title and series notes, output). The page (`srt-translate ui`) adds a folder browser, file previews, and saves translations next to the originals like the terminal; it can also take dropped files
- Model picker: with no `--model`, the provider's live model list is shown with prices and you choose; the choice can be remembered per provider (`--choose-model`, `--list-models`)
- Automatic prices for non-Claude models from OpenRouter's public list, cached for a day and shown with ~ as estimates
- Clear guidance when an engine needs an API key: which variable to set and where to get the key
- Series notes (`subtitle-glossary.json`) kept in each series' own folder, found again on later runs and shared from a parent folder; the tool asks where to keep them (`--glossary <folder>`, `--no-glossary`, `-y`)
- Test suite (`npm test`)

### Changed

- Output is named `movie.he.srt` (was `movie.HEBREW.srt`)
- Claude defaults to `claude-sonnet-5-5`; sampling temperature is no longer sent to Claude, reasoning effort defaults to low
- `package_json.json` renamed to `package.json`; Node.js 20.3+ required
- The standard / optimized / AUTO modes are replaced by `--provider` and `--model`

### Fixed

- Subtitles could shift against their timing when the model merged or skipped a line
- A failed batch was written out in the source language and counted as success
- Encoding fallback never ran, so Windows-1255/1251/1252 and UTF-16 files came out garbled
- Responses that begin with a thinking block were read incorrectly
- `target_language` in config.json was ignored

### Removed

- `translator-optimized.js`: it called a model id that does not exist and deleted short and repeated subtitles from the output

---

## [2.0.0] - 2025-01-15

### 🎉 Major Release - Complete Rewrite in Node.js

#### Added

- **System/User Prompt Separation**: Implemented ChatGPT-style API structure for better performance
- **System Prompt Caching**: Reduces API costs by ~40% using Claude's caching feature
- **Automatic Language Detection**: Detects source language from subtitle content (20+ languages)
- **Multi-Encoding Support**: Automatically tries UTF-8, Latin1, and ASCII encodings
- **Content-Specific Translation**: Different styles for movies, series, documentaries, animation, comedy, action
- **Smart Retry Logic**: Automatically retries failed batches up to 3 times
- **Progress Tracking**: Beautiful color-coded terminal output with progress bars
- **Batch Processing**: Translate entire folders with one command
- **Validation**: Checks translation completeness and quality
- **Zero Dependencies**: Only uses Node.js built-in modules

#### Changed

- **Migrated from Python to Node.js**: Improved reliability and eliminated dependency issues
- **Fixed SRT Parsing**: Resolved regex bug that caused "bad character range \s--" error
- **Optimized Batch Size**: Default 15 subtitles for best quality/cost balance
- **Deterministic Output**: Set temperature=0 for consistent translations
- **Better Error Messages**: Clear, actionable error reporting

#### Fixed

- SRT parsing regex bug (was: `\s--`, now: proper block-based parsing)
- Encoding detection issues with non-UTF8 files
- API error handling and retry mechanism
- Memory leaks in large file processing

#### Technical Improvements

- Separated system prompts from user content (like ChatGPT API)
- Implemented Claude API best practices
- Added comprehensive error handling
- Improved code structure and readability
- Added extensive documentation

---

## [1.0.0] - 2025-01-14

### Initial Python Release

#### Added

- Basic SRT translation functionality
- Claude Sonnet 4.5 integration
- Batch processing (manual size selection)
- Hebrew target language
- Basic error handling
- Simple logging

#### Known Issues

- Regex parsing bug with certain SRT formats
- Manual batch size selection required
- Limited encoding support
- Dependency installation issues
- No automatic language detection

---

## Version Comparison

| Feature            | v1.0.0 (Python)     | v2.0.0 (Node.js)          |
| ------------------ | ------------------- | ------------------------- |
| Language Detection | ❌ Manual           | ✅ Automatic              |
| Batch Size         | ⚠️ Manual selection | ✅ Auto-optimized         |
| Encoding Support   | ⚠️ UTF-8 only       | ✅ Multi-encoding         |
| Dependencies       | ❌ 3 required       | ✅ Zero                   |
| API Structure      | ⚠️ Combined prompt  | ✅ System/User separation |
| Cost Optimization  | ❌ No caching       | ✅ 40% savings            |
| Error Handling     | ⚠️ Basic            | ✅ Comprehensive          |
| SRT Parsing        | ❌ Regex bug        | ✅ Fixed                  |
| Progress Tracking  | ⚠️ Text only        | ✅ Color-coded + bars     |

---

## Migration Guide

### From v1.0.0 (Python) to v2.0.0 (Node.js)

#### Prerequisites

```bash
# Install Node.js 18+
# No pip packages needed!
```

#### Configuration

```json
// Old: .env or environment variable only
ANTHROPIC_API_KEY=sk-ant-...

// New: config.json (preferred)
{
  "ANTHROPIC_API_KEY": "sk-ant-api03-..."
}
```

#### Usage

```bash
# Old (Python)
python srt_translator.py
# Then manually select batch size

# New (Node.js)
node translator.js
# Batch size auto-optimized to 15
```

#### API Changes

```python
# Old (Python)
translator = SRTTranslator(api_key)
translator.translate_folder(folder, batch_size=20, context="movie")

# New (Node.js)
const { translateFolder } = require('./translator.js');
await translateFolder(apiKey, folder, 'movie');
```

---

## Contributors

### v2.0.0

- Complete rewrite and optimization
- Fixed critical SRT parsing bug
- Implemented ChatGPT-style API structure
- Added automatic language detection
- Zero-dependency implementation

### v1.0.0

- Initial Python implementation
- Basic translation functionality

---

## Support

- 📖 [Documentation](README.md)
- 🐛 [Report Bug](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/issues)
- 💡 [Request Feature](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/issues)
- 💬 [Discussions](https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/discussions)

---

[4.3.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/4.3.0
[4.2.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/4.2.0
[4.1.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/4.1.0
[4.0.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/4.0.0
[2.0.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/2.0.0
[1.0.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/1.0.0
