import * as fs from 'fs';
import * as path from 'path';

export interface BackupInfo {
  backupPath: string;
  timestamp: number;
  originalPath: string;
}

/**
 * Creates a timestamped backup of a file in the backups directory.
 * Returns the backup file path, or null if the source doesn't exist.
 */
export function createBackup(filePath: string, backupsDir: string): string | null {
  if (!fs.existsSync(filePath)) return null;

  fs.mkdirSync(backupsDir, { recursive: true });

  const filename = path.basename(filePath);
  const timestamp = Date.now(); // millisecond precision avoids same-second collisions
  const backupPath = path.join(backupsDir, `${filename}.${timestamp}`);

  fs.copyFileSync(filePath, backupPath);
  return backupPath;
}

/**
 * Lists all backups for a given original filename, sorted newest-first.
 */
export function listBackups(backupsDir: string, filename: string): BackupInfo[] {
  if (!fs.existsSync(backupsDir)) return [];

  const entries = fs.readdirSync(backupsDir);
  const pattern = new RegExp(`^${escapeRegExp(filename)}\\.(\\d+)$`);

  const backups: BackupInfo[] = [];

  for (const entry of entries) {
    const match = entry.match(pattern);
    if (!match) continue;
    const timestamp = parseInt(match[1], 10);
    backups.push({
      backupPath: path.join(backupsDir, entry),
      timestamp,
      originalPath: filename,
    });
  }

  return backups.sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Returns the most recent backup for a given filename, or null if none exist.
 */
export function latestBackup(backupsDir: string, filename: string): BackupInfo | null {
  const backups = listBackups(backupsDir, filename);
  return backups.length > 0 ? backups[0] : null;
}

export function formatTimestamp(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleString();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
