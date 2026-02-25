import * as path from 'path';
import * as os from 'os';

export function resolveConfigDir(configFlag?: string): string {
  if (process.env.OPENCLAW_CONFIG_PATH) {
    return path.dirname(process.env.OPENCLAW_CONFIG_PATH);
  }
  if (configFlag) {
    const abs = path.resolve(configFlag);
    // If the flag points directly at a file, use its directory
    return abs.endsWith('.json') || abs.endsWith('.json5')
      ? path.dirname(abs)
      : abs;
  }
  return path.join(os.homedir(), '.openclaw');
}

export function resolveConfigPath(configFlag?: string): string {
  if (process.env.OPENCLAW_CONFIG_PATH) {
    return process.env.OPENCLAW_CONFIG_PATH;
  }
  if (configFlag) {
    const abs = path.resolve(configFlag);
    return abs.endsWith('.json') || abs.endsWith('.json5')
      ? abs
      : path.join(abs, 'openclaw.json');
  }
  return path.join(os.homedir(), '.openclaw', 'openclaw.json');
}

export function resolveExecApprovalsPath(configDir: string): string {
  return path.join(configDir, 'exec-approvals.json');
}

export function resolveBackupsDir(configDir: string): string {
  return path.join(configDir, 'backups');
}
