'use strict';

const chalk = require('chalk');
const BaseBrand = require('./base-brand');

class Uniqlo extends BaseBrand {
  async run() {
    await this.openPage();
    console.log(chalk.blue(`\n🛒 UNIQLO US`));

    try {
      await this.navigate('https://www.uniqlo.com/us/en/');
      await this.page.waitForTimeout(2000);

      const garments = this.buildGarmentList();

      for (const garment of garments) {
        await this.processGarment(garment);
      }

      // Navigate to cart
      await this.navigate('https://www.uniqlo.com/us/en/cart');
      await this.page.waitForTimeout(2000);
      await this.screenshot('cart');
      this.result.cartUrl = 'https://www.uniqlo.com/us/en/cart';

    } catch (err) {
      console.log(chalk.red(`  ✗ Error en Uniqlo: ${err.message}`));
      this.result.status = 'failed';
      this.result.error = err.message;
      await this.screenshot('error').catch(() => {});
    }

    return this.buildResult();
  }

  buildGarmentList() {
    const list = [{
      searchQuery: 'black stretch chino pants slim',
      name: 'Chinos negros stretch',
      color: 'black',
      fit: 'slim',
      quantity: this.preferences.chinosQuantity,
      maxPrice: 80,
    }];

    for (const g of (this.preferences.additionalGarments || [])) {
      list.push({
        searchQuery: `${g.color} ${g.name} ${g.fit}`,
        name: g.name,
        color: g.color,
        fit: g.fit,
        quantity: g.quantity,
        maxPrice: g.maxPrice,
      });
    }

    return list;
  }

  async processGarment(garment) {
    console.log(chalk.gray(`  Buscando: ${garment.name}...`));

    try {
      // Use Uniqlo search
      const searchUrl = `https://www.uniqlo.com/us/en/search?q=${encodeURIComponent(garment.searchQuery)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.checkForCaptcha();
      await this.page.waitForTimeout(3000);

      // Collect product tiles
      const products = await this.collectProductOptions(garment);

      if (products.length === 0) {
        console.log(chalk.yellow(`  ⚠  Sin resultados para "${garment.name}" en Uniqlo`));
        return;
      }

      const chosen = await this.askUserChoice(products);
      if (!chosen) return;

      for (const product of chosen) {
        await this.addItemToCart(product, garment);
      }

    } catch (err) {
      console.log(chalk.yellow(`  ⚠  No se pudo procesar ${garment.name}: ${err.message}`));
    }
  }

  async collectProductOptions(garment) {
    const options = [];
    try {
      // Wait for product grid
      await this.page.waitForSelector('[class*="ProductTile"], [class*="product-tile"], .l-gutter', { timeout: 10000 });
      await this.screenshot(`${garment.name.replace(/\s+/g, '-')}-search`);

      const tiles = await this.page.locator('[class*="ProductTile"], [class*="productTile"]').all();
      const max = Math.min(tiles.length, 3);

      for (let i = 0; i < max; i++) {
        try {
          const tile = tiles[i];
          const name = await tile.locator('[class*="name"], [class*="title"], h3').first().innerText({ timeout: 3000 }).catch(() => 'Producto');
          const priceText = await tile.locator('[class*="price"], [class*="Price"]').first().innerText({ timeout: 3000 }).catch(() => '0');
          const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
          const url = await tile.locator('a').first().getAttribute('href').catch(() => null);

          if (price <= garment.maxPrice) {
            options.push({
              name: name.trim(),
              price,
              url: url ? (url.startsWith('http') ? url : `https://www.uniqlo.com${url}`) : null,
              quantity: garment.quantity,
              color: garment.color,
              size: this.preferences.usSize,
            });
          }
        } catch (_) {}
      }
    } catch (_) {
      console.log(chalk.gray(`  (No se encontró grid de productos)`));
    }
    return options;
  }

  async addItemToCart(product, garment) {
    if (!product.url) return;

    console.log(chalk.gray(`  Abriendo producto: ${product.name}`));
    await this.page.goto(product.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.checkForCaptcha();
    await this.page.waitForTimeout(2000);

    // Select size
    const waist = this.preferences.usSize.split('x')[0].split('X')[0].trim();
    const inseam = this.preferences.usSize.includes('x') ? this.preferences.usSize.split('x')[1].trim() : null;

    try {
      // Try clicking waist size button
      const waistBtn = this.page.locator(`[aria-label*="${waist}"], button:has-text("${waist}")`).first();
      if (await waistBtn.count() > 0) {
        await waistBtn.click();
        await this.page.waitForTimeout(500);
      }

      if (inseam) {
        const inseamBtn = this.page.locator(`[aria-label*="${inseam}"], button:has-text("${inseam}")`).first();
        if (await inseamBtn.count() > 0) {
          await inseamBtn.click();
          await this.page.waitForTimeout(500);
        }
      }
    } catch (_) {
      console.log(chalk.yellow(`  ⚠  No se pudo seleccionar talla automáticamente — intervenír manualmente`));
      await this.screenshot('size-selection');
      await this.pauseIfNeeded();
    }

    // Click Add to Cart
    try {
      const addBtn = this.page.locator('button:has-text("Add to Cart"), button:has-text("Add to Bag"), [data-test="add-to-cart"]').first();
      if (await addBtn.count() > 0) {
        await addBtn.click();
        await this.page.waitForTimeout(2000);
        console.log(chalk.green(`  ✓ Agregado: ${product.name}`));
        this.addProductToResult({ ...product, size: this.preferences.usSize });
      } else {
        console.log(chalk.yellow(`  ⚠  No se encontró botón "Add to Cart" para ${product.name}`));
      }
    } catch (err) {
      console.log(chalk.yellow(`  ⚠  Error al agregar: ${err.message}`));
    }
  }

  async pauseIfNeeded() {
    const { pauseForHuman } = require('../utils/pause');
    await pauseForHuman('Se necesita intervención manual para seleccionar talla/color');
  }
}

Uniqlo.BRAND_NAME = 'Uniqlo';
Uniqlo.BRAND_URL = 'https://www.uniqlo.com/us/en/';

module.exports = Uniqlo;
