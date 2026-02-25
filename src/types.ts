// ─── OpenClaw Config Shape ────────────────────────────────────────────────────

export interface OpenClawConfig {
  tools?: ToolsConfig;
  agents?: AgentsConfig;
  gateway?: GatewayConfig;
  channels?: Record<string, ChannelConfig>;
  // Keys ClawGuard never touches — kept as unknown to avoid accidental mutation
  identity?: unknown;
  agent?: unknown;
  models?: unknown;
  cron?: unknown;
  hooks?: unknown;
  env?: unknown;
  meta?: unknown;
  wizard?: unknown;
  bindings?: unknown;
  memory?: unknown;
  session?: unknown;
  [key: string]: unknown;
}

export interface ToolsConfig {
  profile?: 'full' | 'coding' | 'messaging';
  allow?: string[];
  deny?: string[];
  exec?: ExecConfig;
  fs?: FsConfig;
  elevated?: ElevatedConfig;
}

export interface ExecConfig {
  security?: 'full' | 'allowlist' | 'deny';
  ask?: 'off' | 'on-miss' | 'always';
  askFallback?: 'deny' | 'allow';
  autoAllowSkills?: boolean;
  applyPatch?: { workspaceOnly?: boolean };
  safeBins?: string[];
}

export interface FsConfig {
  workspaceOnly?: boolean;
}

export interface ElevatedConfig {
  enabled?: boolean;
  allowFrom?: Record<string, string[]>;
}

export interface SandboxConfig {
  mode?: 'off' | 'non-main' | 'all';
  docker?: {
    image?: string;
    network?: string;
    readOnlyRoot?: boolean;
  };
  workspaceAccess?: string;
  scope?: string;
}

export interface AgentsConfig {
  defaults?: {
    sandbox?: SandboxConfig;
    model?: unknown;
    workspace?: unknown;
  };
  list?: unknown;
}

export interface GatewayConfig {
  bind?: string;
  auth?: {
    mode?: string;
    token?: string;
  };
  port?: unknown;
}

export interface ChannelConfig {
  dmPolicy?: 'open' | 'pairing' | 'allowlist';
  allowFrom?: string[];
  enabled?: boolean;
}

// ─── Exec Approvals ───────────────────────────────────────────────────────────

export interface ExecApprovalsConfig {
  version: number;
  defaults?: {
    security?: 'full' | 'allowlist' | 'deny';
    ask?: 'off' | 'on-miss' | 'always';
    askFallback?: 'deny' | 'allow';
    autoAllowSkills?: boolean;
  };
  agents?: Record<string, {
    security?: string;
    ask?: string;
    askFallback?: string;
    allowlist?: Array<{ pattern: string }>;
  }>;
}

// ─── Audit ────────────────────────────────────────────────────────────────────

export type CheckStatus = 'good' | 'warning' | 'bad';

export interface Finding {
  id: number;
  dimension: string;
  configKey: string;
  status: CheckStatus;
  detail: string;
}

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface Score {
  points: number;
  level: RiskLevel;
}

// ─── Profiles ─────────────────────────────────────────────────────────────────

export type ProfileName = 'cautious' | 'lockdown' | 'developer' | 'paranoid';

export interface SecurityProfileDef {
  name: ProfileName;
  tagline: string;
  bestFor: string;
  config: Partial<OpenClawConfig>;
  execApprovals: ExecApprovalsConfig;
}
