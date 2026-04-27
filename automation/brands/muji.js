'use strict';

const chalk = require('chalk');
const BaseBrand = require('./base-brand');
const { pauseForHuman } = require('../utils/pause');
const { convertUSWaistToAlpha } = require('../utils/size-converter');

class MUJI extends BaseBrand {
  async run() {
    await this.openPage();
    console.log(chalk.blue(`\n🛒 MUJI US`));
    console.log(chalk.gray(`  Nota: MUJI US tiene selección limitada de pantalones. Puede no haber chinos con elastano.`));

    try {
      await this.page.goto('https://www.muji.us/', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.checkForCaptcha();

      const garments = this.buildGarmentList();
      for (const garment of garments) {
        await this.processGarment(garment);
      }

      await this.page.goto('https://www.muji.us/cart', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.screenshot('cart');
      this.result.cartUrl = 'https://www.muji.us/cart';

    } catch (err) {
      console.log(chalk.red(`  ✗ Error en MUJI: ${err.message}`));
      this.result.status = 'failed';
      this.result.error = err.message;
      await this.screenshot('error').catch(() => {});
    }

    return this.buildResult();
  }

  buildGarmentList() {
    const list = [{
      searchQuery: 'black trousers stretch',
      name: 'Chinos negros stretch',
      quantity: this.preferences.chinosQuantity,
      maxPrice: 70,
    }];
    for (const g of (this.preferences.additionalGarments || [])) {
      list.push({ searchQuery: `${g.color} ${g.name}`, name: g.name, quantity: g.quantity, maxPrice: g.maxPrice });
    }
    return list;
  }

  async processGarment(garment) {
    console.log(chalk.gray(`  Buscando: ${garment.name}...`));
    try {
      // MUJI uses Shopify — standard search
      const searchUrl = `https://www.muji.us/search?q=${encodeURIComponent(garment.searchQuery)}&type=product`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.checkForCaptcha();
      await this.page.waitForTimeout(3000);

      const products = await this.collectProductOptions(garment);
      if (products.length === 0) {
        console.log(chalk.yellow(`  ⚠  Sin resultados en MUJI para "${garment.name}"`));
        this.result.status = 'partial';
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
      await this.page.waitForSelector('.product-item, .grid__item, [class*="product"]', { timeout: 8000 });
      await this.screenshot(`${garment.name.replace(/\s+/g, '-')}-search`);

      const tiles = await this.page.locator('.product-item, .grid__item').all();
      const max = Math.min(tiles.length, 3);

      for (let i = 0; i < max; i++) {
        try {
          const tile = tiles[i];
          const name = await tile.locator('.product-item__title, h3, .product-title').first().innerText({ timeout: 3000 }).catch(() => 'Producto');
          const priceText = await tile.locator('.price, [class*="price"]').first().innerText({ timeout: 3000 }).catch(() => '0');
          const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
          const url = await tile.locator('a').first().getAttribute('href').catch(() => null);

          if (price <= garment.maxPrice || price === 0) {
            options.push({
              name: name.trim(),
              price,
              url: url ? (url.startsWith('http') ? url : `https://www.muji.us${url}`) : null,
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

    // MUJI uses S/M/L/XL
    const usWaist = parseInt(this.preferences.usSize, 10);
    const alphaSize = convertUSWaistToAlpha(usWaist);

    try {
      // Shopify variant selector
      const sizeSelect = this.page.locator(`select[name="id"] option:has-text("${alphaSize}"), label:has-text("${alphaSize}")`).first();
      if (await sizeSelect.count() > 0) {
        // For select element
        const selectEl = this.page.locator('select[name="id"]').first();
        if (await selectEl.count() > 0) {
          await selectEl.selectOption({ label: alphaSize });
        } else {
          await sizeSelect.click();
        }
        await this.page.waitForTimeout(500);
      } else {
        await pauseForHuman(`Seleccioná la talla ${alphaSize} en MUJI manualmente`);
      }

      const addBtn = this.page.locator('button[name="add"], button:has-text("Add to cart"), [data-testid="add-to-cart"]').first();
      if (await addBtn.count() > 0) {
        await addBtn.click();
        await this.page.waitForTimeout(2000);
        console.log(chalk.green(`  ✓ Agregado: ${product.name}`));
        this.addProductToResult({ ...product, size: alphaSize });
      } else {
        await pauseForHuman(`Agregá "${product.name}" al carrito de MUJI manualmente`);
        this.addProductToResult({ ...product, size: alphaSize, addedManually: true });
      }
    } catch (err) {
      console.log(chalk.yellow(`  ⚠  Error al agregar: ${err.message}`));
    }
  }
}

MUJI.BRAND_NAME = 'MUJI';
MUJI.BRAND_URL = 'https://www.muji.us/';

module.exports = MUJI;
