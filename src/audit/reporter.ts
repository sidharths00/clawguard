import chalk from 'chalk';
import type { Finding, Score } from '../types.js';
import { box, statusIcon, riskColor } from '../utils/format.js';

export function printAuditReport(
  findings: Finding[],
  score: Score,
  configPath: string
): void {
  console.log('\n' + chalk.bold('🛡️  ClawGuard Audit'));
  console.log(box());
  console.log();
  console.log(chalk.dim('Config: ') + chalk.cyan(configPath));
  console.log();

  const maxDim = Math.max(...findings.map(f => f.dimension.length));

  for (const finding of findings) {
    const icon = statusIcon(finding.status);
    const dim = finding.dimension.padEnd(maxDim + 2);
    const detail = finding.status === 'good'
      ? chalk.green(finding.detail)
      : finding.status === 'warning'
        ? chalk.yellow(finding.detail)
        : chalk.red(finding.detail);
    console.log(`  ${icon} ${dim}${detail}`);
  }

  console.log();
  const riskLabel = riskColor(score.level)(`Risk: ${score.level} (${score.points} points)`);
  console.log(riskLabel);
  console.log();

  if (score.level !== 'LOW') {
    console.log(chalk.dim('Run ') + chalk.cyan('`clawguard apply cautious`') + chalk.dim(' to harden, or ') + chalk.cyan('`clawguard apply --help`') + chalk.dim(' for options.'));
    console.log();
  }
}

export function formatAuditJson(
  findings: Finding[],
  score: Score,
  configPath: string
): string {
  return JSON.stringify({ configPath, score, findings }, null, 2);
}
