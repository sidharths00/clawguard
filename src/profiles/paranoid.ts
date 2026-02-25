import type { SecurityProfileDef } from '../types.js';

export const paranoid: SecurityProfileDef = {
  name: 'paranoid',
  tagline: 'Every action requires my approval.',
  bestFor: 'Testing untrusted skills, maximum control.',
  config: {
    tools: {
      deny: ['gateway', 'cron'],
      fs: { workspaceOnly: true },
      exec: {
        security: 'allowlist',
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
          scope: 'session',
          docker: { network: 'none', readOnlyRoot: true },
          workspaceAccess: 'ro',
        },
      },
    },
  },
  execApprovals: {
    version: 1,
    defaults: {
      security: 'allowlist',
      ask: 'always',
      askFallback: 'deny',
      autoAllowSkills: false,
    },
  },
};
