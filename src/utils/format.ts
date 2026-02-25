import chalk from 'chalk';
import type { CheckStatus, RiskLevel } from '../types.js';

export function box(width = 50): string {
  return '═'.repeat(width);
}

export function statusIcon(status: CheckStatus): string {
  switch (status) {
    case 'good':    return chalk.green('✅');
    case 'warning': return chalk.yellow('⚠️ ');
    case 'bad':     return chalk.red('❌');
  }
}

export function riskColor(level: RiskLevel): chalk.Chalk {
  switch (level) {
    case 'LOW':      return chalk.green.bold;
    case 'MEDIUM':   return chalk.yellow.bold;
    case 'HIGH':     return chalk.red.bold;
    case 'CRITICAL': return chalk.bgRed.white.bold;
  }
}

export function printHeader(title: string): void {
  console.log('\n' + chalk.bold(title));
  console.log(box());
}
