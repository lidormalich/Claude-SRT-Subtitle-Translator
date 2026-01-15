# 📦 Installation Guide

Complete installation instructions for all operating systems.

---

## 📋 Table of Contents

- [System Requirements](#system-requirements)
- [Windows Installation](#windows-installation)
- [macOS Installation](#macos-installation)
- [Linux Installation](#linux-installation)
- [Docker Installation](#docker-installation)
- [Verification](#verification)
- [Updating](#updating)
- [Uninstallation](#uninstallation)

---

## 💻 System Requirements

### Minimum Requirements

- **OS**: Windows 10+, macOS 10.15+, Ubuntu 20.04+, or any modern Linux
- **Node.js**: Version 18.0.0 or higher
- **RAM**: 512 MB
- **Disk Space**: 50 MB
- **Internet**: Required for API calls

### Recommended

- **Node.js**: Version 20.x LTS
- **RAM**: 1 GB
- **Internet**: Broadband (faster = better)

---

## 🪟 Windows Installation

### Step 1: Install Node.js

#### Option A: Download Installer (Recommended)

1. **Visit Node.js Website**

   - Go to [nodejs.org](https://nodejs.org/)
   - Download "LTS" version (e.g., 20.x.x)

2. **Run Installer**

   - Double-click downloaded `.msi` file
   - Follow installation wizard
   - ✅ Check "Automatically install necessary tools"
   - Click "Install"

3. **Verify Installation**

   ```cmd
   node --version
   # Should show: v20.x.x

   npm --version
   # Should show: 10.x.x
   ```

#### Option B: Using Winget

```powershell
# PowerShell (Run as Administrator)
winget install OpenJS.NodeJS.LTS
```

#### Option C: Using Chocolatey

```cmd
# Command Prompt (Run as Administrator)
choco install nodejs-lts
```

### Step 2: Download Claude SRT Subtitle Translator

#### Option A: Git Clone

```cmd
# Install Git first if needed: https://git-scm.com/
git clone https://github.com/yourusername/claude-srt-translator.git
cd claude-srt-translator
```

#### Option B: Download ZIP

1. Visit [GitHub Repository](https://github.com/yourusername/claude-srt-translator)
2. Click "Code" → "Download ZIP"
3. Extract to desired location
4. Open Command Prompt in that folder

### Step 3: Configure API Key

**Option A: Create config.json**

1. Open Notepad
2. Paste:
   ```json
   {
     "ANTHROPIC_API_KEY": "sk-ant-api03-YOUR-KEY-HERE"
   }
   ```
3. Save as `config.json` in the translator folder

**Option B: Set Environment Variable**

```cmd
# Temporary (current session only)
set ANTHROPIC_API_KEY=sk-ant-api03-YOUR-KEY

# Permanent (all sessions)
setx ANTHROPIC_API_KEY "sk-ant-api03-YOUR-KEY"
```

### Step 4: Run

```cmd
cd claude-srt-translator
node translator.js
```

---

## 🍎 macOS Installation

### Step 1: Install Node.js

#### Option A: Using Homebrew (Recommended)

```bash
# Install Homebrew if not installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Node.js
brew install node@20
```

#### Option B: Download Installer

1. Visit [nodejs.org](https://nodejs.org/)
2. Download macOS installer (.pkg)
3. Run installer
4. Follow wizard

#### Option C: Using nvm (Advanced)

```bash
# Install nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Restart terminal, then:
nvm install 20
nvm use 20
```

### Step 2: Verify Installation

```bash
node --version
# Should show: v20.x.x

npm --version
# Should show: 10.x.x
```

### Step 3: Download Translator

```bash
# Clone repository
git clone https://github.com/yourusername/claude-srt-translator.git
cd claude-srt-translator

# Or download ZIP and extract
```

### Step 4: Configure API Key

```bash
# Create config.json
cat > config.json << 'EOF'
{
  "ANTHROPIC_API_KEY": "sk-ant-api03-YOUR-KEY-HERE"
}
EOF

# Or set environment variable
echo 'export ANTHROPIC_API_KEY="sk-ant-api03-YOUR-KEY"' >> ~/.zshrc
source ~/.zshrc
```

### Step 5: Run

```bash
node translator.js
```

---

## 🐧 Linux Installation

### Step 1: Install Node.js

#### Ubuntu/Debian

```bash
# Update package list
sudo apt update

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify
node --version
npm --version
```

#### Fedora/RHEL/CentOS

```bash
# Install Node.js 20.x
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs

# Verify
node --version
npm --version
```

#### Arch Linux

```bash
# Install from official repos
sudo pacman -S nodejs npm

# Verify
node --version
npm --version
```

#### Using nvm (All Distributions)

```bash
# Install nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Restart terminal, then:
nvm install 20
nvm use 20
```

### Step 2: Download Translator

```bash
# Install git if needed
sudo apt install git  # Ubuntu/Debian
sudo dnf install git  # Fedora/RHEL
sudo pacman -S git    # Arch

# Clone repository
git clone https://github.com/yourusername/claude-srt-translator.git
cd claude-srt-translator
```

### Step 3: Configure API Key

```bash
# Create config.json
cat > config.json << 'EOF'
{
  "ANTHROPIC_API_KEY": "sk-ant-api03-YOUR-KEY-HERE"
}
EOF

# Or set environment variable
echo 'export ANTHROPIC_API_KEY="sk-ant-api03-YOUR-KEY"' >> ~/.bashrc
source ~/.bashrc
```

### Step 4: Run

```bash
node translator.js
```

---

## 🐳 Docker Installation

### Dockerfile

Create `Dockerfile`:

```dockerfile
FROM node:20-alpine

WORKDIR /app

# Copy application files
COPY translator.js package.json ./

# Create volume for subtitles
VOLUME ["/subtitles"]

# Set working directory for subtitles
WORKDIR /subtitles

# Run translator
ENTRYPOINT ["node", "/app/translator.js"]
```

### Build Image

```bash
docker build -t claude-srt-translator .
```

### Run Container

```bash
# Using environment variable
docker run -it \
  -e ANTHROPIC_API_KEY="sk-ant-api03-YOUR-KEY" \
  -v $(pwd)/subtitles:/subtitles \
  claude-srt-translator

# Using config file
docker run -it \
  -v $(pwd)/config.json:/app/config.json \
  -v $(pwd)/subtitles:/subtitles \
  claude-srt-translator
```

### Docker Compose

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  translator:
    build: .
    volumes:
      - ./subtitles:/subtitles
      - ./config.json:/app/config.json
    stdin_open: true
    tty: true
```

Run:

```bash
docker-compose run translator
```

---

## ✅ Verification

### Test Installation

```bash
# Check Node.js
node --version
# Expected: v18.0.0 or higher

# Check translator exists
ls translator.js
# Should show file

# Test run (will prompt for API key if not configured)
node translator.js
```

### Test Translation

1. Create test SRT file `test.srt`:

   ```
   1
   00:00:01,000 --> 00:00:03,000
   Hello world

   2
   00:00:03,100 --> 00:00:05,000
   This is a test
   ```

2. Run translator:

   ```bash
   node translator.js
   ```

3. Check output `test.HEBREW.srt`

---

## 🔄 Updating

### Update Node.js

#### Windows

```cmd
# Using Winget
winget upgrade OpenJS.NodeJS.LTS
```

#### macOS

```bash
# Using Homebrew
brew upgrade node@20
```

#### Linux

```bash
# Ubuntu/Debian
sudo apt update
sudo apt upgrade nodejs

# Using nvm (all platforms)
nvm install 20
nvm use 20
```

### Update Translator

```bash
cd claude-srt-translator

# Using Git
git pull origin main

# Or download latest ZIP and replace files
```

---

## 🗑️ Uninstallation

### Remove Translator

```bash
# Simply delete the folder
rm -rf claude-srt-translator  # Linux/Mac
rmdir /s claude-srt-translator  # Windows
```

### Remove Node.js

#### Windows

```powershell
# Control Panel → Programs → Uninstall Node.js
# Or using Winget
winget uninstall OpenJS.NodeJS.LTS
```

#### macOS

```bash
# Using Homebrew
brew uninstall node@20

# Manual removal
sudo rm -rf /usr/local/lib/node_modules
sudo rm -rf /usr/local/bin/node
sudo rm -rf /usr/local/bin/npm
```

#### Linux

```bash
# Ubuntu/Debian
sudo apt remove nodejs npm

# Fedora/RHEL
sudo dnf remove nodejs npm

# Using nvm
nvm uninstall 20
```

### Clean Environment Variables

#### Windows

```cmd
# Remove API key
reg delete "HKCU\Environment" /v ANTHROPIC_API_KEY /f
```

#### macOS/Linux

```bash
# Edit and remove line from:
nano ~/.bashrc  # or ~/.zshrc
# Delete: export ANTHROPIC_API_KEY="..."
source ~/.bashrc
```

---

## 🔧 Troubleshooting Installation

### Node.js Not Found

**Symptoms**: `'node' is not recognized` or `command not found: node`

**Solution**:

```bash
# Check if Node.js is in PATH
echo $PATH  # Linux/Mac
echo %PATH%  # Windows

# Restart terminal after installation
# Or manually add Node.js to PATH
```

### Permission Errors (Linux/macOS)

**Symptoms**: `EACCES: permission denied`

**Solution**:

```bash
# Option 1: Use nvm (recommended)
# Follow nvm installation above

# Option 2: Fix npm permissions
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc
source ~/.bashrc
```

### Git Not Installed

**Solution**:

```bash
# Windows: Download from git-scm.com
# macOS: xcode-select --install
# Ubuntu: sudo apt install git
# Fedora: sudo dnf install git
```

### API Key Issues

**Problem**: Can't save config.json

**Solution**:

```bash
# Check file permissions
ls -la config.json

# Fix permissions (Linux/Mac)
chmod 644 config.json

# Try environment variable instead
export ANTHROPIC_API_KEY="your-key"
```

---

## 📞 Need Help?

- 📖 [README.md](README.md) - Main documentation
- ❓ [FAQ.md](FAQ.md) - Common questions
- 🐛 [Issues](https://github.com/yourusername/claude-srt-translator/issues) - Report problems
- 💬 [Discussions](https://github.com/yourusername/claude-srt-translator/discussions) - Ask community

---

**Installation successful?** → [Quick Start Guide](README.md#-quick-start)
