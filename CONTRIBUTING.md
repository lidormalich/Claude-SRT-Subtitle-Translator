# Contributing to Claude SRT Subtitle Translator

First off, thank you for considering contributing to Claude SRT Subtitle Translator! 🎉

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [How Can I Contribute?](#how-can-i-contribute)
- [Development Setup](#development-setup)
- [Coding Guidelines](#coding-guidelines)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)

---

## 📜 Code of Conduct

This project adheres to a Code of Conduct. By participating, you are expected to uphold this code:

- Be respectful and inclusive
- Welcome newcomers
- Focus on what is best for the community
- Show empathy towards other community members

---

## 🤝 How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check existing issues. When creating a bug report, include:

- **Clear title** describing the issue
- **Steps to reproduce** the behavior
- **Expected behavior** vs actual behavior
- **Environment details** (OS, Node.js version)
- **Error logs** if applicable
- **Screenshots** if helpful

**Bug Report Template:**

```markdown
**Description:**
Clear description of the bug

**Steps to Reproduce:**

1. Step one
2. Step two
3. See error

**Expected Behavior:**
What should happen

**Actual Behavior:**
What actually happens

**Environment:**

- OS: [e.g., Windows 11, macOS 14, Ubuntu 22.04]
- Node.js Version: [e.g., v20.18.0]
- Script Version: [e.g., 2.0.0]

**Error Logs:**
```

Paste error logs here

```

```

### Suggesting Features

Feature suggestions are welcome! Please:

1. Check if the feature already exists or has been requested
2. Clearly describe the feature and its use case
3. Explain why this would be useful to most users
4. Provide examples of how it would work

**Feature Request Template:**

```markdown
**Feature Description:**
Clear description of the feature

**Use Case:**
Why is this feature needed?

**Proposed Solution:**
How should it work?

**Alternative Solutions:**
Other ways this could be implemented

**Additional Context:**
Any other information
```

### Improving Documentation

Documentation improvements are always welcome:

- Fix typos or unclear explanations
- Add examples
- Improve README clarity
- Translate documentation
- Add code comments

---

## 💻 Development Setup

### Prerequisites

- Node.js 18+
- Git
- Anthropic API key (for testing)

### Setup Steps

```bash
# 1. Fork the repository on GitHub

# 2. Clone your fork
git clone https://github.com/YOUR-USERNAME/claude-srt-translator.git
cd claude-srt-translator

# 3. Create a branch for your changes
git checkout -b feature/your-feature-name

# 4. Create config.json for testing
echo '{"ANTHROPIC_API_KEY":"your-test-key"}' > config.json

# 5. Test your changes
node translator.js
```

### Testing

Before submitting changes:

1. **Test basic functionality**

   ```bash
   node translator.js
   ```

2. **Test with different file types**

   - UTF-8 encoded files
   - Latin1 encoded files
   - Files with different languages

3. **Test error handling**

   - Invalid API key
   - Missing files
   - Corrupted SRT files

4. **Test edge cases**
   - Very large files (5000+ subtitles)
   - Very small files (< 10 subtitles)
   - Files with special characters

---

## 🎨 Coding Guidelines

### JavaScript Style

Follow these conventions:

```javascript
// ✅ Good: Use const/let, not var
const apiKey = 'sk-ant-...';
let counter = 0;

// ✅ Good: Async/await over promises
async function translateFile(path) {
  const content = await fs.readFile(path);
  return content;
}

// ✅ Good: Descriptive function names
function detectLanguageFromText(text) {
  // ...
}

// ❌ Bad: Single letter variables (except loops)
function x(y) {
  const z = y.split('\n');
}

// ✅ Good: Clear variable names
function parseSRT(content) {
  const lines = content.split('\n');
}
```

### Code Structure

```javascript
// 1. Configuration at top
const CONFIG = {
  // ...
};

// 2. Helper functions
function helperFunction() {
  // ...
}

// 3. Main logic functions
async function mainFunction() {
  // ...
}

// 4. Entry point at bottom
if (require.main === module) {
  main();
}
```

### Comments

```javascript
// ✅ Good: Explain WHY, not WHAT
// Claude caches system prompts, reducing costs by ~40%
const systemPrompt = createSystemPrompt(...);

// ❌ Bad: Obvious comments
// Create system prompt
const systemPrompt = createSystemPrompt(...);

// ✅ Good: Document complex logic
/**
 * Detects language using character frequency analysis
 * Falls back to keyword matching if no clear majority
 * @param {string} text - Sample text (minimum 20 chars)
 * @returns {Object} Language code, name, and confidence
 */
function detectLanguage(text) {
    // ...
}
```

### Error Handling

```javascript
// ✅ Good: Specific error messages
try {
  const content = await fs.readFile(path);
} catch (err) {
  logError(`Failed to read file ${path}: ${err.message}`);
  throw new Error(`File read error: ${err.message}`);
}

// ❌ Bad: Silent failures
try {
  const content = await fs.readFile(path);
} catch (err) {
  // Nothing
}

// ❌ Bad: Generic error messages
try {
  const content = await fs.readFile(path);
} catch (err) {
  throw new Error('Error occurred');
}
```

---

## 📝 Commit Guidelines

### Commit Message Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- **feat**: New feature
- **fix**: Bug fix
- **docs**: Documentation changes
- **style**: Code style changes (formatting, no logic change)
- **refactor**: Code refactoring
- **perf**: Performance improvements
- **test**: Adding or updating tests
- **chore**: Maintenance tasks

### Examples

```bash
# Feature
feat(translation): add support for custom batch sizes

# Bug fix
fix(parser): handle SRT files with CRLF line endings

# Documentation
docs(readme): add troubleshooting section for Windows users

# Refactor
refactor(api): separate system prompt creation logic

# Performance
perf(batch): optimize subtitle grouping algorithm
```

### Good Commit Messages

```bash
✅ feat(language): add automatic French detection
✅ fix(encoding): handle UTF-8 BOM markers correctly
✅ docs(api): add examples for translateFolder function
✅ refactor(config): move API key loading to separate module
```

### Bad Commit Messages

```bash
❌ update stuff
❌ fix bug
❌ changes
❌ wip
```

---

## 🔄 Pull Request Process

### Before Submitting

- [ ] Code follows project style guidelines
- [ ] Changes have been tested
- [ ] Documentation has been updated (if needed)
- [ ] Commit messages are clear and descriptive
- [ ] No merge conflicts with main branch

### Submitting a PR

1. **Update your fork**

   ```bash
   git checkout main
   git pull upstream main
   git push origin main
   ```

2. **Rebase your feature branch**

   ```bash
   git checkout feature/your-feature
   git rebase main
   ```

3. **Push changes**

   ```bash
   git push origin feature/your-feature
   ```

4. **Create Pull Request on GitHub**
   - Clear title describing the change
   - Reference any related issues
   - Describe what changed and why
   - Include screenshots if UI-related

### PR Template

```markdown
## Description

Brief description of changes

## Type of Change

- [ ] Bug fix
- [ ] New feature
- [ ] Documentation update
- [ ] Performance improvement
- [ ] Code refactoring

## Related Issues

Fixes #123
Related to #456

## How Has This Been Tested?

Describe testing process

## Checklist

- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Documentation updated
- [ ] No new warnings
- [ ] Tests added (if applicable)
```

### Review Process

1. Maintainer will review within 1-3 days
2. Address any feedback or requested changes
3. Once approved, maintainer will merge
4. Your contribution will be credited in CHANGELOG.md

---

## 🎯 Areas for Contribution

### High Priority

- [ ] Unit tests for core functions
- [ ] Support for more subtitle formats (ASS, VTT)
- [ ] GUI version using Electron
- [ ] Better error messages with solutions
- [ ] Performance benchmarks

### Medium Priority

- [ ] Multi-language detection in single file
- [ ] Subtitle timing adjustment
- [ ] Quality scoring system
- [ ] Batch processing optimizations
- [ ] Web version

### Low Priority

- [ ] Subtitle merging/splitting
- [ ] Custom translation glossaries
- [ ] Video preview integration
- [ ] Cloud deployment guide

---

## 💬 Communication

- **Questions?** Open a [Discussion](https://github.com/yourusername/claude-srt-translator/discussions)
- **Bug Reports:** Open an [Issue](https://github.com/yourusername/claude-srt-translator/issues)
- **Chat:** Join our [Discord](#) (if available)

---

## 🏆 Recognition

Contributors will be:

- Listed in CHANGELOG.md
- Mentioned in release notes
- Added to README acknowledgments (for significant contributions)

---

## 📚 Additional Resources

- [JavaScript Style Guide](https://github.com/airbnb/javascript)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [How to Write a Git Commit Message](https://chris.beams.io/posts/git-commit/)

---

Thank you for contributing! 🎉
