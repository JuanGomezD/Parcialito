'use strict';

const chalk = require('chalk');
const BaseBrand = require('./base-brand');
const { pauseForHuman } = require('../utils/pause');

class BananaRepublic extends BaseBrand {
  async run() {
    await this.openPage();
    console.log(chalk.blue(`\n🛒 BANANA REPUBLIC`));

    try {
      await this.page.goto('https://bananarepublic.gap.com', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.checkForCaptcha();

      // Dismiss email popup
      await this.page.locator('button[aria-label="close"], [class*="modal-close"], button:has-text("No thanks")').first().click({ timeout: 3000 }).catch(() => {});
      await this.page.waitForTimeout(1000);

      const garments = this.buildGarmentList();
      for (const garment of garments) {
        await this.processGarment(garment);
      }

      await this.page.goto('https://bananarepublic.gap.com/web/cart', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.screenshot('cart');
      this.result.cartUrl = 'https://bananarepublic.gap.com/web/cart';

    } catch (err) {
      console.log(chalk.red(`  ✗ Error en Banana Republic: ${err.message}`));
      this.result.status = 'failed';
      this.result.error = err.message;
      await this.screenshot('error').catch(() => {});
    }

    return this.buildResult();
  }

  buildGarmentList() {
    const list = [{
      searchQuery: 'black stretch chino pants',
      name: 'Chinos negros stretch',
      quantity: this.preferences.chinosQuantity,
      maxPrice: 100,
    }];
    for (const g of (this.preferences.additionalGarments || [])) {
      list.push({ searchQuery: `${g.color} ${g.name}`, name: g.name, quantity: g.quantity, maxPrice: g.maxPrice });
    }
    return list;
  }

  async processGarment(garment) {
    console.log(chalk.gray(`  Buscando: ${garment.name}...`));
    try {
      const searchUrl = `https://bananarepublic.gap.com/web/search?searchTerms=${encodeURIComponent(garment.searchQuery)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.checkForCaptcha();
      await this.page.waitForTimeout(3000);

      const products = await this.collectProductOptions(garment);
      if (products.length === 0) {
        console.log(chalk.yellow(`  ⚠  Sin resultados en Banana Republic para "${garment.name}"`));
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
      await this.page.waitForSelector('[class*="product"], [data-pid]', { timeout: 8000 });
      await this.screenshot(`${garment.name.replace(/\s+/g, '-')}-search`);

      const tiles = await this.page.locator('[class*="productTile"], [class*="product-tile"], [data-pid]').all();
      const max = Math.min(tiles.length, 3);

      for (let i = 0; i < max; i++) {
        try {
          const tile = tiles[i];
          const name = await tile.locator('[class*="product-name"], [class*="productName"], h3').first().innerText({ timeout: 3000 }).catch(() => 'Producto');
          const priceText = await tile.locator('[class*="price"], [class*="Price"]').first().innerText({ timeout: 3000 }).catch(() => '0');
          const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
          const url = await tile.locator('a').first().getAttribute('href').catch(() => null);

          if (price <= garment.maxPrice || price === 0) {
            options.push({
              name: name.trim(),
              price,
              url: url ? (url.startsWith('http') ? url : `https://bananarepublic.gap.com${url}`) : null,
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

    // BR uses US waist/length directly — best for us
    const parts = this.preferences.usSize.toLowerCase().split('x');
    const waist = parts[0].trim();
    const length = parts[1] ? parts[1].trim() : '30';

    try {
      // Select waist
      const waistBtn = this.page.locator(`[data-waist="${waist}"], button:has-text("${waist}"), [aria-label*="Waist ${waist}"]`).first();
      if (await waistBtn.count() > 0) {
        await waistBtn.click();
        await this.page.waitForTimeout(500);
      }

      // Select length
      const lengthBtn = this.page.locator(`[data-length="${length}"], button:has-text("${length}"), [aria-label*="Length ${length}"]`).first();
      if (await lengthBtn.count() > 0) {
        await lengthBtn.click();
        await this.page.waitForTimeout(500);
      }

      if ((await waistBtn.count() === 0) && (await lengthBtn.count() === 0)) {
        await pauseForHuman(`Seleccioná la talla ${this.preferences.usSize} en Banana Republic manualmente`);
      }

      const addBtn = this.page.locator('button:has-text("Add to Bag"), button:has-text("Add to Cart"), [data-test="add-to-bag"]').first();
      if (await addBtn.count() > 0) {
        await addBtn.click();
        await this.page.waitForTimeout(2000);
        console.log(chalk.green(`  ✓ Agregado: ${product.name}`));
        this.addProductToResult({ ...product, size: this.preferences.usSize });
      } else {
        await pauseForHuman(`Agregá "${product.name}" al carrito de Banana Republic manualmente`);
        this.addProductToResult({ ...product, addedManually: true });
      }
    } catch (err) {
      console.log(chalk.yellow(`  ⚠  Error al agregar: ${err.message}`));
    }
  }
}

BananaRepublic.BRAND_NAME = 'Banana Republic';
BananaRepublic.BRAND_URL = 'https://bananarepublic.gap.com';

module.exports = BananaRepublic;
