'use strict';

const chalk = require('chalk');
const BaseBrand = require('./base-brand');
const { pauseForHuman } = require('../utils/pause');

// INT/EU waist → US waist
const INT_SIZE_MAP = { XS: '28-29', S: '30-31', M: '32-33', L: '34-35', XL: '36-37', XXL: '38-40' };
const US_TO_INT = { 28: 'XS', 29: 'XS', 30: 'S', 31: 'S', 32: 'M', 33: 'M', 34: 'L', 35: 'L', 36: 'XL', 38: 'XXL' };

class Mango extends BaseBrand {
  async run() {
    await this.openPage();
    console.log(chalk.blue(`\n🛒 MANGO US`));

    try {
      await this.page.goto('https://shop.mango.com/us', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.checkForCaptcha();

      // Dismiss cookie/newsletter popup
      await this.page.locator('button[aria-label*="close"], button[aria-label*="Close"], button:has-text("Accept all")').first().click({ timeout: 3000 }).catch(() => {});
      await this.page.waitForTimeout(1000);

      const garments = this.buildGarmentList();
      for (const garment of garments) {
        await this.processGarment(garment);
      }

      await this.page.goto('https://shop.mango.com/us/checkout/bag', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.screenshot('cart');
      this.result.cartUrl = 'https://shop.mango.com/us/checkout/bag';

    } catch (err) {
      console.log(chalk.red(`  ✗ Error en Mango: ${err.message}`));
      this.result.status = 'failed';
      this.result.error = err.message;
      await this.screenshot('error').catch(() => {});
    }

    return this.buildResult();
  }

  buildGarmentList() {
    const list = [{
      searchQuery: 'black slim chino trousers',
      name: 'Chinos negros stretch',
      quantity: this.preferences.chinosQuantity,
      maxPrice: 80,
    }];
    for (const g of (this.preferences.additionalGarments || [])) {
      list.push({ searchQuery: `${g.color} ${g.name}`, name: g.name, quantity: g.quantity, maxPrice: g.maxPrice });
    }
    return list;
  }

  async processGarment(garment) {
    console.log(chalk.gray(`  Buscando: ${garment.name}...`));
    try {
      const searchUrl = `https://shop.mango.com/us/search?q=${encodeURIComponent(garment.searchQuery)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.checkForCaptcha();
      await this.page.waitForTimeout(3000);

      const products = await this.collectProductOptions(garment);
      if (products.length === 0) {
        console.log(chalk.yellow(`  ⚠  Sin resultados en Mango para "${garment.name}"`));
        return;
      }

      const chosen = await this.askUserChoice(products);
      if (!chosen) return;

      for (const product of chosen) {
        await this.addItemToCart(product);
      }
    } catch (err) {
      console.log(chalk.yellow(`  ⚠  Error: ${err.message}`));
    }
  }

  async collectProductOptions(garment) {
    const options = [];
    try {
      await this.page.waitForSelector('[class*="product"], article', { timeout: 8000 });
      await this.screenshot(`${garment.name.replace(/\s+/g, '-')}-search`);

      const tiles = await this.page.locator('article[class*="product"], li[class*="product"]').all();
      const max = Math.min(tiles.length, 3);

      for (let i = 0; i < max; i++) {
        try {
          const tile = tiles[i];
          const name = await tile.locator('[class*="name"], h3, p[class*="name"]').first().innerText({ timeout: 3000 }).catch(() => 'Producto');
          const priceText = await tile.locator('[class*="price"], span[class*="price"]').first().innerText({ timeout: 3000 }).catch(() => '0');
          const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
          const url = await tile.locator('a').first().getAttribute('href').catch(() => null);

          if (price <= garment.maxPrice || price === 0) {
            options.push({
              name: name.trim(),
              price,
              url: url ? (url.startsWith('http') ? url : `https://shop.mango.com${url}`) : null,
              quantity: garment.quantity,
              size: this.preferences.usSize,
            });
          }
        } catch (_) {}
      }
    } catch (_) {}
    return options;
  }

  async addItemToCart(product) {
    if (!product.url) return;
    await this.page.goto(product.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.checkForCaptcha();
    await this.page.waitForTimeout(2000);

    const usWaist = parseInt(this.preferences.usSize, 10);
    const intSize = US_TO_INT[usWaist] || 'M';

    try {
      const sizeBtn = this.page.locator(`button:has-text("${intSize}"), [data-value="${intSize}"], li:has-text(" ${intSize} ")`).first();
      if (await sizeBtn.count() > 0) {
        await sizeBtn.click();
        await this.page.waitForTimeout(500);
      } else {
        await pauseForHuman(`Seleccioná la talla ${intSize} en Mango manualmente`);
      }

      const addBtn = this.page.locator('button:has-text("Add to bag"), button:has-text("Add to cart"), [class*="add-to-cart"]').first();
      if (await addBtn.count() > 0) {
        await addBtn.click();
        await this.page.waitForTimeout(2000);
        console.log(chalk.green(`  ✓ Agregado: ${product.name}`));
        this.addProductToResult({ ...product, size: intSize });
      } else {
        await pauseForHuman(`Agregá "${product.name}" al carrito de Mango manualmente`);
        this.addProductToResult({ ...product, size: intSize, addedManually: true });
      }
    } catch (err) {
      console.log(chalk.yellow(`  ⚠  Error al agregar: ${err.message}`));
    }
  }
}

Mango.BRAND_NAME = 'Mango';
Mango.BRAND_URL = 'https://shop.mango.com/us';

module.exports = Mango;
