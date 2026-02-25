#!/usr/bin/env node
import { Command } from 'commander';
import { auditCommand } from './commands/audit.js';
import { applyCommand } from './commands/apply.js';
import { revertCommand } from './commands/revert.js';
import { PROFILE_NAMES } from './profiles/index.js';

const program = new Command();

program
  .name('clawguard')
  .description('Security auditor and hardener for OpenClaw AI agent configs')
  .version('0.1.0');

program
  .command('audit')
  .description('Read your OpenClaw config and produce a security risk report')
  .option('--config <path>', 'Path to openclaw.json (or its directory)')
  .option('--json', 'Output results as JSON')
  .option(
    '--fail-on <level>',
    'Exit 1 if risk reaches this level: LOW | MEDIUM | HIGH | CRITICAL | never (default: MEDIUM)',
    'MEDIUM'
  )
  .action(async (options: { config?: string; json?: boolean; failOn?: string }) => {
    await auditCommand(options);
  });

program
  .command('apply <profile>')
  .description(`Apply a security profile to your OpenClaw config (${PROFILE_NAMES.join(' | ')})`)
  .option('--config <path>', 'Path to openclaw.json (or its directory)')
  .option('-y, --yes', 'Skip confirmation prompt')
  .option('--dry-run', 'Show what would change without writing anything')
  .action(async (profile: string, options: { config?: string; yes?: boolean; dryRun?: boolean }) => {
    await applyCommand(profile, options);
  });

program
  .command('revert')
  .description('Restore openclaw.json from the most recent ClawGuard backup')
  .option('--config <path>', 'Path to openclaw.json (or its directory)')
  .option('-y, --yes', 'Skip confirmation prompt')
  .option('--list', 'List available backups')
  .option('--backup <path>', 'Restore a specific backup file')
  .action(async (options: { config?: string; yes?: boolean; list?: boolean; backup?: string }) => {
    await revertCommand(options);
  });

program.parse();
