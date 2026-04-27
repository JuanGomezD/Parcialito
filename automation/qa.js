'use strict';

const prompts = require('prompts');
const chalk = require('chalk');
const { convertLatamToUS } = require('./utils/size-converter');

const ALL_BRANDS = ['Uniqlo', 'Zara', 'Massimo Dutti', 'Mango', 'COS', 'Banana Republic', 'MUJI', 'J.Crew'];

async function askGarmentDetails(garmentName) {
  console.log(chalk.cyan(`\n  Prenda: ${chalk.bold(garmentName)}`));

  const details = await prompts([
    {
      type: 'text',
      name: 'color',
      message: `  Color(es) para ${garmentName}:`,
      initial: '',
    },
    {
      type: 'select',
      name: 'fit',
      message: `  Fit/corte:`,
      choices: [
        { title: 'Slim', value: 'slim' },
        { title: 'Regular', value: 'regular' },
        { title: 'Relaxed / Holgado', value: 'relaxed' },
        { title: 'Tapered', value: 'tapered' },
        { title: 'Wide-leg', value: 'wide-leg' },
        { title: 'Oversized', value: 'oversized' },
      ],
    },
    {
      type: 'select',
      name: 'occasion',
      message: `  Estilo / ocasión:`,
      choices: [
        { title: 'Casual', value: 'casual' },
        { title: 'Formal-casual (oficina y salir)', value: 'formal-casual' },
        { title: 'Formal', value: 'formal' },
        { title: 'Streetwear', value: 'streetwear' },
      ],
    },
    {
      type: 'text',
      name: 'material',
      message: `  Material preferido (ej: algodón, lino, lana, cualquiera):`,
      initial: 'cualquiera',
    },
    {
      type: 'number',
      name: 'maxPrice',
      message: `  Precio máximo por prenda (USD):`,
      initial: 100,
      min: 1,
    },
    {
      type: 'number',
      name: 'quantity',
      message: `  Cantidad de unidades:`,
      initial: 1,
      min: 1,
      max: 10,
    },
  ]);

  return { name: garmentName, ...details };
}

async function runQA() {
  console.log(chalk.bold.blue('\n╔══════════════════════════════════════════════════╗'));
  console.log(chalk.bold.blue('║   Shopping Cart Automation — Configuración        ║'));
  console.log(chalk.bold.blue('╚══════════════════════════════════════════════════╝\n'));

  let preferences;
  let confirmed = false;

  while (!confirmed) {
    preferences = {};

    // Step 1: Additional garments
    console.log(chalk.bold('\n── Paso 1: Prendas adicionales ──'));
    console.log(chalk.gray('  (Los chinos negros stretch ya están en la lista)\n'));

    const { garmentInput } = await prompts({
      type: 'text',
      name: 'garmentInput',
      message: '¿Qué prendas buscás además de los chinos negros? (separadas por coma, o Enter para saltar):',
      initial: '',
    });

    const garmentNames = garmentInput
      ? garmentInput.split(',').map(g => g.trim()).filter(Boolean)
      : [];

    preferences.additionalGarments = [];
    for (const name of garmentNames) {
      const details = await askGarmentDetails(name);
      preferences.additionalGarments.push(details);
    }

    // Step 2: Chinos quantity
    console.log(chalk.bold('\n── Paso 2: Chinos negros stretch ──'));
    const { chinosQuantity } = await prompts({
      type: 'number',
      name: 'chinosQuantity',
      message: '¿Cuántos pares de chinos negros querés?',
      initial: 1,
      min: 1,
      max: 10,
    });
    preferences.chinosQuantity = chinosQuantity || 1;

    // Step 3: Size
    console.log(chalk.bold('\n── Paso 3: Talla ──'));
    const { sizeSystem } = await prompts({
      type: 'select',
      name: 'sizeSystem',
      message: '¿Usás talla USA o LATAM (numérica)?',
      choices: [
        { title: 'USA (ej: 32x30, M, L)', value: 'US' },
        { title: 'LATAM numérica (ej: 40, 42, 44)', value: 'LATAM' },
      ],
    });

    if (sizeSystem === 'US') {
      const { usSize } = await prompts({
        type: 'text',
        name: 'usSize',
        message: 'Ingresá tu talla US (ej: 32x30 para pantalón, o M/L para remeras):',
        validate: v => v ? true : 'Ingresá una talla',
      });
      preferences.usSize = usSize;
      preferences.latinAmSize = null;
    } else {
      const { latamSize } = await prompts({
        type: 'number',
        name: 'latamSize',
        message: 'Ingresá tu talla LATAM (ej: 40, 42):',
        min: 34,
        max: 60,
      });
      const { waist, note } = convertLatamToUS(latamSize);
      console.log(chalk.cyan(`\n  Conversión: ${note}`));
      const { confirmSize } = await prompts({
        type: 'confirm',
        name: 'confirmSize',
        message: waist
          ? `¿Confirmar talla US ${waist}?`
          : '¿Querés ingresar la talla US manualmente?',
        initial: true,
      });

      if (!confirmSize || !waist) {
        const { manualSize } = await prompts({
          type: 'text',
          name: 'manualSize',
          message: 'Ingresá la talla US manualmente:',
        });
        preferences.usSize = manualSize;
      } else {
        preferences.usSize = waist;
      }
      preferences.latinAmSize = latamSize;
    }

    // Also ask for shirt/top size if they have non-pants items
    if (garmentNames.length > 0) {
      const { topSize } = await prompts({
        type: 'text',
        name: 'topSize',
        message: 'Talla para remeras/camisas (ej: S, M, L, XL o US chest size):',
        initial: 'M',
      });
      preferences.topSize = topSize;
    }

    // Step 4: Budget
    console.log(chalk.bold('\n── Paso 4: Presupuesto ──'));
    const { totalBudget } = await prompts({
      type: 'number',
      name: 'totalBudget',
      message: '¿Presupuesto total en USD?',
      initial: 500,
      min: 1,
    });
    preferences.totalBudget = totalBudget || 500;

    if (preferences.totalBudget < 100) {
      console.log(chalk.yellow('  ⚠  Presupuesto bajo — algunas marcas pueden estar fuera de rango.'));
    }

    // Step 5: Priority
    console.log(chalk.bold('\n── Paso 5: Prioridad ──'));
    const { priority } = await prompts({
      type: 'select',
      name: 'priority',
      message: '¿Qué priorizás?',
      choices: [
        { title: 'Cantidad — más prendas, mejor precio por unidad', value: 'quantity' },
        { title: 'Calidad — menos prendas pero mejor material/marca', value: 'quality' },
      ],
    });
    preferences.priority = priority || 'quality';

    // Step 6: Brands to avoid
    console.log(chalk.bold('\n── Paso 6: Marcas a evitar ──'));
    const { brandsToAvoid } = await prompts({
      type: 'multiselect',
      name: 'brandsToAvoid',
      message: 'Seleccioná marcas a EVITAR (espacio para marcar, Enter para confirmar):',
      choices: ALL_BRANDS.map(b => ({ title: b, value: b })),
      hint: '- Space to select, Enter to confirm. Leave empty to include all.',
    });
    preferences.brandsToAvoid = brandsToAvoid || [];

    // Summary
    printSummary(preferences);

    const { ok } = await prompts({
      type: 'confirm',
      name: 'ok',
      message: '¿Confirmás estas preferencias y procedemos?',
      initial: true,
    });

    confirmed = ok !== false;
    if (!confirmed) {
      console.log(chalk.yellow('\n  Reiniciando configuración...\n'));
    }
  }

  return preferences;
}

function printSummary(prefs) {
  console.log('\n' + chalk.bold.green('╔══════════════════════════════════════════════════╗'));
  console.log(chalk.bold.green('║              RESUMEN DE PREFERENCIAS              ║'));
  console.log(chalk.bold.green('╚══════════════════════════════════════════════════╝'));

  console.log(chalk.white(`\n  Chinos negros stretch (slim/tapered, 2%+ elastano):`));
  console.log(chalk.gray(`    Cantidad: ${prefs.chinosQuantity}`));

  if (prefs.additionalGarments && prefs.additionalGarments.length > 0) {
    console.log(chalk.white(`\n  Prendas adicionales:`));
    prefs.additionalGarments.forEach(g => {
      console.log(chalk.gray(`    • ${g.name} — ${g.color}, ${g.fit}, ${g.occasion}, max $${g.maxPrice} × ${g.quantity}`));
    });
  }

  console.log(chalk.white(`\n  Talla US:         ${prefs.usSize}`));
  if (prefs.topSize) console.log(chalk.white(`  Talla remeras:    ${prefs.topSize}`));
  console.log(chalk.white(`  Presupuesto:      $${prefs.totalBudget} USD`));
  console.log(chalk.white(`  Prioridad:        ${prefs.priority === 'quality' ? 'Calidad' : 'Cantidad'}`));

  if (prefs.brandsToAvoid && prefs.brandsToAvoid.length > 0) {
    console.log(chalk.white(`  Marcas a evitar:  ${prefs.brandsToAvoid.join(', ')}`));
  } else {
    console.log(chalk.white(`  Marcas a evitar:  Ninguna`));
  }
  console.log('');
}

module.exports = { runQA };
