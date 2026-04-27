'use strict';

const readline = require('readline');
const chalk = require('chalk');

async function pauseForHuman(reason) {
  console.log('\n' + chalk.bgYellow.black.bold(' ACCIÓN REQUERIDA '));
  console.log(chalk.yellow(`⚠  ${reason}`));
  console.log(chalk.cyan('   La ventana del navegador está bajo tu control.'));
  console.log(chalk.cyan('   Presioná ENTER en esta terminal cuando termines...\n'));

  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question('', () => {
      rl.close();
      console.log(chalk.green('   Retomando automatización...\n'));
      resolve();
    });
  });
}

module.exports = { pauseForHuman };
