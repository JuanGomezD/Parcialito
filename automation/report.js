'use strict';

const fs = require('fs');
const path = require('path');

const REPORT_PATH = path.join(__dirname, '../carritos/carritos.md');

// SoHo NY physical store presence (manually curated info)
const SOHO_STORES = {
  'Uniqlo': { has: true, address: '546 Broadway, New York, NY 10012' },
  'Zara': { has: true, address: '580 Broadway, New York, NY 10012' },
  'Massimo Dutti': { has: true, address: '520 Broadway, New York, NY 10012' },
  'Mango': { has: true, address: '225 W Broadway, New York, NY 10013' },
  'COS': { has: true, address: '160 Wooster St, New York, NY 10012' },
  'Banana Republic': { has: true, address: 'Multiple SoHo locations' },
  'MUJI': { has: true, address: '455 Broadway, New York, NY 10013' },
  'J.Crew': { has: true, address: 'Multiple NYC locations' },
};

async function generateReport(results) {
  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });

  const now = new Date();
  const dateStr = now.toLocaleString('es-AR', { timeZone: 'America/New_York' });

  const successResults = results.filter(r => r.status !== 'failed' && r.products.length > 0);
  const grandTotal = successResults.reduce((sum, r) => sum + r.subtotal, 0);

  let md = `# 🛒 Shopping Cart Report\n`;
  md += `**Generado:** ${dateStr} (hora NY)\n\n`;
  md += `> ⚠️  **NO hacer checkout ni pagos** — estos carritos son solo para revisión.\n\n`;
  md += `---\n\n`;

  // Grand total
  md += `## 💰 Total General\n`;
  md += `**$${grandTotal.toFixed(2)} USD** en ${successResults.length} marca(s)\n\n`;
  md += `---\n\n`;

  // Comparison table
  md += `## 📊 Tabla Comparativa\n\n`;
  md += `| Marca | # Productos | Subtotal | Tienda física SoHo | Link Carrito | Estado |\n`;
  md += `|-------|------------|---------|-------------------|--------------|--------|\n`;

  for (const result of results) {
    const soho = SOHO_STORES[result.brand];
    const sohoText = soho ? `✅ ${soho.address}` : '❓';
    const cartLink = result.cartUrl ? `[Abrir carrito](${result.cartUrl})` : '—';
    const statusEmoji = result.status === 'success' ? '✅' : result.status === 'partial' ? '⚠️' : '❌';

    md += `| ${result.brand} | ${result.products.length} | $${result.subtotal.toFixed(2)} | ${sohoText} | ${cartLink} | ${statusEmoji} |\n`;
  }

  md += `\n---\n\n`;

  // Brand details
  md += `## 📦 Detalle por Marca\n\n`;

  for (const result of results) {
    md += `### ${result.brand}\n`;
    md += `**URL:** ${result.url}\n`;

    if (result.status === 'failed') {
      md += `**Estado:** ❌ Falló — ${result.error || 'Error desconocido'}\n\n`;
      if (result.products.length === 0) {
        md += `> Si hay productos de interés en ${result.brand}, buscalos manualmente.\n\n`;
      }
    } else if (result.products.length === 0) {
      md += `**Estado:** ⚠️ Sin productos agregados\n\n`;
    } else {
      md += `**Estado:** ${result.status === 'success' ? '✅ OK' : '⚠️ Parcial'}\n\n`;

      md += `#### Productos en carrito:\n\n`;
      for (const p of result.products) {
        const manual = p.addedManually ? ' *(agregado manualmente)*' : '';
        md += `- **${p.name}**${manual}\n`;
        md += `  - Talla: ${p.size || '—'}\n`;
        md += `  - Color: ${p.color || '—'}\n`;
        md += `  - Precio: $${p.price ? p.price.toFixed(2) : '0.00'}\n`;
        md += `  - Cantidad: ${p.quantity || 1}\n`;
        if (p.url) md += `  - URL: ${p.url}\n`;
        md += '\n';
      }

      md += `**Subtotal:** $${result.subtotal.toFixed(2)}\n`;
    }

    if (result.cartUrl) {
      md += `**Carrito:** ${result.cartUrl}\n`;
      md += `**Checkout:** ${result.cartUrl.replace('/cart', '/checkout')} *(NO completar)*\n`;
    }

    if (result.screenshotPaths && result.screenshotPaths.length > 0) {
      md += `\n**Screenshots guardados:**\n`;
      for (const sp of result.screenshotPaths) {
        md += `- \`${path.basename(sp)}\`\n`;
      }
    }

    md += `\n---\n\n`;
  }

  // Footer
  md += `## 📸 Screenshots\n\n`;
  md += `Todos los screenshots están en la carpeta \`/carritos/\`.\n\n`;
  md += `| Archivo | Descripción |\n`;
  md += `|---------|-------------|\n`;

  for (const result of results) {
    for (const sp of (result.screenshotPaths || [])) {
      const fname = path.basename(sp);
      const desc = fname.includes('cart') ? `Carrito final de ${result.brand}` :
                   fname.includes('opciones') ? `Opciones de producto en ${result.brand}` :
                   fname.includes('error') ? `Error en ${result.brand}` :
                   `Screenshot de ${result.brand}`;
      md += `| \`${fname}\` | ${desc} |\n`;
    }
  }

  md += `\n---\n`;
  md += `*Generado automáticamente por el script de automatización de carritos*\n`;

  fs.writeFileSync(REPORT_PATH, md, 'utf-8');
  console.log(`\n📄 Reporte guardado en: ${REPORT_PATH}`);
}

module.exports = { generateReport };
