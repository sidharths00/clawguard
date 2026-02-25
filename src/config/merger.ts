import type { OpenClawConfig, ExecApprovalsConfig } from '../types.js';

/**
 * Merges security-related keys from a profile config into the user's existing
 * config. NEVER overwrites non-security keys.
 *
 * Merge rules:
 *  - tools.deny → ADDITIVE (union, deduplicated)
 *  - everything else → REPLACE at the key level
 */
export function mergeSecurityConfig(
  existing: OpenClawConfig,
  profileConfig: Partial<OpenClawConfig>
): OpenClawConfig {
  const result: OpenClawConfig = { ...existing };

  if (profileConfig.tools !== undefined) {
    const existingTools = existing.tools ?? {};
    const profileTools = profileConfig.tools;

    const mergedTools = { ...existingTools };

    if (profileTools.profile !== undefined) {
      mergedTools.profile = profileTools.profile;
    }
    if (profileTools.fs !== undefined) {
      mergedTools.fs = profileTools.fs;
    }
    if (profileTools.exec !== undefined) {
      mergedTools.exec = profileTools.exec;
    }
    if (profileTools.elevated !== undefined) {
      mergedTools.elevated = profileTools.elevated;
    }

    // Additive merge for deny list
    if (profileTools.deny !== undefined) {
      const existingDeny = existingTools.deny ?? [];
      mergedTools.deny = [...new Set([...existingDeny, ...profileTools.deny])];
    }

    result.tools = mergedTools;
  }

  if (profileConfig.agents?.defaults?.sandbox !== undefined) {
    result.agents = {
      ...(existing.agents ?? {}),
      defaults: {
        ...(existing.agents?.defaults ?? {}),
        sandbox: profileConfig.agents.defaults.sandbox,
      },
    };
  }

  return result;
}

/**
 * Merges exec-approvals config. Replaces defaults entirely; preserves any
 * per-agent entries the user has already configured.
 */
export function mergeExecApprovals(
  existing: ExecApprovalsConfig | null,
  profileApprovals: ExecApprovalsConfig
): ExecApprovalsConfig {
  if (!existing) {
    return profileApprovals;
  }
  return {
    ...existing,
    version: profileApprovals.version,
    defaults: profileApprovals.defaults,
  };
}

// ─── Diff helpers ─────────────────────────────────────────────────────────────

export interface DiffEntry {
  key: string;
  from: string;
  to: string;
}

/**
 * Produces a human-readable list of changes between old and new configs,
 * limited to the security keys ClawGuard manages.
 */
export function computeDiff(
  existing: OpenClawConfig,
  merged: OpenClawConfig
): DiffEntry[] {
  const diffs: DiffEntry[] = [];

  function fmt(v: unknown): string {
    if (v === undefined) return '(unset)';
    if (typeof v === 'string') return JSON.stringify(v);
    if (typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) {
      const n = v.length;
      return `[${n} ${n === 1 ? 'command' : 'commands'}]`;
    }
    return JSON.stringify(v);
  }

  function fmtArray(v: string[] | undefined): string {
    if (v === undefined) return '(unset)';
    if (v.length === 0) return '[]';
    return JSON.stringify(v);
  }

  function check(key: string, a: unknown, b: unknown): void {
    const aStr = fmt(a);
    const bStr = fmt(b);
    if (aStr !== bStr) {
      diffs.push({ key, from: aStr, to: bStr });
    }
  }

  function checkArray(key: string, a: string[] | undefined, b: string[] | undefined): void {
    const aStr = fmtArray(a);
    const bStr = fmtArray(b);
    if (aStr !== bStr) {
      diffs.push({ key, from: aStr, to: bStr });
    }
  }

  const et = existing.tools ?? {};
  const mt = merged.tools ?? {};

  check('tools.profile', et.profile, mt.profile);
  // deny is short and security-critical — show actual values
  checkArray('tools.deny', et.deny, mt.deny);
  check('tools.fs.workspaceOnly', et.fs?.workspaceOnly, mt.fs?.workspaceOnly);
  check('tools.exec.security', et.exec?.security, mt.exec?.security);
  check('tools.exec.ask', et.exec?.ask, mt.exec?.ask);
  check('tools.exec.askFallback', et.exec?.askFallback, mt.exec?.askFallback);
  check('tools.exec.autoAllowSkills', et.exec?.autoAllowSkills, mt.exec?.autoAllowSkills);
  check('tools.exec.applyPatch.workspaceOnly', et.exec?.applyPatch?.workspaceOnly, mt.exec?.applyPatch?.workspaceOnly);

  // safeBins is long — show count summary
  const safeBinsA = et.exec?.safeBins;
  const safeBinsB = mt.exec?.safeBins;
  const aLabel = safeBinsA === undefined ? '(unset)' : `[${safeBinsA.length} ${safeBinsA.length === 1 ? 'command' : 'commands'}]`;
  const bLabel = safeBinsB === undefined ? '(unset)' : `[${safeBinsB.length} ${safeBinsB.length === 1 ? 'command' : 'commands'}]`;
  if (aLabel !== bLabel) {
    diffs.push({ key: 'tools.exec.safeBins', from: aLabel, to: bLabel });
  }

  check('tools.elevated.enabled', et.elevated?.enabled, mt.elevated?.enabled);

  const es = existing.agents?.defaults?.sandbox;
  const ms = merged.agents?.defaults?.sandbox;
  check('agents.defaults.sandbox.mode', es?.mode, ms?.mode);
  check('agents.defaults.sandbox.docker.network', es?.docker?.network, ms?.docker?.network);
  check('agents.defaults.sandbox.docker.readOnlyRoot', es?.docker?.readOnlyRoot, ms?.docker?.readOnlyRoot);
  check('agents.defaults.sandbox.workspaceAccess', es?.workspaceAccess, ms?.workspaceAccess);

  return diffs;
}
