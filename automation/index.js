'use strict';

const chalk = require('chalk');
const { runQA } = require('./qa');
const { runBrands } = require('./orchestrator');
const { generateReport } = require('./report');

async function main() {
  console.clear();
  console.log(chalk.bold.magenta('╔════════════════════════════════════════════════════╗'));
  console.log(chalk.bold.magenta('║       🛍  Shopping Cart Automation — NY Edition    ║'));
  console.log(chalk.bold.magenta('║   Uniqlo · Zara · MD · Mango · COS · BR · MUJI · JCrew   ║'));
  console.log(chalk.bold.magenta('╚════════════════════════════════════════════════════╝'));
  console.log(chalk.gray('\n  Esto NO hace checkout ni pagos.'));
  console.log(chalk.gray('  Solo arma los carritos para que tus padres los revisen.\n'));

  // Phase 1 — Interactive Q&A
  const preferences = await runQA();

  console.log(chalk.bold.cyan('\n═══════════════════════════════════════════════════════'));
  console.log(chalk.bold.cyan('  Fase 2: Abriendo navegador y armando carritos...'));
  console.log(chalk.bold.cyan('═══════════════════════════════════════════════════════\n'));
  console.log(chalk.gray('  El navegador se abrirá en modo VISIBLE.'));
  console.log(chalk.gray('  Cuando se necesite intervención manual verás un aviso aquí.\n'));

  // Phase 2 — Browser automation
  const results = await runBrands(preferences);

  // Phase 3 — Report
  console.log(chalk.bold.cyan('\n═══════════════════════════════════════════════════════'));
  console.log(chalk.bold.cyan('  Fase 3: Generando reporte...'));
  console.log(chalk.bold.cyan('═══════════════════════════════════════════════════════\n'));
  await generateReport(results);

  // Summary
  const successful = results.filter(r => r.products.length > 0);
  const total = successful.reduce((sum, r) => sum + r.subtotal, 0);

  console.log('\n' + chalk.bold.green('╔════════════════════════════════════════════════════╗'));
  console.log(chalk.bold.green('║              ✅ CARRITOS LISTOS                     ║'));
  console.log(chalk.bold.green('╚════════════════════════════════════════════════════╝'));
  console.log(chalk.white(`\n  Marcas con carrito: ${successful.length}/${results.length}`));
  console.log(chalk.white(`  Total estimado:     $${total.toFixed(2)} USD`));
  console.log(chalk.white(`  Reporte:            carritos/carritos.md`));
  console.log(chalk.white(`  Screenshots:        carritos/*.png\n`));

  console.log(chalk.yellow('  Todas las pestañas del navegador están abiertas en los carritos.'));
  console.log(chalk.yellow('  Pasá al navegador para revisar y hacer checkout.'));
  console.log(chalk.yellow('  Presioná Ctrl+C en esta terminal para cerrar el navegador.\n'));

  // Keep Node.js alive so Playwright browser stays open
  await new Promise(() => {});
}

main().catch((err) => {
  console.error(chalk.red('\n✗ Error fatal:'), err.message);
  process.exit(1);
});
