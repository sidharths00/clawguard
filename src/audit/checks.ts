import type { OpenClawConfig, ExecApprovalsConfig, Finding } from '../types.js';

const DANGEROUS_INTERPRETERS = ['python3', 'python', 'node', 'bash', 'sh', 'zsh', 'ruby', 'perl'];

type CheckFn = (
  config: OpenClawConfig,
  execApprovals: ExecApprovalsConfig | null
) => Omit<Finding, 'id'>;

const checks: CheckFn[] = [
  // 1. Gateway binding
  (cfg) => {
    const bind = cfg.gateway?.bind;
    if (!bind || bind === 'loopback') {
      return { dimension: 'Gateway binding', configKey: 'gateway.bind', status: 'good', detail: bind ?? 'loopback (default)' };
    }
    if (bind === 'tailscale') {
      return { dimension: 'Gateway binding', configKey: 'gateway.bind', status: 'warning', detail: 'tailscale (accessible on tailnet)' };
    }
    return { dimension: 'Gateway binding', configKey: 'gateway.bind', status: 'bad', detail: `${bind} (network-accessible — anyone on the network can reach this)` };
  },

  // 2. Gateway auth
  (cfg) => {
    const auth = cfg.gateway?.auth;
    if (!auth || !auth.mode) {
      return { dimension: 'Gateway auth', configKey: 'gateway.auth', status: 'bad', detail: 'no auth configured' };
    }
    if (auth.mode === 'token') {
      const len = auth.token?.length ?? 0;
      if (len >= 24) {
        return { dimension: 'Gateway auth', configKey: 'gateway.auth', status: 'good', detail: `token (${len} chars)` };
      }
      return { dimension: 'Gateway auth', configKey: 'gateway.auth', status: 'warning', detail: `token set but only ${len} chars (use ≥24)` };
    }
    return { dimension: 'Gateway auth', configKey: 'gateway.auth', status: 'warning', detail: `mode="${auth.mode}" — ensure this is secured` };
  },

  // 3. Tool profile
  (cfg) => {
    const profile = cfg.tools?.profile;
    if (profile === 'messaging' || profile === 'coding') {
      return { dimension: 'Tool profile', configKey: 'tools.profile', status: 'good', detail: profile };
    }
    if (profile === undefined) {
      return { dimension: 'Tool profile', configKey: 'tools.profile', status: 'warning', detail: 'unset (defaults to full — no restriction)' };
    }
    return { dimension: 'Tool profile', configKey: 'tools.profile', status: 'bad', detail: `"${profile}" (unrestricted)` };
  },

  // 4. Tool deny list
  (cfg) => {
    const deny = cfg.tools?.deny ?? [];
    const HIGH_RISK = ['exec', 'gateway', 'browser'];
    const covered = HIGH_RISK.filter(t => deny.includes(t));
    const missing = HIGH_RISK.filter(t => !deny.includes(t));

    if (missing.length === 0) {
      return { dimension: 'Tool deny list', configKey: 'tools.deny', status: 'good', detail: `denies exec, gateway, browser` };
    }
    if (covered.length > 0) {
      return { dimension: 'Tool deny list', configKey: 'tools.deny', status: 'warning', detail: `partially configured — missing: ${missing.join(', ')}` };
    }
    return { dimension: 'Tool deny list', configKey: 'tools.deny', status: 'bad', detail: deny.length === 0 ? 'not configured' : `does not deny high-risk tools (${missing.join(', ')})` };
  },

  // 5. Exec security
  (cfg) => {
    const security = cfg.tools?.exec?.security;
    if (security === 'allowlist') {
      return { dimension: 'Exec security', configKey: 'tools.exec.security', status: 'good', detail: 'allowlist' };
    }
    if (security === undefined) {
      return { dimension: 'Exec security', configKey: 'tools.exec.security', status: 'warning', detail: 'not configured (defaults to full)' };
    }
    return { dimension: 'Exec security', configKey: 'tools.exec.security', status: 'bad', detail: `"${security}"` };
  },

  // 6. Exec ask mode
  (cfg) => {
    const ask = cfg.tools?.exec?.ask;
    if (ask === 'always' || ask === 'on-miss') {
      return { dimension: 'Exec ask mode', configKey: 'tools.exec.ask', status: 'good', detail: ask };
    }
    if (ask === undefined) {
      return { dimension: 'Exec ask mode', configKey: 'tools.exec.ask', status: 'warning', detail: 'not configured' };
    }
    return { dimension: 'Exec ask mode', configKey: 'tools.exec.ask', status: 'bad', detail: `"off" — commands run without prompting` };
  },

  // 7. Exec fallback
  (cfg) => {
    const fallback = cfg.tools?.exec?.askFallback;
    if (fallback === 'deny') {
      return { dimension: 'Exec fallback', configKey: 'tools.exec.askFallback', status: 'good', detail: 'deny' };
    }
    if (fallback === undefined) {
      return { dimension: 'Exec fallback', configKey: 'tools.exec.askFallback', status: 'warning', detail: 'not configured' };
    }
    return { dimension: 'Exec fallback', configKey: 'tools.exec.askFallback', status: 'bad', detail: `"allow" — unanswered prompts grant access` };
  },

  // 8. Auto-allow skills
  (cfg) => {
    const autoAllow = cfg.tools?.exec?.autoAllowSkills;
    if (autoAllow === false) {
      return { dimension: 'Auto-allow skills', configKey: 'tools.exec.autoAllowSkills', status: 'good', detail: 'false' };
    }
    if (autoAllow === undefined) {
      return { dimension: 'Auto-allow skills', configKey: 'tools.exec.autoAllowSkills', status: 'warning', detail: 'not configured' };
    }
    return { dimension: 'Auto-allow skills', configKey: 'tools.exec.autoAllowSkills', status: 'bad', detail: 'true — installed skills can run commands without approval' };
  },

  // 9. Filesystem scope
  (cfg) => {
    const wsOnly = cfg.tools?.fs?.workspaceOnly;
    if (wsOnly === true) {
      return { dimension: 'Filesystem scope', configKey: 'tools.fs.workspaceOnly', status: 'good', detail: 'workspace-only' };
    }
    if (wsOnly === undefined) {
      return { dimension: 'Filesystem scope', configKey: 'tools.fs.workspaceOnly', status: 'warning', detail: 'not configured (defaults to unrestricted)' };
    }
    return { dimension: 'Filesystem scope', configKey: 'tools.fs.workspaceOnly', status: 'bad', detail: 'false (explicitly unrestricted — agent can read/write anywhere)' };
  },

  // 10. Elevated mode
  (cfg) => {
    const elevated = cfg.tools?.elevated;
    if (!elevated || elevated.enabled === false) {
      return { dimension: 'Elevated mode', configKey: 'tools.elevated.enabled', status: 'good', detail: 'disabled' };
    }
    const hasAllowFrom = elevated.allowFrom && Object.keys(elevated.allowFrom).length > 0;
    if (hasAllowFrom) {
      return { dimension: 'Elevated mode', configKey: 'tools.elevated.enabled', status: 'warning', detail: 'enabled (allowFrom configured — restricted to specific senders)' };
    }
    return { dimension: 'Elevated mode', configKey: 'tools.elevated.enabled', status: 'bad', detail: 'enabled without allowFrom — any authorized sender can execute on host' };
  },

  // 11. Sandbox mode
  (cfg) => {
    const mode = cfg.agents?.defaults?.sandbox?.mode;
    if (mode === 'all' || mode === 'non-main') {
      return { dimension: 'Sandbox mode', configKey: 'agents.defaults.sandbox.mode', status: 'good', detail: mode };
    }
    if (mode === undefined) {
      return { dimension: 'Sandbox mode', configKey: 'agents.defaults.sandbox.mode', status: 'warning', detail: 'not configured (defaults to off)' };
    }
    return { dimension: 'Sandbox mode', configKey: 'agents.defaults.sandbox.mode', status: 'bad', detail: '"off" (explicitly disabled)' };
  },

  // 12. Safe bins
  (cfg) => {
    const safeBins = cfg.tools?.exec?.safeBins;
    if (!safeBins || safeBins.length === 0) {
      return { dimension: 'Safe bins', configKey: 'tools.exec.safeBins', status: 'good', detail: 'not configured (no interpreters)' };
    }
    const found = safeBins.filter(b => DANGEROUS_INTERPRETERS.includes(b));
    if (found.length === 0) {
      return { dimension: 'Safe bins', configKey: 'tools.exec.safeBins', status: 'good', detail: 'no interpreters in list' };
    }
    return { dimension: 'Safe bins', configKey: 'tools.exec.safeBins', status: 'bad', detail: `contains interpreter(s): ${found.join(', ')} — these can execute arbitrary code` };
  },

  // 13. Exec approvals file
  (_cfg, execApprovals) => {
    if (!execApprovals) {
      return { dimension: 'Exec approvals file', configKey: 'exec-approvals.json', status: 'bad', detail: 'file not found' };
    }
    const security = execApprovals.defaults?.security;
    if (security === 'allowlist') {
      return { dimension: 'Exec approvals file', configKey: 'exec-approvals.json', status: 'good', detail: `exists (defaults.security="${security}")` };
    }
    if (security === 'deny') {
      return { dimension: 'Exec approvals file', configKey: 'exec-approvals.json', status: 'good', detail: `exists (defaults.security="${security}")` };
    }
    return { dimension: 'Exec approvals file', configKey: 'exec-approvals.json', status: 'warning', detail: `exists but defaults.security="${security ?? 'unset'}" (permissive)` };
  },
];

export function runAllChecks(
  config: OpenClawConfig,
  execApprovals: ExecApprovalsConfig | null
): Finding[] {
  return checks.map((fn, i) => ({
    id: i + 1,
    ...fn(config, execApprovals),
  }));
}
