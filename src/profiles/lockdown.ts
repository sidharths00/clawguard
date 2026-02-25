import type { SecurityProfileDef } from '../types.js';

export const lockdown: SecurityProfileDef = {
  name: 'lockdown',
  tagline: "I don't fully trust this yet.",
  bestFor: 'New users evaluating OpenClaw, or maximum safety.',
  config: {
    tools: {
      profile: 'messaging',
      deny: ['exec', 'process', 'browser', 'gateway', 'cron'],
      fs: { workspaceOnly: true },
      exec: {
        security: 'deny',
        ask: 'always',
        askFallback: 'deny',
        autoAllowSkills: false,
      },
      elevated: { enabled: false },
    },
    agents: {
      defaults: {
        sandbox: {
          mode: 'all',
          docker: { network: 'none', readOnlyRoot: true },
        },
      },
    },
  },
  execApprovals: {
    version: 1,
    defaults: {
      security: 'deny',
      ask: 'always',
      askFallback: 'deny',
      autoAllowSkills: false,
    },
  },
};
