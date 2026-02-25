import type { SecurityProfileDef } from '../types.js';

const CAUTIOUS_SAFE_BINS = [
  'ls', 'cat', 'grep', 'head', 'tail', 'find', 'wc', 'sort',
  'git', 'npm', 'pnpm', 'date', 'echo', 'pwd', 'which',
  'env', 'uname', 'whoami', 'df', 'du', 'file', 'stat',
  'diff', 'tr', 'sed', 'awk', 'cut', 'tee', 'xargs',
];

export const cautious: SecurityProfileDef = {
  name: 'cautious',
  tagline: 'I want my claw to be useful but not dangerous.',
  bestFor: 'Developers who use OpenClaw for coding/productivity and want sensible defaults.',
  config: {
    tools: {
      profile: 'coding',
      deny: ['gateway'],
      fs: { workspaceOnly: true },
      exec: {
        applyPatch: { workspaceOnly: true },
        security: 'allowlist',
        ask: 'on-miss',
        askFallback: 'deny',
        autoAllowSkills: false,
        safeBins: CAUTIOUS_SAFE_BINS,
      },
      elevated: { enabled: false },
    },
    agents: {
      defaults: {
        sandbox: { mode: 'non-main' },
      },
    },
  },
  execApprovals: {
    version: 1,
    defaults: {
      security: 'allowlist',
      ask: 'on-miss',
      askFallback: 'deny',
      autoAllowSkills: false,
    },
  },
};
