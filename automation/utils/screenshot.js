'use strict';

const fs = require('fs');
const path = require('path');

const SCREENSHOTS_DIR = path.join(__dirname, '../../carritos');

function ensureDir() {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

async function takeScreenshot(page, brand, label) {
  ensureDir();
  const filename = `${brand.toLowerCase().replace(/\s+/g, '-')}-${label}-${timestamp()}.png`;
  const fullPath = path.join(SCREENSHOTS_DIR, filename);
  await page.screenshot({ path: fullPath, fullPage: false });
  return fullPath;
}

module.exports = { takeScreenshot, SCREENSHOTS_DIR };
