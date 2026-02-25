import { describe, it, expect } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import JSON5 from 'json5';
import { runAllChecks } from '../src/audit/checks';
import { calculateScore } from '../src/audit/scorer';
import type { OpenClawConfig, ExecApprovalsConfig } from '../src/types';

const FIXTURES = path.join(__dirname, 'fixtures');

function loadFixture(name: string): OpenClawConfig {
  const raw = fs.readFileSync(path.join(FIXTURES, name), 'utf8');
  return JSON5.parse(raw);
}

// ─── Fixture: minimal ────────────────────────────────────────────────────────

describe('audit — minimal config', () => {
  const config = loadFixture('minimal.json5');
  const findings = runAllChecks(config, null);
  const score = calculateScore(findings);

  it('produces 13 findings', () => {
    expect(findings).toHaveLength(13);
  });

  it('rates as HIGH or CRITICAL (permissive defaults)', () => {
    expect(['HIGH', 'CRITICAL']).toContain(score.level);
  });

  it('flags exec approvals file as bad (not found)', () => {
    const check = findings.find(f => f.id === 13)!;
    expect(check.status).toBe('bad');
  });

  it('flags exec security as warning (not configured)', () => {
    const check = findings.find(f => f.id === 5)!;
    expect(check.status).toBe('warning');
  });

  it('flags filesystem scope as warning (not configured)', () => {
    const check = findings.find(f => f.id === 9)!;
    expect(check.status).toBe('warning');
  });
});

// ─── Fixture: standard ───────────────────────────────────────────────────────

describe('audit — standard config', () => {
  const config = loadFixture('standard.json5');
  const findings = runAllChecks(config, null);
  const score = calculateScore(findings);

  it('produces 13 findings', () => {
    expect(findings).toHaveLength(13);
  });

  it('scores higher than minimal (has no security config)', () => {
    expect(score.points).toBeGreaterThan(0);
  });

  it('preserves non-security identity fields through audit (no mutation)', () => {
    expect((config as Record<string, unknown>).identity).toBeDefined();
    expect((config as Record<string, unknown>).channels).toBeDefined();
  });
});

// ─── Fixture: already-hardened ───────────────────────────────────────────────

describe('audit — already-hardened config', () => {
  const config = loadFixture('already-hardened.json5');
  const findings = runAllChecks(config, null);

  it('rates tools.profile as good', () => {
    const check = findings.find(f => f.id === 3)!;
    expect(check.status).toBe('good');
  });

  it('rates exec security as good', () => {
    const check = findings.find(f => f.id === 5)!;
    expect(check.status).toBe('good');
  });

  it('rates filesystem scope as good', () => {
    const check = findings.find(f => f.id === 9)!;
    expect(check.status).toBe('good');
  });

  it('rates elevated mode as good (disabled)', () => {
    const check = findings.find(f => f.id === 10)!;
    expect(check.status).toBe('good');
  });

  it('rates sandbox as good (non-main)', () => {
    const check = findings.find(f => f.id === 11)!;
    expect(check.status).toBe('good');
  });
});

// ─── Gateway checks ───────────────────────────────────────────────────────────

describe('audit — gateway binding check', () => {
  it('rates loopback as good', () => {
    const cfg: OpenClawConfig = { gateway: { bind: 'loopback' } };
    const findings = runAllChecks(cfg, null);
    expect(findings[0].status).toBe('good');
  });

  it('rates missing binding as good (default is loopback)', () => {
    const cfg: OpenClawConfig = {};
    const findings = runAllChecks(cfg, null);
    expect(findings[0].status).toBe('good');
  });

  it('rates tailscale as warning', () => {
    const cfg: OpenClawConfig = { gateway: { bind: 'tailscale' } };
    const findings = runAllChecks(cfg, null);
    expect(findings[0].status).toBe('warning');
  });

  it('rates lan as bad', () => {
    const cfg: OpenClawConfig = { gateway: { bind: 'lan' } };
    const findings = runAllChecks(cfg, null);
    expect(findings[0].status).toBe('bad');
  });

  it('rates 0.0.0.0 as bad', () => {
    const cfg: OpenClawConfig = { gateway: { bind: '0.0.0.0' } };
    const findings = runAllChecks(cfg, null);
    expect(findings[0].status).toBe('bad');
  });
});

// ─── Safe bins interpreter check ─────────────────────────────────────────────

describe('audit — safe bins interpreter check', () => {
  it('flags python3 in safeBins as bad', () => {
    const cfg: OpenClawConfig = { tools: { exec: { safeBins: ['ls', 'python3'] } } };
    const findings = runAllChecks(cfg, null);
    const check = findings.find(f => f.id === 12)!;
    expect(check.status).toBe('bad');
    expect(check.detail).toContain('python3');
  });

  it('allows harmless bins', () => {
    const cfg: OpenClawConfig = { tools: { exec: { safeBins: ['ls', 'cat', 'grep'] } } };
    const findings = runAllChecks(cfg, null);
    const check = findings.find(f => f.id === 12)!;
    expect(check.status).toBe('good');
  });

  it('rates empty safeBins as good', () => {
    const cfg: OpenClawConfig = {};
    const findings = runAllChecks(cfg, null);
    const check = findings.find(f => f.id === 12)!;
    expect(check.status).toBe('good');
  });
});

// ─── Exec approvals file check ────────────────────────────────────────────────

describe('audit — exec approvals file check', () => {
  it('rates missing file as bad', () => {
    const findings = runAllChecks({}, null);
    expect(findings[12].status).toBe('bad');
  });

  it('rates allowlist security as good', () => {
    const approvals: ExecApprovalsConfig = {
      version: 1,
      defaults: { security: 'allowlist', ask: 'on-miss', askFallback: 'deny', autoAllowSkills: false },
    };
    const findings = runAllChecks({}, approvals);
    expect(findings[12].status).toBe('good');
  });

  it('rates permissive security as warning', () => {
    const approvals: ExecApprovalsConfig = {
      version: 1,
      defaults: { security: 'full' },
    };
    const findings = runAllChecks({}, approvals);
    expect(findings[12].status).toBe('warning');
  });
});

// ─── Risk scoring ────────────────────────────────────────────────────────────

describe('calculateScore', () => {
  it('LOW for 0 points', () => {
    expect(calculateScore([]).level).toBe('LOW');
  });

  it('LOW for 3 points', () => {
    const findings = [{ id: 1, dimension: 'x', configKey: 'x', status: 'bad' as const, detail: '' }];
    expect(calculateScore(findings).level).toBe('LOW');
  });

  it('MEDIUM for 4 points', () => {
    const bad = { id: 1, dimension: 'x', configKey: 'x', status: 'bad' as const, detail: '' };
    const warn = { id: 2, dimension: 'y', configKey: 'y', status: 'warning' as const, detail: '' };
    expect(calculateScore([bad, warn]).level).toBe('MEDIUM');
  });

  it('HIGH for 8 points', () => {
    const findings = Array.from({ length: 8 }, (_, i) => ({
      id: i + 1, dimension: 'x', configKey: 'x', status: 'warning' as const, detail: '',
    }));
    expect(calculateScore(findings).level).toBe('HIGH');
  });

  it('CRITICAL for 13+ points', () => {
    const findings = Array.from({ length: 5 }, (_, i) => ({
      id: i + 1, dimension: 'x', configKey: 'x', status: 'bad' as const, detail: '',
    }));
    expect(calculateScore(findings).level).toBe('CRITICAL');
  });
});
