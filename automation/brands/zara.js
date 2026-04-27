'use strict';

const chalk = require('chalk');
const BaseBrand = require('./base-brand');
const { pauseForHuman } = require('../utils/pause');

class Zara extends BaseBrand {
  async run() {
    await this.openPage();
    console.log(chalk.blue(`\n🛒 ZARA US`));
    console.log(chalk.yellow(`  ⚠  Zara tiene protección anti-bot fuerte. Es posible que requiera intervención manual.`));

    try {
      await this.page.goto('https://www.zara.com/us/', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(4000);

      // Zara-specific: check if content loaded or if we're blocked
      const hasContent = await this.page.locator('[class*="header"], nav, [class*="layout"]').count().catch(() => 0);
      if (hasContent === 0) {
        await pauseForHuman('Zara puede estar bloqueando el acceso automático. Revisá si cargó la web normalmente y presioná Enter para continuar.');
      }

      await this.checkForCaptcha();

      const garments = this.buildGarmentList();
      for (const garment of garments) {
        await this.processGarment(garment);
      }

      // Navigate to cart
      await this.page.goto('https://www.zara.com/us/en/cart', { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(2000);
      await this.screenshot('cart');
      this.result.cartUrl = 'https://www.zara.com/us/en/cart';

    } catch (err) {
      console.log(chalk.red(`  ✗ Error en Zara: ${err.message}`));
      this.result.status = 'failed';
      this.result.error = err.message;
      await this.screenshot('error').catch(() => {});
    }

    return this.buildResult();
  }

  buildGarmentList() {
    const list = [{
      searchQuery: 'chino negro slim',
      name: 'Chinos negros stretch',
      color: 'BLACK',
      fit: 'slim',
      quantity: this.preferences.chinosQuantity,
      maxPrice: 90,
    }];

    for (const g of (this.preferences.additionalGarments || [])) {
      list.push({
        searchQuery: `${g.color} ${g.name}`,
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
      const searchUrl = `https://www.zara.com/us/en/search?searchTerm=${encodeURIComponent(garment.searchQuery)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.checkForCaptcha();
      await this.page.waitForTimeout(4000);

      // Detect if Zara blocked us (blank page or spinner that never resolves)
      const gridLoaded = await this.page.locator('[class*="product-grid"], [class*="products-list"], li[class*="product"]').count()
        .then(c => c > 0)
        .catch(() => false);

      if (!gridLoaded) {
        await this.screenshot('zara-possible-block');
        await pauseForHuman(
          `Zara no cargó el grid de productos para "${garment.name}".\n` +
          '  Revisá si hay CAPTCHA, si estás bloqueado, o navegá manualmente a los chinos negros.\n' +
          '  Cuando estés en la página de un producto, presioná Enter.'
        );
        // After manual navigation, try to collect from current page
        await this.manualCartAdd(garment);
        return;
      }

      await this.screenshot(`${garment.name.replace(/\s+/g, '-')}-search`);

      const products = await this.collectProductOptions(garment);
      if (products.length === 0) {
        console.log(chalk.yellow(`  ⚠  Sin resultados para "${garment.name}" en Zara`));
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
      const tiles = await this.page.locator('li[class*="product"], [class*="product-grid-product"]').all();
      const max = Math.min(tiles.length, 3);

      for (let i = 0; i < max; i++) {
        try {
          const tile = tiles[i];
          const name = await tile.locator('[class*="name"], [class*="product-name"], h2, h3').first().innerText({ timeout: 3000 }).catch(() => 'Producto');
          const priceText = await tile.locator('[class*="price"], [class*="money"]').first().innerText({ timeout: 3000 }).catch(() => '0');
          const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
          const url = await tile.locator('a').first().getAttribute('href').catch(() => null);

          if (price <= garment.maxPrice) {
            options.push({
              name: name.trim(),
              price,
              url: url ? (url.startsWith('http') ? url : `https://www.zara.com${url}`) : null,
              quantity: garment.quantity,
              color: garment.color,
              size: this.preferences.usSize,
            });
          }
        } catch (_) {}
      }
    } catch (_) {}
    return options;
  }

  async addItemToCart(product, garment) {
    if (!product.url) return;

    await this.page.goto(product.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.checkForCaptcha();
    await this.page.waitForTimeout(3000);

    // Zara uses EU sizes; convert US waist to EU
    const { convertEUToUS } = require('../utils/size-converter');
    const usWaist = parseInt(this.preferences.usSize, 10);
    // Reverse lookup: find EU size that maps to this US waist
    const euSizeMap = { 28: '44', 30: '46', 32: '48', 34: '50', 36: '52', 38: '54' };
    const euSize = euSizeMap[usWaist] || '48';

    try {
      const sizeBtn = this.page.locator(`[class*="size"] button:has-text("${euSize}"), li:has-text("${euSize}")`).first();
      if (await sizeBtn.count() > 0) {
        await sizeBtn.click();
        await this.page.waitForTimeout(500);
      } else {
        await this.screenshot('size-not-found');
        await pauseForHuman(`Seleccioná la talla ${euSize} (EU) en Zara manualmente`);
      }

      const addBtn = this.page.locator('button[class*="add-to-cart"], button:has-text("Add"), button[class*="AddToBag"]').first();
      if (await addBtn.count() > 0) {
        await addBtn.click();
        await this.page.waitForTimeout(2000);
        console.log(chalk.green(`  ✓ Agregado: ${product.name}`));
        this.addProductToResult({ ...product, size: `EU ${euSize} (US ${usWaist})` });
      } else {
        await pauseForHuman(`Agregá "${product.name}" al carrito de Zara manualmente`);
        this.addProductToResult({ ...product, size: `EU ${euSize}`, addedManually: true });
      }
    } catch (err) {
      console.log(chalk.yellow(`  ⚠  Error al agregar en Zara: ${err.message}`));
    }
  }

  async manualCartAdd(garment) {
    await pauseForHuman(
      `Por favor navegá a un producto de ${garment.name} en Zara, seleccioná la talla y agregalo al carrito.\n` +
      '  Presioná Enter cuando lo hayas agregado (o si querés saltear esta prenda).'
    );
  }
}

Zara.BRAND_NAME = 'Zara';
Zara.BRAND_URL = 'https://www.zara.com/us/';

module.exports = Zara;
