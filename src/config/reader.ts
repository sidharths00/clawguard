import * as fs from 'fs';
import JSON5 from 'json5';
import { OpenClawConfigSchema, ExecApprovalsSchema } from './schema.js';
import type { OpenClawConfig, ExecApprovalsConfig } from '../types.js';

export function readOpenClawConfig(configPath: string): OpenClawConfig {
  if (!fs.existsSync(configPath)) {
    throw new Error(
      `OpenClaw config not found at ${configPath}. Is OpenClaw installed? Use --config to specify a custom path.`
    );
  }

  const raw = fs.readFileSync(configPath, 'utf8');

  let parsed: unknown;
  try {
    parsed = JSON5.parse(raw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse ${configPath}: ${msg}`);
  }

  const result = OpenClawConfigSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues
      .map(i => `  ${i.path.join('.') || '(root)'} — ${i.message}`)
      .join('\n');
    throw new Error(`Invalid config at ${configPath}:\n${issues}`);
  }

  return result.data as OpenClawConfig;
}

export function readExecApprovals(approvalsPath: string): ExecApprovalsConfig | null {
  if (!fs.existsSync(approvalsPath)) {
    return null;
  }

  const raw = fs.readFileSync(approvalsPath, 'utf8');

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse ${approvalsPath}: ${msg}`);
  }

  const result = ExecApprovalsSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues
      .map(i => `  ${i.path.join('.') || '(root)'} — ${i.message}`)
      .join('\n');
    throw new Error(`Invalid exec-approvals.json at ${approvalsPath}:\n${issues}`);
  }

  return result.data as ExecApprovalsConfig;
}
