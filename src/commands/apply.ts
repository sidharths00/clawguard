import * as fs from 'fs';
import * as readline from 'readline';
import chalk from 'chalk';
import { resolveConfigPath, resolveConfigDir, resolveExecApprovalsPath, resolveBackupsDir } from '../config/paths.js';
import { readOpenClawConfig, readExecApprovals } from '../config/reader.js';
import { writeOpenClawConfig, writeExecApprovals } from '../config/writer.js';
import { mergeSecurityConfig, mergeExecApprovals, computeDiff } from '../config/merger.js';
import { getProfile } from '../profiles/index.js';
import { createBackup } from '../utils/backup.js';
import { box } from '../utils/format.js';

interface ApplyOptions {
  config?: string;
  yes?: boolean;
  dryRun?: boolean;
}

export async function applyCommand(profileName: string, options: ApplyOptions): Promise<void> {
  const configPath = resolveConfigPath(options.config);
  const configDir = resolveConfigDir(options.config);
  const approvalsPath = resolveExecApprovalsPath(configDir);
  const backupsDir = resolveBackupsDir(configDir);

  // Load profile
  let profile;
  try {
    profile = getProfile(profileName);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`Error: ${msg}`));
    process.exit(1);
  }

  // Load existing config
  let existingConfig;
  try {
    existingConfig = readOpenClawConfig(configPath);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(chalk.red(`Error: ${msg}`));
    process.exit(1);
  }

  // Load existing exec-approvals (may be null)
  const existingApprovals = (() => {
    try {
      return readExecApprovals(approvalsPath);
    } catch {
      return null;
    }
  })();

  // Compute merged configs
  const mergedConfig = mergeSecurityConfig(existingConfig, profile.config);
  const mergedApprovals = mergeExecApprovals(existingApprovals, profile.execApprovals);

  // Print header
  console.log('\n' + chalk.bold(`🛡️  ClawGuard Apply — ${chalk.cyan(profileName)} profile`));
  console.log(box());
  console.log();
  console.log(chalk.italic.dim(`"${profile.tagline}"`));
  console.log(chalk.dim(`Best for: ${profile.bestFor}`));
  console.log();
  console.log(chalk.dim('Config: ') + chalk.cyan(configPath));

  if (!options.dryRun) {
    console.log(chalk.dim('Backup: ') + chalk.dim(`${backupsDir}/openclaw.json.<timestamp>`));
  }
  console.log();

  // Show diff
  const diffs = computeDiff(existingConfig, mergedConfig);

  if (diffs.length === 0) {
    console.log(chalk.green('No changes needed — config already matches this profile.'));
    console.log();
    return;
  }

  console.log(chalk.bold('Changes:'));
  const maxKey = Math.max(...diffs.map(d => d.key.length));
  for (const diff of diffs) {
    const key = diff.key.padEnd(maxKey + 2);
    const from = chalk.dim(diff.from);
    const arrow = chalk.dim('→');
    const to = chalk.green(diff.to);
    console.log(`  ${key}${from} ${arrow} ${to}`);
  }

  const approvalsExists = fs.existsSync(approvalsPath);
  console.log();
  if (approvalsExists) {
    console.log(chalk.dim('Updated: ') + chalk.cyan(approvalsPath));
  } else {
    console.log(chalk.dim('Created: ') + chalk.cyan(approvalsPath));
  }
  console.log();

  if (options.dryRun) {
    console.log(chalk.yellow('Dry run — no changes written.'));
    console.log();
    return;
  }

  // Confirm
  if (!options.yes) {
    const confirmed = await askConfirm('Apply these changes? [Y/n] ');
    if (!confirmed) {
      console.log(chalk.dim('Aborted.'));
      return;
    }
    console.log();
  }

  // Backup
  const configBackup = createBackup(configPath, backupsDir);
  const approvalsBackup = approvalsExists ? createBackup(approvalsPath, backupsDir) : null;

  if (configBackup) {
    console.log(chalk.dim('Backup: ') + chalk.dim(configBackup));
  }
  if (approvalsBackup) {
    console.log(chalk.dim('Backup: ') + chalk.dim(approvalsBackup));
  }

  // Write
  writeOpenClawConfig(configPath, mergedConfig);
  writeExecApprovals(approvalsPath, mergedApprovals);

  console.log();
  console.log(chalk.green('✅ Profile applied. Run `clawguard audit` to verify.'));
  console.log(chalk.dim('   To undo: `clawguard revert`'));
  console.log();
}

function askConfirm(prompt: string): Promise<boolean> {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, answer => {
      rl.close();
      const ans = answer.trim().toLowerCase();
      resolve(ans === '' || ans === 'y' || ans === 'yes');
    });
  });
}
