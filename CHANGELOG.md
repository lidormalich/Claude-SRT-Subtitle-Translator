# Changelog

All notable changes to Claude-SRT-Subtitle-Translator will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned

- Unit tests for core functions
- Support for ASS and VTT subtitle formats
- GUI version using Electron
- Web-based version
- Custom translation glossaries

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

[Unreleased]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/2.0.0
[1.0.0]: https://github.com/lidormalich/Claude-SRT-Subtitle-Translator/releases/tag/1.0.0
