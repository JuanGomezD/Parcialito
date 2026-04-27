'use strict';

const { chromium } = require('playwright');
const chalk = require('chalk');

const Uniqlo = require('./brands/uniqlo');
const Zara = require('./brands/zara');
const MassimoDutti = require('./brands/massimo-dutti');
const Mango = require('./brands/mango');
const COS = require('./brands/cos');
const BananaRepublic = require('./brands/banana-republic');
const MUJI = require('./brands/muji');
const JCrew = require('./brands/jcrew');

const BRAND_CLASSES = [Uniqlo, Zara, MassimoDutti, Mango, COS, BananaRepublic, MUJI, JCrew];

// Stealth init script injected into every page
const STEALTH_SCRIPT = `
  Object.defineProperty(navigator, 'webdriver', { get: () => false });
  Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
  Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
  window.chrome = { runtime: {} };
`;

async function runBrands(preferences) {
  const activeBrands = BRAND_CLASSES.filter(
    B => !(preferences.brandsToAvoid || []).includes(B.BRAND_NAME)
  );

  console.log(chalk.bold.cyan(`\nAbriendo navegador Chromium...`));
  console.log(chalk.gray(`  Marcas a procesar: ${activeBrands.map(B => B.BRAND_NAME).join(', ')}\n`));

  const browser = await chromium.launch({
    headless: false,
    slowMo: 150,
    args: [
      '--start-maximized',
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
    ],
  });

  const context = await browser.newContext({
    viewport: null,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'en-US',
    timezoneId: 'America/New_York',
    geolocation: { longitude: -74.006, latitude: 40.7128 },
    permissions: ['geolocation'],
    extraHTTPHeaders: {
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  // Inject stealth script on every new page
  await context.addInitScript(STEALTH_SCRIPT);

  const results = [];

  for (const BrandClass of activeBrands) {
    console.log(chalk.bold(`\n${'─'.repeat(50)}`));
    console.log(chalk.bold.white(`  ${BrandClass.BRAND_NAME}`));
    console.log(chalk.bold(`${'─'.repeat(50)}`));

    try {
      const brand = new BrandClass(preferences, context);
      const result = await brand.run();
      results.push(result);

      const statusIcon = result.status === 'success' ? '✓' : result.status === 'partial' ? '~' : '✗';
      const statusColor = result.status === 'success' ? chalk.green : result.status === 'partial' ? chalk.yellow : chalk.red;
      console.log(statusColor(`  ${statusIcon} ${BrandClass.BRAND_NAME}: ${result.products.length} producto(s) — $${result.subtotal.toFixed(2)}`));

    } catch (err) {
      console.log(chalk.red(`  ✗ ${BrandClass.BRAND_NAME} falló completamente: ${err.message}`));
      results.push({
        brand: BrandClass.BRAND_NAME,
        url: BrandClass.BRAND_URL,
        cartUrl: null,
        products: [],
        subtotal: 0,
        screenshotPaths: [],
        sohoAvailable: null,
        status: 'failed',
        error: err.message,
      });
    }
  }

  // browser is intentionally NOT closed — tabs stay open for user review
  return results;
}

module.exports = { runBrands };
