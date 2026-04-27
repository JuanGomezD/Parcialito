'use strict';

const chalk = require('chalk');
const BaseBrand = require('./base-brand');
const { pauseForHuman } = require('../utils/pause');

// EU waist → US waist reverse mapping
const EU_TO_US = { 44: '28', 46: '30', 48: '32', 50: '34', 52: '36', 54: '38' };
const US_TO_EU = Object.fromEntries(Object.entries(EU_TO_US).map(([eu, us]) => [us, eu]));

class MassimoDutti extends BaseBrand {
  async run() {
    await this.openPage();
    console.log(chalk.blue(`\n🛒 MASSIMO DUTTI US`));

    try {
      await this.page.goto('https://www.massimodutti.com/us/', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.checkForCaptcha();

      // Dismiss cookie banner if present
      await this.page.locator('button[id*="cookie"], button:has-text("Accept"), button:has-text("Aceptar")').first().click({ timeout: 3000 }).catch(() => {});
      await this.page.waitForTimeout(1000);

      const garments = this.buildGarmentList();
      for (const garment of garments) {
        await this.processGarment(garment);
      }

      await this.page.goto('https://www.massimodutti.com/us/cart', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.screenshot('cart');
      this.result.cartUrl = 'https://www.massimodutti.com/us/cart';

    } catch (err) {
      console.log(chalk.red(`  ✗ Error en Massimo Dutti: ${err.message}`));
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
      maxPrice: 120,
    }];
    for (const g of (this.preferences.additionalGarments || [])) {
      list.push({ searchQuery: `${g.color} ${g.name}`, name: g.name, quantity: g.quantity, maxPrice: g.maxPrice });
    }
    return list;
  }

  async processGarment(garment) {
    console.log(chalk.gray(`  Buscando: ${garment.name}...`));
    try {
      const searchUrl = `https://www.massimodutti.com/us/search?searchTerm=${encodeURIComponent(garment.searchQuery)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.checkForCaptcha();
      await this.page.waitForTimeout(3000);

      const products = await this.collectProductOptions(garment);
      if (products.length === 0) {
        console.log(chalk.yellow(`  ⚠  Sin resultados para "${garment.name}" en Massimo Dutti`));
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
      await this.page.waitForSelector('[class*="product"], [class*="item-product"]', { timeout: 8000 });
      await this.screenshot(`${garment.name.replace(/\s+/g, '-')}-search`);

      const tiles = await this.page.locator('[class*="product-item"], [class*="grid-item"]').all();
      const max = Math.min(tiles.length, 3);

      for (let i = 0; i < max; i++) {
        try {
          const tile = tiles[i];
          const name = await tile.locator('[class*="name"], h3, h2').first().innerText({ timeout: 3000 }).catch(() => 'Producto');
          const priceText = await tile.locator('[class*="price"]').first().innerText({ timeout: 3000 }).catch(() => '0');
          const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
          const url = await tile.locator('a').first().getAttribute('href').catch(() => null);

          if (price <= garment.maxPrice || price === 0) {
            options.push({
              name: name.trim(),
              price,
              url: url ? (url.startsWith('http') ? url : `https://www.massimodutti.com${url}`) : null,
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

    const usWaist = this.preferences.usSize.split('x')[0].trim();
    const euSize = US_TO_EU[usWaist] || '48';

    try {
      // Try EU size selector
      const sizeBtn = this.page.locator(`[data-size="${euSize}"], button:has-text("${euSize}"), li:has-text(" ${euSize} ")`).first();
      if (await sizeBtn.count() > 0) {
        await sizeBtn.click();
        await this.page.waitForTimeout(500);
      } else {
        await pauseForHuman(`Seleccioná la talla (EU ${euSize}) en Massimo Dutti manualmente`);
      }

      const addBtn = this.page.locator('button:has-text("Add to bag"), button:has-text("Add to cart"), [class*="add-to-bag"]').first();
      if (await addBtn.count() > 0) {
        await addBtn.click();
        await this.page.waitForTimeout(2000);
        console.log(chalk.green(`  ✓ Agregado: ${product.name}`));
        this.addProductToResult({ ...product, size: `EU ${euSize}` });
      } else {
        await pauseForHuman(`Agregá "${product.name}" al carrito de Massimo Dutti manualmente`);
        this.addProductToResult({ ...product, size: `EU ${euSize}`, addedManually: true });
      }
    } catch (err) {
      console.log(chalk.yellow(`  ⚠  Error al agregar: ${err.message}`));
    }
  }
}

MassimoDutti.BRAND_NAME = 'Massimo Dutti';
MassimoDutti.BRAND_URL = 'https://www.massimodutti.com/us/';

module.exports = MassimoDutti;
