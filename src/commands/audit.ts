import chalk from 'chalk';
import { resolveConfigPath, resolveConfigDir, resolveExecApprovalsPath } from '../config/paths.js';
import { readOpenClawConfig, readExecApprovals } from '../config/reader.js';
import { runAllChecks } from '../audit/checks.js';
import { calculateScore } from '../audit/scorer.js';
import { printAuditReport, formatAuditJson } from '../audit/reporter.js';
import type { RiskLevel } from '../types.js';

interface AuditOptions {
  config?: string;
  json?: boolean;
  failOn?: string;  // risk level threshold: LOW | MEDIUM | HIGH | CRITICAL | never
}

const RISK_ORDER: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

function shouldFail(actual: RiskLevel, threshold: string): boolean {
  if (threshold === 'never') return false;
  const thresholdUpper = threshold.toUpperCase() as RiskLevel;
  if (!RISK_ORDER.includes(thresholdUpper)) return false;
  return RISK_ORDER.indexOf(actual) >= RISK_ORDER.indexOf(thresholdUpper);
}

export async function auditCommand(options: AuditOptions): Promise<void> {
  const configPath = resolveConfigPath(options.config);
  const configDir = resolveConfigDir(options.config);
  const approvalsPath = resolveExecApprovalsPath(configDir);
  const failOn = options.failOn ?? 'MEDIUM';

  let config;
  try {
    config = readOpenClawConfig(configPath);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`Error: ${msg}`));
    process.exit(1);
  }

  let execApprovals;
  try {
    execApprovals = readExecApprovals(approvalsPath);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.yellow(`Warning: Could not read exec-approvals.json: ${msg}`));
    execApprovals = null;
  }

  const findings = runAllChecks(config, execApprovals);
  const score = calculateScore(findings);

  if (options.json) {
    console.log(formatAuditJson(findings, score, configPath));
  } else {
    printAuditReport(findings, score, configPath);
  }

  if (shouldFail(score.level, failOn)) {
    process.exit(1);
  }
}
