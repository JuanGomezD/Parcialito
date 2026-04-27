'use strict';

const chalk = require('chalk');
const prompts = require('prompts');
const { takeScreenshot } = require('../utils/screenshot');
const { pauseForHuman } = require('../utils/pause');

const CAPTCHA_SELECTORS = [
  'iframe[src*="recaptcha"]',
  'iframe[src*="hcaptcha"]',
  '[class*="captcha"]',
  '[id*="captcha"]',
  'div[class*="Captcha"]',
];

const CAPTCHA_TEXTS = [
  'verify you are human',
  'Access Denied',
  'Robot Check',
  'Are you a robot',
  'unusual traffic',
];

const LOGIN_SELECTORS = [
  'input[name="password"]',
  'input[type="password"]',
  'form[action*="login"]',
  'form[action*="signin"]',
];

class BaseBrand {
  constructor(preferences, context) {
    this.preferences = preferences;
    this.context = context;
    this.page = null;
    this.result = {
      brand: this.constructor.BRAND_NAME || 'Unknown',
      url: this.constructor.BRAND_URL || '',
      cartUrl: null,
      products: [],
      subtotal: 0,
      screenshotPaths: [],
      sohoAvailable: null,
      status: 'pending',
      error: null,
    };
  }

  async openPage() {
    this.page = await this.context.newPage();
    return this.page;
  }

  async navigate(url) {
    const target = url || this.constructor.BRAND_URL;
    console.log(chalk.gray(`  → Navegando a ${target}`));
    await this.page.goto(target, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.checkForCaptcha();
    await this.checkForLoginWall();
  }

  async checkForCaptcha() {
    for (const sel of CAPTCHA_SELECTORS) {
      try {
        const count = await this.page.locator(sel).count();
        if (count > 0) {
          const shot = await takeScreenshot(this.page, this.constructor.BRAND_NAME, 'captcha');
          this.result.screenshotPaths.push(shot);
          await pauseForHuman(`CAPTCHA detectado en ${this.constructor.BRAND_NAME} — resolvelo en el navegador`);
          await this.page.waitForLoadState('networkidle', { timeout: 120000 }).catch(() => {});
          return true;
        }
      } catch (_) { /* selector might not exist */ }
    }

    try {
      const bodyText = await this.page.locator('body').innerText({ timeout: 3000 }).catch(() => '');
      for (const txt of CAPTCHA_TEXTS) {
        if (bodyText.toLowerCase().includes(txt.toLowerCase())) {
          await pauseForHuman(`Posible bloqueo anti-bot en ${this.constructor.BRAND_NAME} — revisá el navegador`);
          await this.page.waitForLoadState('networkidle', { timeout: 120000 }).catch(() => {});
          return true;
        }
      }
    } catch (_) {}

    return false;
  }

  async checkForLoginWall() {
    for (const sel of LOGIN_SELECTORS) {
      try {
        const count = await this.page.locator(sel).count();
        if (count > 0) {
          await pauseForHuman(`Muro de login detectado en ${this.constructor.BRAND_NAME} — iniciá sesión o continuá como invitado`);
          await this.page.waitForNavigation({ timeout: 120000 }).catch(() => {});
          return true;
        }
      } catch (_) {}
    }
    return false;
  }

  async screenshot(label) {
    const shot = await takeScreenshot(this.page, this.constructor.BRAND_NAME, label);
    this.result.screenshotPaths.push(shot);
    console.log(chalk.gray(`  📸 Screenshot: ${shot}`));
    return shot;
  }

  async retryOnFailure(fn, retries = 2, delayMs = 2000) {
    for (let i = 0; i <= retries; i++) {
      try {
        return await fn();
      } catch (err) {
        if (i === retries) throw err;
        console.log(chalk.yellow(`  ↺ Reintentando (${i + 1}/${retries})...`));
        await this.page.waitForTimeout(delayMs);
      }
    }
  }

  // Ask the user to choose from presented options
  async askUserChoice(productOptions) {
    if (productOptions.length === 0) return null;

    await this.screenshot('opciones');

    console.log(chalk.cyan(`\n  Encontré estas opciones en ${this.constructor.BRAND_NAME}:`));
    productOptions.forEach((p, i) => {
      console.log(chalk.white(`  [${i + 1}] ${p.name} — $${p.price}`));
      if (p.description) console.log(chalk.gray(`      ${p.description}`));
    });

    const choices = productOptions.map((p, i) => ({
      title: `${p.name} — $${p.price}`,
      value: i,
    }));
    choices.push({ title: 'Agregar TODAS (que tus padres decidan en tienda)', value: 'all' });
    choices.push({ title: 'Saltar esta marca', value: 'skip' });

    const response = await prompts({
      type: 'select',
      name: 'choice',
      message: `¿Cuál querés agregar al carrito de ${this.constructor.BRAND_NAME}?`,
      choices,
    });

    if (response.choice === undefined || response.choice === 'skip') return null;
    if (response.choice === 'all') return productOptions;
    return [productOptions[response.choice]];
  }

  addProductToResult(product) {
    this.result.products.push(product);
    this.result.subtotal += product.price * (product.quantity || 1);
  }

  buildResult() {
    this.result.status = this.result.products.length > 0 ? 'success' : 'partial';
    return this.result;
  }

  async run() {
    throw new Error(`${this.constructor.name} debe implementar run()`);
  }
}

module.exports = BaseBrand;
