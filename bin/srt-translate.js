#!/usr/bin/env node
'use strict';

// Fail with a clear message on an old Node.js instead of a confusing error later.
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 3)) {
  console.error(`Subtitle Translator needs Node.js 20.3 or newer; this is ${process.versions.node}.\nInstall the current version from https://nodejs.org and run it again.`);
  process.exit(1);
}

require('../src/cli').run();
