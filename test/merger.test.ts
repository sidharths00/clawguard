import { describe, it, expect } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import JSON5 from 'json5';
import { mergeSecurityConfig, mergeExecApprovals, computeDiff } from '../src/config/merger';
import { cautious } from '../src/profiles/cautious';
import { lockdown } from '../src/profiles/lockdown';
import { developer } from '../src/profiles/developer';
import { paranoid } from '../src/profiles/paranoid';
import type { OpenClawConfig, ExecApprovalsConfig } from '../src/types';

const FIXTURES = path.join(__dirname, 'fixtures');

function loadFixture(name: string): OpenClawConfig {
  const raw = fs.readFileSync(path.join(FIXTURES, name), 'utf8');
  return JSON5.parse(raw);
}

// ─── Non-security key preservation ───────────────────────────────────────────

describe('mergeSecurityConfig — key preservation', () => {
  it('preserves identity from standard config', () => {
    const existing = loadFixture('standard.json5');
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect((merged as Record<string, unknown>).identity).toEqual((existing as Record<string, unknown>).identity);
  });

  it('preserves channels from standard config', () => {
    const existing = loadFixture('standard.json5');
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect(merged.channels).toEqual(existing.channels);
  });

  it('preserves models from standard config', () => {
    const existing = loadFixture('standard.json5');
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect((merged as Record<string, unknown>).models).toEqual((existing as Record<string, unknown>).models);
  });

  it('preserves agent from minimal config', () => {
    const existing = loadFixture('minimal.json5');
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect((merged as Record<string, unknown>).agent).toEqual((existing as Record<string, unknown>).agent);
  });
});

// ─── tools.deny additive merge ───────────────────────────────────────────────

describe('mergeSecurityConfig — additive deny merge', () => {
  it('adds profile deny entries to existing deny list', () => {
    const existing: OpenClawConfig = {
      tools: { deny: ['foo', 'browser'] },
    };
    const merged = mergeSecurityConfig(existing, cautious.config);
    // cautious adds ['gateway'] — should union with existing
    expect(merged.tools?.deny).toContain('foo');
    expect(merged.tools?.deny).toContain('browser');
    expect(merged.tools?.deny).toContain('gateway');
  });

  it('deduplicates deny entries', () => {
    const existing: OpenClawConfig = {
      tools: { deny: ['gateway', 'exec'] },
    };
    const merged = mergeSecurityConfig(existing, lockdown.config);
    // lockdown also adds gateway — should not duplicate
    const gatewayCount = (merged.tools?.deny ?? []).filter(d => d === 'gateway').length;
    expect(gatewayCount).toBe(1);
  });

  it('handles missing existing deny list', () => {
    const existing: OpenClawConfig = {};
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect(merged.tools?.deny).toEqual(['gateway']);
  });
});

// ─── Security key replacement ────────────────────────────────────────────────

describe('mergeSecurityConfig — security key replacement', () => {
  it('replaces tools.exec entirely', () => {
    const existing: OpenClawConfig = {
      tools: { exec: { security: 'full', ask: 'off', autoAllowSkills: true } },
    };
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect(merged.tools?.exec?.security).toBe('allowlist');
    expect(merged.tools?.exec?.ask).toBe('on-miss');
    expect(merged.tools?.exec?.autoAllowSkills).toBe(false);
  });

  it('replaces agents.defaults.sandbox', () => {
    const existing: OpenClawConfig = {
      agents: { defaults: { sandbox: { mode: 'off' } } },
    };
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect(merged.agents?.defaults?.sandbox?.mode).toBe('non-main');
  });

  it('preserves agents.defaults.model when merging sandbox', () => {
    const existing: OpenClawConfig = {
      agents: { defaults: { model: 'anthropic/claude-sonnet-4-5', sandbox: { mode: 'off' } } },
    };
    const merged = mergeSecurityConfig(existing, cautious.config);
    expect(merged.agents?.defaults?.model).toBe('anthropic/claude-sonnet-4-5');
    expect(merged.agents?.defaults?.sandbox?.mode).toBe('non-main');
  });
});

// ─── Already-hardened fixture ─────────────────────────────────────────────────

describe('mergeSecurityConfig — already-hardened config', () => {
  it('does not break already-hardened config with cautious profile', () => {
    const existing = loadFixture('already-hardened.json5');
    const merged = mergeSecurityConfig(existing, cautious.config);
    // Should still have all security keys set
    expect(merged.tools?.exec?.security).toBe('allowlist');
    expect(merged.tools?.fs?.workspaceOnly).toBe(true);
    expect(merged.tools?.elevated?.enabled).toBe(false);
    expect(merged.agents?.defaults?.sandbox?.mode).toBe('non-main');
  });

  it('additive deny merge on already-hardened config preserves existing entries', () => {
    const existing = loadFixture('already-hardened.json5');
    // existing has deny: ['gateway', 'browser']
    const merged = mergeSecurityConfig(existing, cautious.config);
    // cautious adds deny: ['gateway'] — should keep browser too
    expect(merged.tools?.deny).toContain('browser');
    expect(merged.tools?.deny).toContain('gateway');
  });
});

// ─── Profile coverage ────────────────────────────────────────────────────────

describe('mergeSecurityConfig — all profiles apply without error', () => {
  const existing = loadFixture('minimal.json5');
  const profiles = [cautious, lockdown, developer, paranoid];

  for (const profile of profiles) {
    it(`applies ${profile.name} to minimal config`, () => {
      const merged = mergeSecurityConfig(existing, profile.config);
      expect(merged).toBeDefined();
      // Original non-security key preserved
      expect((merged as Record<string, unknown>).agent).toEqual((existing as Record<string, unknown>).agent);
    });
  }
});

// ─── mergeExecApprovals ───────────────────────────────────────────────────────

describe('mergeExecApprovals', () => {
  it('returns profile config when no existing approvals', () => {
    const result = mergeExecApprovals(null, cautious.execApprovals);
    expect(result).toEqual(cautious.execApprovals);
  });

  it('preserves per-agent entries when merging', () => {
    const existing: ExecApprovalsConfig = {
      version: 1,
      defaults: { security: 'full' },
      agents: {
        main: {
          security: 'allowlist',
          allowlist: [{ pattern: '/usr/bin/git' }],
        },
      },
    };
    const result = mergeExecApprovals(existing, cautious.execApprovals);
    expect(result.agents?.['main']).toBeDefined();
    expect(result.defaults?.security).toBe('allowlist'); // from cautious
  });
});

// ─── computeDiff ─────────────────────────────────────────────────────────────

describe('computeDiff', () => {
  it('returns empty diff for identical configs', () => {
    const cfg: OpenClawConfig = { tools: { exec: { security: 'allowlist' } } };
    expect(computeDiff(cfg, cfg)).toHaveLength(0);
  });

  it('detects exec.security change', () => {
    const before: OpenClawConfig = {};
    const after: OpenClawConfig = { tools: { exec: { security: 'allowlist' } } };
    const diffs = computeDiff(before, after);
    const hit = diffs.find(d => d.key === 'tools.exec.security');
    expect(hit).toBeDefined();
    expect(hit?.from).toBe('(unset)');
    expect(hit?.to).toBe('"allowlist"');
  });

  it('detects elevated.enabled change', () => {
    const before: OpenClawConfig = { tools: { elevated: { enabled: true } } };
    const after: OpenClawConfig = { tools: { elevated: { enabled: false } } };
    const diffs = computeDiff(before, after);
    const hit = diffs.find(d => d.key === 'tools.elevated.enabled');
    expect(hit).toBeDefined();
  });
});

// ─── Round-trip JSON5 write/read ─────────────────────────────────────────────

describe('JSON5 round-trip', () => {
  it('written config can be re-parsed', () => {
    const existing = loadFixture('minimal.json5');
    const merged = mergeSecurityConfig(existing, cautious.config);
    const serialised = JSON5.stringify(merged, null, 2);
    const reparsed = JSON5.parse(serialised);
    expect(reparsed.tools?.exec?.security).toBe('allowlist');
    expect(reparsed.tools?.fs?.workspaceOnly).toBe(true);
  });
});

// ─── File parse error ────────────────────────────────────────────────────────

describe('readOpenClawConfig error handling', () => {
  it('throws on malformed JSON5', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clawguard-test-'));
    const badFile = path.join(tmpDir, 'openclaw.json');
    fs.writeFileSync(badFile, '{ this is: not valid json5 !!!', 'utf8');

    const { readOpenClawConfig } = await import('../src/config/reader');
    expect(() => readOpenClawConfig(badFile)).toThrow();

    fs.rmSync(tmpDir, { recursive: true });
  });

  it('throws with helpful message when file not found', async () => {
    const { readOpenClawConfig } = await import('../src/config/reader');
    expect(() => readOpenClawConfig('/nonexistent/path/openclaw.json')).toThrow(
      /OpenClaw config not found/
    );
  });
});
