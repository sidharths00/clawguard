# ClawGuard v0.1 — Build Specification

## What We're Building

An npm CLI tool called `clawguard` that does two things:

1. **`clawguard audit`** — Reads the user's OpenClaw config and produces a human-readable security risk report
2. **`clawguard apply <profile>`** — Applies an opinionated security profile by merging safe defaults into the user's existing OpenClaw config

That's it. No WebSocket connections, no real-time monitoring, no anomaly detection. Just config auditing and config hardening.

## Why This Matters

OpenClaw is an AI agent with shell access, file system access, browser control, and messaging capabilities — running on the user's own hardware with their own credentials. It has a rich security configuration surface (tool allow/deny lists, exec approval policies, sandbox modes, filesystem restrictions, etc.) but almost nobody configures any of it because:

- The defaults are permissive (tools run on the host with full access)
- The config surface is scattered across multiple docs and deeply nested
- The interactions between policy layers are complex
- Most users have a minimal config with just a model and channel setup

ClawGuard makes it one command to go from "wide open" to "sensibly hardened."

## Install & Usage

```bash
npm install -g clawguard

# See what's exposed
clawguard audit

# Fix it
clawguard apply cautious

# Undo it
clawguard revert
```

---

## Technical Context: How OpenClaw Config Works

ClawGuard needs to understand OpenClaw's configuration system to audit and modify it correctly.

### Config File Locations

```
~/.openclaw/
├── openclaw.json           # Main config (JSON5 format — comments + trailing commas OK)
├── exec-approvals.json     # Exec approval policies (standard JSON, optional file)
├── credentials/            # API keys
└── workspace/              # Agent working directory
    ├── AGENTS.md
    ├── SOUL.md
    ├── memory/
    ├── sessions/
    └── skills/
```

The config path can be overridden via:
- `OPENCLAW_CONFIG_PATH` env var
- `--profile` flag on OpenClaw CLI (changes the directory name)

### OpenClaw's Security Config Keys

These are the keys ClawGuard reads (for audit) and writes (for apply). Each is explained with what it does and what the safe vs. dangerous values are.

#### `tools.profile`
Sets a base tool allowlist. **Default: unset (equivalent to `"full"` — no restriction).**
- `"full"` — all tools available (dangerous)
- `"coding"` — development-focused subset
- `"messaging"` — chat/communication only (safest)

#### `tools.allow` / `tools.deny`
Explicit allow/deny lists. **Deny always wins over allow.**
```json5
{
  tools: {
    allow: ["web_search", "read"],     // only these tools available
    deny: ["exec", "browser", "gateway"]  // these blocked regardless
  }
}
```
Tool group shortcuts expand to multiple tools:
- `group:openclaw` — all built-in tools
- `group:runtime` — runtime tools
- `group:fs` — filesystem tools
- `group:sessions` — session management tools
- `group:memory` — memory tools

#### `tools.exec` (Exec Tool Controls)
Controls shell command execution. This is the highest-risk tool.
```json5
{
  tools: {
    exec: {
      security: "allowlist",     // "full" (no restriction) | "allowlist"
      ask: "on-miss",            // "off" | "on-miss" | "always"
      askFallback: "deny",       // "deny" | "allow"
      autoAllowSkills: false,    // whether skill-requested commands auto-approve
      applyPatch: {
        workspaceOnly: true      // restrict file patches to workspace only
      },
      safeBins: ["ls", "cat", "grep"],  // commands that bypass approval
    }
  }
}
```
**`security`:** `"full"` means any command runs. `"allowlist"` means only approved commands run.
**`ask`:** `"off"` = trust allowlist silently. `"on-miss"` = prompt user if command not in allowlist. `"always"` = prompt for everything.
**`askFallback`:** What happens when a prompt goes unanswered. `"deny"` is safe, `"allow"` is dangerous.
**`autoAllowSkills`:** If `true`, commands requested by installed skills run without approval. Dangerous because skills can be malicious (see Cisco's findings on the "What Would Elon Do?" skill).
**`safeBins`:** Commands that bypass approval. CRITICAL: never include interpreters (`python3`, `node`, `bash`) — they execute arbitrary code.

#### `tools.fs.workspaceOnly`
Restricts file read/write/edit operations to the workspace directory. **Default: false (unrestricted).**
- `true` — agent can only touch files in `~/.openclaw/workspace/`
- `false` — agent can read/write anywhere the OS user can

#### `tools.elevated`
Controls "elevated mode" — an escape hatch that lets sandboxed agents execute on the host.
```json5
{
  tools: {
    elevated: {
      enabled: false   // safest: disable entirely
      // OR:
      enabled: true,
      allowFrom: { whatsapp: ["+15555550123"] }  // restrict to specific users
    }
  }
}
```
When `enabled: true` without `allowFrom`, ANY authorized sender can run commands directly on the host. `/elevated full` skips all approval prompts.

#### `agents.defaults.sandbox`
Docker-based isolation for agent sessions.
```json5
{
  agents: {
    defaults: {
      sandbox: {
        mode: "non-main",    // "off" | "non-main" | "all"
        docker: {
          image: "openclaw-sandbox:bookworm-slim",
          network: "none",        // network isolation
          readOnlyRoot: true
        },
        workspaceAccess: "ro"     // read-only workspace
      }
    }
  }
}
```
**`mode`:** `"off"` = no sandboxing (default). `"non-main"` = sandbox group/channel sessions. `"all"` = sandbox everything.

#### `gateway.bind`
Controls network binding. **Default: `"loopback"` (localhost only — safe).**
- `"loopback"` — only accessible from localhost
- `"tailscale"` — accessible on tailnet
- `"lan"` or `"0.0.0.0"` — accessible from network (dangerous)

#### `gateway.auth`
Gateway authentication.
```json5
{
  gateway: {
    auth: {
      mode: "token",
      token: "your-secret-token-here"  // should be ≥24 chars
    }
  }
}
```

#### Channel DM Policies
Per-channel message access control.
```json5
{
  channels: {
    whatsapp: {
      dmPolicy: "pairing",          // "open" | "pairing" | "allowlist"
      allowFrom: ["+15555550123"]
    }
  }
}
```
- `"open"` — anyone can message the bot (dangerous)
- `"pairing"` — unknown senders get a pairing code
- `"allowlist"` — only listed senders accepted

#### `browser.enabled`
Whether the browser automation tool is available. **Default: `true`.**

### `exec-approvals.json` (Separate File)

Per-agent exec approval policies. This is a separate JSON file (not JSON5) at `~/.openclaw/exec-approvals.json`.

```json
{
  "version": 1,
  "defaults": {
    "security": "allowlist",
    "ask": "on-miss",
    "askFallback": "deny",
    "autoAllowSkills": false
  },
  "agents": {
    "main": {
      "security": "allowlist",
      "ask": "on-miss",
      "allowlist": [
        { "pattern": "/usr/bin/ls" },
        { "pattern": "/usr/bin/cat" },
        { "pattern": "/usr/bin/grep" },
        { "pattern": "/usr/bin/git" }
      ]
    }
  }
}
```

### Policy Resolution Order

OpenClaw resolves tool policies in this order (later overrides earlier):
1. Tool profile → base allowlist
2. Provider tool profile → provider-specific narrowing
3. Global allow/deny
4. Per-agent overrides
5. Sandbox overrides

**Deny always wins.**

### Hot Reload

OpenClaw watches `openclaw.json` and hot-reloads on changes. Tool permissions apply immediately without restarting the gateway. The default reload mode is `"hybrid"`.

This means ClawGuard can just write the file and changes take effect — no need to restart anything.

---

## Command 1: `clawguard audit`

### What It Does

Reads the user's OpenClaw config files, checks security-relevant keys, and prints a risk report.

### Checks to Perform

| # | Dimension | Config Key(s) | ✅ Good | ⚠️ Warning | ❌ Bad |
|---|-----------|--------------|---------|-----------|--------|
| 1 | Gateway binding | `gateway.bind` | `"loopback"` | `"tailscale"` | `"lan"` or `"0.0.0.0"` |
| 2 | Gateway auth | `gateway.auth.mode` + `.token` | Token set, ≥24 chars | Token set but <24 chars | No auth configured |
| 3 | Tool profile | `tools.profile` | `"messaging"` or `"coding"` | Unset (defaults to `full`) | Explicitly `"full"` |
| 4 | Tool deny list | `tools.deny` | High-risk tools denied (`exec`, `gateway`, `browser`) | Partially configured | Empty or unset |
| 5 | Exec security | `tools.exec.security` | `"allowlist"` | Unset (defaults to `full`) | `"full"` explicitly |
| 6 | Exec ask mode | `tools.exec.ask` | `"always"` or `"on-miss"` | Unset | `"off"` |
| 7 | Exec fallback | `tools.exec.askFallback` | `"deny"` | Unset | `"allow"` |
| 8 | Auto-allow skills | `tools.exec.autoAllowSkills` | `false` | Unset | `true` |
| 9 | Filesystem scope | `tools.fs.workspaceOnly` | `true` | Unset (defaults to `false`) | `false` explicitly |
| 10 | Elevated mode | `tools.elevated.enabled` | `false` | `true` with `allowFrom` set | `true` without `allowFrom` |
| 11 | Sandbox mode | `agents.defaults.sandbox.mode` | `"all"` or `"non-main"` | Unset (defaults to `off`) | `"off"` explicitly |
| 12 | Safe bins | `tools.exec.safeBins` | No interpreters listed | Default list only | Contains `python3`, `node`, `bash`, or `ruby` |
| 13 | Exec approvals file | File existence + content | `exec-approvals.json` exists with `"allowlist"` security | File exists but permissive | File does not exist |

Note: Channel DM policies and `gateway.bind` are reported but ClawGuard does NOT modify them in `apply` (they're deployment-specific). ClawGuard only warns about them.

### Risk Score

Simple weighted scoring:
- Each ❌ finding = 3 points
- Each ⚠️ finding = 1 point
- Score 0-3: LOW risk
- Score 4-7: MEDIUM risk
- Score 8-12: HIGH risk
- Score 13+: CRITICAL risk

### Output Format

Default: colored terminal output.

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

Flags:
- `--json` — output as JSON (for scripting)
- `--config <path>` — use a specific config file path

### Error Handling

- If `openclaw.json` doesn't exist at the expected path, print a clear error: "OpenClaw config not found at ~/.openclaw/openclaw.json. Is OpenClaw installed? Use --config to specify a custom path."
- If `openclaw.json` is malformed JSON5, print the parse error with line number.
- If `exec-approvals.json` doesn't exist, that's a finding (not an error).

---

## Command 2: `clawguard apply <profile>`

### What It Does

Applies a named security profile by merging security-related config keys into the user's existing `openclaw.json`. Also creates/updates `exec-approvals.json`.

### Available Profiles

#### `cautious`

*"I want my claw to be useful but not dangerous."*
Best for: Developers who use OpenClaw for coding/productivity and want sensible defaults.

Writes to `openclaw.json` (merged):
```json5
{
  tools: {
    profile: "coding",
    deny: ["gateway"],
    fs: { workspaceOnly: true },
    exec: {
      applyPatch: { workspaceOnly: true },
      security: "allowlist",
      ask: "on-miss",
      askFallback: "deny",
      autoAllowSkills: false,
      safeBins: [
        "ls", "cat", "grep", "head", "tail", "find", "wc", "sort",
        "git", "npm", "pnpm", "date", "echo", "pwd", "which",
        "env", "uname", "whoami", "df", "du", "file", "stat",
        "diff", "tr", "sed", "awk", "cut", "tee", "xargs"
      ]
    },
    elevated: { enabled: false }
  },
  agents: {
    defaults: {
      sandbox: { mode: "non-main" }
    }
  }
}
```

Writes to `exec-approvals.json` (created if missing, merged if exists):
```json
{
  "version": 1,
  "defaults": {
    "security": "allowlist",
    "ask": "on-miss",
    "askFallback": "deny",
    "autoAllowSkills": false
  }
}
```

#### `lockdown`

*"I don't fully trust this yet."*
Best for: New users evaluating OpenClaw, or maximum safety.

Writes to `openclaw.json`:
```json5
{
  tools: {
    profile: "messaging",
    deny: ["exec", "process", "browser", "gateway", "cron"],
    fs: { workspaceOnly: true },
    exec: {
      security: "deny",
      ask: "always",
      askFallback: "deny",
      autoAllowSkills: false
    },
    elevated: { enabled: false }
  },
  agents: {
    defaults: {
      sandbox: {
        mode: "all",
        docker: { network: "none", readOnlyRoot: true }
      }
    }
  }
}
```

Writes to `exec-approvals.json`:
```json
{
  "version": 1,
  "defaults": {
    "security": "deny",
    "ask": "always",
    "askFallback": "deny",
    "autoAllowSkills": false
  }
}
```

#### `developer`

*"I know what I'm doing, just protect me from mistakes."*
Best for: Experienced developers who need shell access but want guardrails.

Writes to `openclaw.json`:
```json5
{
  tools: {
    profile: "coding",
    deny: ["gateway"],
    fs: { workspaceOnly: true },
    exec: {
      applyPatch: { workspaceOnly: true },
      security: "allowlist",
      ask: "on-miss",
      askFallback: "deny",
      autoAllowSkills: false,
      safeBins: [
        "ls", "cat", "grep", "head", "tail", "find", "wc", "sort",
        "git", "npm", "pnpm", "yarn", "npx", "tsc", "eslint",
        "prettier", "jest", "vitest", "cargo", "rustc", "go", "make",
        "cmake", "docker", "kubectl", "date", "echo", "pwd",
        "which", "env", "uname", "whoami", "df", "du", "file", "stat",
        "diff", "tr", "sed", "awk", "cut", "tee", "xargs", "jq",
        "curl", "wget", "ssh", "scp", "rsync"
      ]
    },
    elevated: { enabled: false }
  },
  agents: {
    defaults: {
      sandbox: { mode: "non-main" }
    }
  }
}
```

Writes to `exec-approvals.json`:
```json
{
  "version": 1,
  "defaults": {
    "security": "allowlist",
    "ask": "on-miss",
    "askFallback": "deny",
    "autoAllowSkills": false
  }
}
```

#### `paranoid`

*"Every action requires my approval."*
Best for: Testing untrusted skills, maximum control.

Writes to `openclaw.json`:
```json5
{
  tools: {
    deny: ["gateway", "cron"],
    fs: { workspaceOnly: true },
    exec: {
      security: "allowlist",
      ask: "always",
      askFallback: "deny",
      autoAllowSkills: false
    },
    elevated: { enabled: false }
  },
  agents: {
    defaults: {
      sandbox: {
        mode: "all",
        scope: "session",
        docker: { network: "none", readOnlyRoot: true },
        workspaceAccess: "ro"
      }
    }
  }
}
```

Writes to `exec-approvals.json`:
```json
{
  "version": 1,
  "defaults": {
    "security": "allowlist",
    "ask": "always",
    "askFallback": "deny",
    "autoAllowSkills": false
  }
}
```

### Config Merge Rules

**CRITICAL: ClawGuard must NEVER overwrite the entire `openclaw.json`.** Users have channel configs, model configs, identity settings, cron jobs, etc.

**Keys ClawGuard WRITES (security keys only):**
- `tools.profile`
- `tools.deny`
- `tools.fs`
- `tools.exec`
- `tools.elevated`
- `agents.defaults.sandbox`

**Keys ClawGuard NEVER TOUCHES:**
- `identity`
- `agent.model` / `agent.workspace`
- `agents.list` (per-agent configs — too risky to modify)
- `agents.defaults.model` / `agents.defaults.workspace`
- `channels` (all channel config)
- `models` / `models.providers`
- `gateway.port` / `gateway.bind` / `gateway.auth` (warns in audit, doesn't change)
- `cron`
- `hooks`
- `env`
- `meta`
- `wizard`
- `bindings`
- `memory`
- `session`

**Merge behavior for `tools.deny`:** ADDITIVE. If user already has `deny: ["foo"]` and the profile has `deny: ["exec", "gateway"]`, the result is `deny: ["foo", "exec", "gateway"]` (deduplicated).

**Merge behavior for everything else:** REPLACE at the key level. The profile's value for `tools.exec` replaces the existing `tools.exec` entirely (since partial merging of nested exec config could leave dangerous gaps).

### Workflow

1. Locate `openclaw.json` (check `OPENCLAW_CONFIG_PATH`, then `~/.openclaw/openclaw.json`)
2. Parse it as JSON5
3. Create backup at `~/.openclaw/backups/openclaw.json.<timestamp>`
4. Show the user what will change (diff summary)
5. Ask for confirmation (unless `--yes` flag)
6. Deep merge security keys from the profile into the existing config
7. Write the merged config back as JSON5 (preserving comments if possible, otherwise as formatted JSON5)
8. Create or update `exec-approvals.json` (backup first if it exists)
9. Print confirmation with summary of changes

### CLI Flags

```bash
clawguard apply <profile>        # cautious | lockdown | developer | paranoid
clawguard apply <profile> --yes  # skip confirmation
clawguard apply <profile> --dry-run  # show what would change, don't write
clawguard apply <profile> --config <path>  # custom config path
```

### Output

```
🛡️  ClawGuard Apply — cautious profile
══════════════════════════════════════════════════

Config: ~/.openclaw/openclaw.json
Backup: ~/.openclaw/backups/openclaw.json.1708710622

Changes:
  tools.profile           (unset) → "coding"
  tools.deny              (unset) → ["gateway"]
  tools.fs.workspaceOnly  (unset) → true
  tools.exec.security     (unset) → "allowlist"
  tools.exec.ask          (unset) → "on-miss"
  tools.exec.askFallback  (unset) → "deny"
  tools.exec.autoAllowSkills  (unset) → false
  tools.exec.safeBins     (unset) → [26 commands]
  tools.elevated.enabled  true → false
  agents.defaults.sandbox.mode  (unset) → "non-main"

Created: ~/.openclaw/exec-approvals.json

Apply these changes? [Y/n]

✅ Profile applied. Run `clawguard audit` to verify.
   To undo: `clawguard revert`
```

---

## Command 3: `clawguard revert`

### What It Does

Restores `openclaw.json` and `exec-approvals.json` from the most recent ClawGuard backup.

### Workflow

1. Find the most recent backup in `~/.openclaw/backups/` matching `openclaw.json.*`
2. Show the user which backup will be restored and when it was created
3. Ask for confirmation
4. Copy the backup over `openclaw.json`
5. If there's a matching `exec-approvals.json.*` backup, restore that too
6. Print confirmation

### CLI Flags

```bash
clawguard revert                    # restore most recent backup
clawguard revert --list             # list available backups
clawguard revert --backup <path>    # restore a specific backup
clawguard revert --yes              # skip confirmation
```

---

## Tech Stack

- **Language:** TypeScript
- **Runtime:** Node.js ≥18 (same as OpenClaw requires)
- **Published as:** `clawguard` on npm
- **Dependencies (keep minimal):**
  - `json5` — parse and stringify JSON5 (OpenClaw's config format)
  - `commander` — CLI argument parsing
  - `chalk` — terminal colors
  - `zod` — schema validation for profiles and config

That's it. No WebSocket libraries, no YAML parsers, no heavy frameworks. This is a config management tool.

## Project Structure

```
clawguard/
├── package.json
├── tsconfig.json
├── README.md
├── src/
│   ├── index.ts                  # CLI entry point (commander setup)
│   ├── commands/
│   │   ├── audit.ts              # clawguard audit
│   │   ├── apply.ts              # clawguard apply <profile>
│   │   └── revert.ts             # clawguard revert
│   ├── config/
│   │   ├── reader.ts             # Find and parse openclaw.json
│   │   ├── writer.ts             # Write config with backup creation
│   │   ├── merger.ts             # Merge security keys into existing config
│   │   └── paths.ts              # Resolve OpenClaw file paths
│   ├── audit/
│   │   ├── checks.ts             # Individual security checks (the 13 dimensions)
│   │   ├── scorer.ts             # Risk score calculation
│   │   └── reporter.ts           # Format and print audit results
│   ├── profiles/
│   │   ├── index.ts              # Profile registry (name → config object)
│   │   ├── cautious.ts
│   │   ├── lockdown.ts
│   │   ├── developer.ts
│   │   └── paranoid.ts
│   └── utils/
│       ├── format.ts             # chalk helpers, box drawing, etc.
│       └── backup.ts             # Backup creation and listing
└── test/
    ├── audit.test.ts
    ├── merger.test.ts
    └── fixtures/
        ├── minimal.json5         # Minimal user config (model + channel only)
        ├── standard.json5        # Typical config with some settings
        └── already-hardened.json5 # Config that's already been secured
```

## Test Fixtures

The test suite should include these representative OpenClaw configs:

**`minimal.json5`** — What most new users have:
```json5
{
  agent: { model: "anthropic/claude-sonnet-4-5" },
  channels: { whatsapp: { allowFrom: ["+15555550123"] } }
}
```

**`standard.json5`** — A user with some config but no security hardening:
```json5
{
  meta: { lastTouchedVersion: "2026.2.6-3" },
  identity: { name: "Molty", emoji: "🦞" },
  agent: {
    workspace: "~/.openclaw/workspace",
    model: { primary: "anthropic/claude-sonnet-4-5", fallbacks: ["openai/gpt-5-mini"] },
    elevated: { enabled: true },
    heartbeat: { every: "30m" }
  },
  channels: {
    whatsapp: { allowFrom: ["+15555550123"], dmPolicy: "pairing" },
    telegram: { enabled: true, dmPolicy: "pairing" }
  },
  models: {
    providers: {
      openrouter: { apiKey: "env:OPENROUTER_API_KEY" }
    }
  }
}
```

**`already-hardened.json5`** — A user who's already configured security:
```json5
{
  agent: { model: "anthropic/claude-opus-4-6" },
  tools: {
    profile: "coding",
    deny: ["gateway", "browser"],
    exec: { security: "allowlist", ask: "always", askFallback: "deny" },
    fs: { workspaceOnly: true },
    elevated: { enabled: false }
  },
  agents: { defaults: { sandbox: { mode: "non-main" } } },
  channels: { whatsapp: { allowFrom: ["+15555550123"] } }
}
```

Tests should verify:
1. Audit correctly identifies risks in each fixture
2. Merge preserves all non-security keys (identity, channels, models, etc.)
3. Merge is additive for `tools.deny`
4. Applying a profile to an already-hardened config doesn't break anything
5. Revert restores the original config exactly
6. JSON5 parsing handles comments and trailing commas
7. Missing files produce clear errors, not crashes
