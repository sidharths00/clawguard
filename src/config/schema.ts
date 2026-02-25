import { z } from 'zod';

// ─── Sub-schemas ──────────────────────────────────────────────────────────────

export const ExecConfigSchema = z.object({
  security: z.enum(['full', 'allowlist', 'deny']).optional(),
  ask: z.enum(['off', 'on-miss', 'always']).optional(),
  askFallback: z.enum(['deny', 'allow']).optional(),
  autoAllowSkills: z.boolean().optional(),
  applyPatch: z.object({ workspaceOnly: z.boolean().optional() }).optional(),
  safeBins: z.array(z.string()).optional(),
});

export const ToolsConfigSchema = z.object({
  profile: z.enum(['full', 'coding', 'messaging']).optional(),
  allow: z.array(z.string()).optional(),
  deny: z.array(z.string()).optional(),
  exec: ExecConfigSchema.optional(),
  fs: z.object({ workspaceOnly: z.boolean().optional() }).optional(),
  elevated: z.object({
    enabled: z.boolean().optional(),
    allowFrom: z.record(z.array(z.string())).optional(),
  }).optional(),
});

export const SandboxConfigSchema = z.object({
  mode: z.enum(['off', 'non-main', 'all']).optional(),
  docker: z.object({
    image: z.string().optional(),
    network: z.string().optional(),
    readOnlyRoot: z.boolean().optional(),
  }).optional(),
  workspaceAccess: z.string().optional(),
  scope: z.string().optional(),
});

// ─── Top-level config schema ─────────────────────────────────────────────────
// .passthrough() on the root and on agents/channels preserves all the keys
// ClawGuard doesn't touch (identity, channels, models, cron, hooks, etc.)

export const OpenClawConfigSchema = z.object({
  tools: ToolsConfigSchema.optional(),
  agents: z.object({
    defaults: z.object({
      sandbox: SandboxConfigSchema.optional(),
    }).passthrough().optional(),
    list: z.unknown().optional(),
  }).passthrough().optional(),
  gateway: z.object({
    bind: z.string().optional(),
    auth: z.object({
      mode: z.string().optional(),
      token: z.string().optional(),
    }).optional(),
    port: z.unknown().optional(),
  }).optional(),
  channels: z.record(
    z.object({
      dmPolicy: z.enum(['open', 'pairing', 'allowlist']).optional(),
      allowFrom: z.array(z.string()).optional(),
      enabled: z.boolean().optional(),
    }).passthrough()
  ).optional(),
}).passthrough();

// ─── Exec approvals schema ────────────────────────────────────────────────────

export const ExecApprovalsSchema = z.object({
  version: z.number(),
  defaults: z.object({
    security: z.enum(['full', 'allowlist', 'deny']).optional(),
    ask: z.enum(['off', 'on-miss', 'always']).optional(),
    askFallback: z.enum(['deny', 'allow']).optional(),
    autoAllowSkills: z.boolean().optional(),
  }).optional(),
  agents: z.record(
    z.object({
      security: z.string().optional(),
      ask: z.string().optional(),
      askFallback: z.string().optional(),
      allowlist: z.array(z.object({ pattern: z.string() })).optional(),
    })
  ).optional(),
});
