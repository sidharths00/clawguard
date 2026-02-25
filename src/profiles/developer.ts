import type { SecurityProfileDef } from '../types.js';

const DEVELOPER_SAFE_BINS = [
  'ls', 'cat', 'grep', 'head', 'tail', 'find', 'wc', 'sort',
  'git', 'npm', 'pnpm', 'yarn', 'npx', 'tsc', 'eslint',
  'prettier', 'jest', 'vitest', 'cargo', 'rustc', 'go', 'make',
  'cmake', 'docker', 'kubectl', 'date', 'echo', 'pwd',
  'which', 'env', 'uname', 'whoami', 'df', 'du', 'file', 'stat',
  'diff', 'tr', 'sed', 'awk', 'cut', 'tee', 'xargs', 'jq',
  'curl', 'wget', 'ssh', 'scp', 'rsync',
];

export const developer: SecurityProfileDef = {
  name: 'developer',
  tagline: 'I know what I am doing, just protect me from mistakes.',
  bestFor: 'Experienced developers who need shell access but want guardrails.',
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
        safeBins: DEVELOPER_SAFE_BINS,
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
