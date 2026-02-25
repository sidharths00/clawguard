import * as fs from 'fs';
import * as readline from 'readline';
import * as path from 'path';
import chalk from 'chalk';
import { resolveConfigPath, resolveConfigDir, resolveExecApprovalsPath, resolveBackupsDir } from '../config/paths.js';
import { listBackups, latestBackup, formatTimestamp } from '../utils/backup.js';
import { box } from '../utils/format.js';

interface RevertOptions {
  config?: string;
  yes?: boolean;
  list?: boolean;
  backup?: string;
}

export async function revertCommand(options: RevertOptions): Promise<void> {
  const configPath = resolveConfigPath(options.config);
  const configDir = resolveConfigDir(options.config);
  const approvalsPath = resolveExecApprovalsPath(configDir);
  const backupsDir = resolveBackupsDir(configDir);

  const configFilename = path.basename(configPath);
  const approvalsFilename = path.basename(approvalsPath);

  // --list
  if (options.list) {
    const backups = listBackups(backupsDir, configFilename);
    if (backups.length === 0) {
      console.log(chalk.dim('No backups found in ') + chalk.cyan(backupsDir));
      return;
    }
    console.log('\n' + chalk.bold('🛡️  ClawGuard — Available Backups'));
    console.log(box());
    console.log();
    for (const b of backups) {
      console.log(`  ${chalk.cyan(b.backupPath)}`);
      console.log(`    ${chalk.dim(formatTimestamp(b.timestamp))}`);
    }
    console.log();
    return;
  }

  // Determine which backup to restore
  let backupToRestore: string;

  if (options.backup) {
    backupToRestore = path.resolve(options.backup);
    if (!fs.existsSync(backupToRestore)) {
      console.error(chalk.red(`Error: Backup not found: ${backupToRestore}`));
      process.exit(1);
    }
  } else {
    const latest = latestBackup(backupsDir, configFilename);
    if (!latest) {
      console.error(chalk.red(`No backups found for ${configFilename} in ${backupsDir}.`));
      console.error(chalk.dim('Run `clawguard apply` first to create a backup, or use --backup <path>.'));
      process.exit(1);
    }
    backupToRestore = latest.backupPath;
  }

  // Print header
  console.log('\n' + chalk.bold('🛡️  ClawGuard Revert'));
  console.log(box());
  console.log();
  console.log(chalk.dim('Restoring: ') + chalk.cyan(backupToRestore));

  // Check for matching exec-approvals backup (same timestamp suffix)
  const suffix = backupToRestore.match(/\.(\d+)$/)?.[1];
  let approvalsBackupToRestore: string | null = null;
  if (suffix) {
    const candidate = path.join(backupsDir, `${approvalsFilename}.${suffix}`);
    if (fs.existsSync(candidate)) {
      approvalsBackupToRestore = candidate;
      console.log(chalk.dim('Restoring: ') + chalk.cyan(candidate));
    }
  }

  console.log(chalk.dim('Into:      ') + chalk.cyan(configPath));
  console.log();

  // Confirm
  if (!options.yes) {
    const confirmed = await askConfirm('Restore this backup? [Y/n] ');
    if (!confirmed) {
      console.log(chalk.dim('Aborted.'));
      return;
    }
    console.log();
  }

  fs.copyFileSync(backupToRestore, configPath);
  console.log(chalk.green(`✅ Restored: ${configPath}`));

  if (approvalsBackupToRestore) {
    fs.copyFileSync(approvalsBackupToRestore, approvalsPath);
    console.log(chalk.green(`✅ Restored: ${approvalsPath}`));
  }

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
