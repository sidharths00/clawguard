import * as fs from 'fs';
import JSON5 from 'json5';
import type { OpenClawConfig, ExecApprovalsConfig } from '../types.js';

export function writeOpenClawConfig(configPath: string, config: OpenClawConfig): void {
  const content = JSON5.stringify(config, null, 2);
  fs.writeFileSync(configPath, content + '\n', 'utf8');
}

export function writeExecApprovals(approvalsPath: string, config: ExecApprovalsConfig): void {
  const content = JSON.stringify(config, null, 2);
  fs.writeFileSync(approvalsPath, content + '\n', 'utf8');
}
