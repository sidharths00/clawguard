# 🛡️ ClawGuard

Security auditor and hardener for [OpenClaw](https://openclaw.ai) AI agent configs.

OpenClaw ships with permissive defaults — tools run on your host with full access, no exec approval required, no filesystem restrictions. ClawGuard makes it one command to go from wide open to sensibly hardened.

```bash
npm install -g clawguard

clawguard audit          # see what's exposed
clawguard apply cautious # fix it
clawguard revert         # undo it
```

---

## Commands

### `clawguard audit`

Reads your OpenClaw config and prints a risk report across 13 security dimensions.

```
🛡️  ClawGuard Audit
══════════════════════════════════════════════════

Config: ~/.openclaw/openclaw.json

  ✅ Gateway binding          loopback
  ✅ Gateway auth              token (48 chars)
  ❌ Tool profile              full (unrestricted)
  ❌ Tool deny list            not configured
  ❌ Exec security             not configured (defaults to full)
  ❌ Exec ask mode             not configured
  ⚠️  Exec fallback            not configured
  ❌ Auto-allow skills         true
  ❌ Filesystem scope          unrestricted
  ⚠️  Elevated mode             enabled (allowFrom configured)
  ⚠️  Sandbox mode              off (default)
  ✅ Safe bins                 no interpreters
  ❌ Exec approvals file       not found

Risk: HIGH (17 points)

Run `clawguard apply cautious` to harden, or `clawguard apply --help` for options.
```

**Flags:**

| Flag | Description |
|------|-------------|
| `--config <path>` | Path to `openclaw.json` or its directory |
| `--json` | Output as JSON for scripting |
| `--fail-on <level>` | Exit 1 when risk reaches this level: `LOW` \| `MEDIUM` \| `HIGH` \| `CRITICAL` \| `never` (default: `MEDIUM`) |

**CI usage:**
```bash
# Fail the pipeline if risk is MEDIUM or above (default)
clawguard audit

# Only fail on HIGH or above
clawguard audit --fail-on HIGH

# Always exit 0 (informational only)
clawguard audit --fail-on never
```

---

### `clawguard apply <profile>`

Merges a security profile into your existing config. Never overwrites channel configs, model settings, identity, or any other non-security keys.

```bash
clawguard apply cautious    # sensible defaults for most users
clawguard apply lockdown    # maximum restriction
clawguard apply developer   # shell access with guardrails
clawguard apply paranoid    # every action requires approval
```

A timestamped backup is created before every write. Run `clawguard revert` to undo.

**Flags:**

| Flag | Description |
|------|-------------|
| `--config <path>` | Path to `openclaw.json` or its directory |
| `-y, --yes` | Skip confirmation prompt |
| `--dry-run` | Show what would change without writing |

---

### `clawguard revert`

Restores `openclaw.json` (and `exec-approvals.json` if applicable) from the most recent ClawGuard backup.

```bash
clawguard revert              # restore most recent backup
clawguard revert --list       # list available backups
clawguard revert --backup <path>  # restore a specific backup
```

**Flags:**

| Flag | Description |
|------|-------------|
| `--config <path>` | Path to `openclaw.json` or its directory |
| `-y, --yes` | Skip confirmation prompt |
| `--list` | List available backups |
| `--backup <path>` | Restore a specific backup file |

---

## Profiles

### `cautious` — *I want my claw to be useful but not dangerous.*

Best for developers who use OpenClaw for coding and productivity.

- Tool profile: `coding`
- Denies: `gateway`
- Exec: `allowlist` security, prompt on unknown commands, deny on timeout
- Filesystem: workspace-only
- Elevated mode: disabled
- Sandbox: `non-main` sessions

### `lockdown` — *I don't fully trust this yet.*

Best for new users evaluating OpenClaw, or when maximum safety is needed.

- Tool profile: `messaging`
- Denies: `exec`, `process`, `browser`, `gateway`, `cron`
- Exec: `deny` security (all commands blocked), always prompt
- Filesystem: workspace-only
- Sandbox: `all` sessions, Docker network isolation, read-only root

### `developer` — *I know what I'm doing, just protect me from mistakes.*

Best for experienced developers who need broad shell access.

- Tool profile: `coding`
- Denies: `gateway`
- Exec: `allowlist` with an extended safe-bins list (includes `docker`, `kubectl`, `cargo`, `curl`, etc.)
- Filesystem: workspace-only
- Sandbox: `non-main` sessions

### `paranoid` — *Every action requires my approval.*

Best for testing untrusted skills or when you want maximum visibility.

- Denies: `gateway`, `cron`
- Exec: `allowlist` security, **always** prompt (even for listed commands)
- Filesystem: workspace-only, read-only workspace in sandbox
- Sandbox: `all` sessions, per-session scope, Docker network isolation

---

## What ClawGuard audits

| # | Dimension | Safe | Unsafe |
|---|-----------|------|--------|
| 1 | Gateway binding | `loopback` | `lan` / `0.0.0.0` |
| 2 | Gateway auth | Token ≥ 24 chars | No auth |
| 3 | Tool profile | `coding` or `messaging` | `full` or unset |
| 4 | Tool deny list | Denies `exec`, `gateway`, `browser` | Empty |
| 5 | Exec security | `allowlist` | `full` or unset |
| 6 | Exec ask mode | `on-miss` or `always` | `off` |
| 7 | Exec fallback | `deny` | `allow` |
| 8 | Auto-allow skills | `false` | `true` |
| 9 | Filesystem scope | `workspaceOnly: true` | Unrestricted |
| 10 | Elevated mode | Disabled | Enabled without `allowFrom` |
| 11 | Sandbox mode | `non-main` or `all` | `off` |
| 12 | Safe bins | No interpreters | Contains `python3`, `node`, `bash`, etc. |
| 13 | Exec approvals file | Exists with `allowlist` security | Missing |

**Risk scoring:** ❌ bad = 3 pts · ⚠️ warning = 1 pt · LOW ≤ 3 · MEDIUM ≤ 7 · HIGH ≤ 12 · CRITICAL 13+

---

## Config file locations

ClawGuard reads from `~/.openclaw/openclaw.json` by default. Override with:

- `--config <path>` flag on any command
- `OPENCLAW_CONFIG_PATH` environment variable

Backups are written to `~/.openclaw/backups/`.

---

## What ClawGuard never touches

When applying a profile, ClawGuard only writes security-related keys. It will never modify:

`identity` · `channels` · `models` · `gateway.bind` · `gateway.auth` · `gateway.port` · `agent` · `agents.list` · `cron` · `hooks` · `env` · `meta` · `bindings` · `memory` · `session`

---

## Install

```bash
npm install -g clawguard
```

Requires Node.js ≥ 18.

---

## License

MIT
