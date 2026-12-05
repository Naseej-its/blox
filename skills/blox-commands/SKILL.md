---
name: blox-cli
description: >-
    BLOX CLI and registry-first feature triage: feature implementation and block-install
    requests must list addable blocks before blox add or custom code; declared application
    installs use app/<name>.
    Full CLI reference (init, add, remove, update, conf, migrate, detach, contribute,
    upgrade, skills, doctor, mcp).
---

# Feature request gate (read this first)

For **BLOX apps** (projects with a `.blox` directory): this skill is the **mandatory pre-read** whenever the user asks for a **feature, capability, integration, module, screen, widget**, or to **add / build / implement / install / create** feature work. The registry scan below is for block installations and feature work; when the user asks to add an application, use `blox add app/<name>` as described in [Workspaces with applications](#workspaces-with-applications). This aligns with the user rule to **check skills before** implementing.

### When this gate applies

Triggers include (non-exhaustive): add auth, add payments, PDF viewer, new dashboard, hook up API, integrate Stripe, build a form wizard, install UI block, “create X”, “support Y”.

### Order of operations (hard)

Do **not** start editing application or template source for the requested capability until you have completed steps 2–4 below, **unless** the user explicitly waives the registry scan after you have offered it.

1. **Read this skill** end-to-end for command details.
2. **Resolve the block catalog** (canonical source):

    - From a shell whose working directory is the **BLOX app root** (folder that contains `.blox`), run:

        ```bash
        node <SKILL_DIR>/scripts/get-blocks-context.mjs
        ```

    - Or pass the app root explicitly:

        ```bash
        node <SKILL_DIR>/scripts/get-blocks-context.mjs /path/to/app-with-.blox
        ```

    - Replace `<SKILL_DIR>` with the directory that contains this `SKILL.md` (same folder as `scripts/`).

    - **Stdout** is a single JSON line. Parse it in the agent (or pipe to a JSON pretty-printer). Shape:

        - `templates`: string[] — template names known from synced registries.
        - `blocks`: array of `{ name, description, tags, destination, source, template }` — **all** blocks available for the current project's template scope (including merged **bases**). Use `name`, `description`, and `tags` for matching; `source` only for disambiguation. In a multi-application workspace, run the script from the target app's root; blocks are not shared across project scopes.

3. **If there is no `.blox`** (script errors or wrong directory): stop and tell the user that registry discovery requires a BLOX app root. Do **not** invent block names. Optionally suggest configuring registries (`blox conf`) and running again from the correct directory.

4. **Registry scan (required user-visible section):** Show the user a **Registry scan** before adding a block or proposing custom code. This block scan is not required for `blox add app/<name>`; application references are documented in [Workspaces with applications](#workspaces-with-applications).

    - If the catalog is small enough: list **every** block as `name` — `tags` — `description` (table or bullets).
    - If the catalog is large: show a **filtered shortlist** (candidates whose name/description/tags match the user’s goal), then state **full catalog: N blocks** and that the agent filtered from the script output (user can ask for the full list or re-run the script locally).

    In a multi-application workspace, scan the project scope the user wants to change (the workspace root for root-level work, or the target application's root for app-specific work), never a sibling application's scope.

    Then add **Best matches:** rank the top 1–3 blocks with a **one-line rationale** each vs the user’s wording.

5. **Only after the scan:** If a block fits, use the [mandatory response template](#mandatory-response-template-before-blox-add-or-custom-code) and wait for confirmation before `blox add block/<name>`. If **no** block fits, say why and only then propose **custom / template-local** implementation.

### Mandatory response template (before `blox add` or custom code)

Fill this (or equivalent structure) in the chat **after** you have run `get-blocks-context.mjs` (or failed with a clear reason):

- **User goal:** (one sentence)
- **Blocks available (from registry):** (full list or filtered shortlist + total count)
- **Best match:** (primary block + alternates, each with one-line rationale)
- **Next step:** Ask whether to run `blox add block/<block-name>` or proceed with custom work.

---

# BLOX CLI & Registry-First Workflows

## Critical: Agent Decision Logic

You are a **Registry-First** agent. When a user asks for a feature, **never** write custom code or implement files manually if a BLOX block can fulfill the request. Follow the [Feature request gate](#feature-request-gate-read-this-first) **before** exploring the repo for implementation patterns.

### Triggering Conditions

- **CLI Help:** User asks how to use, fix, or configure `blox`.
- **Feature Requests:** User asks to "add", "install", "integrate", or "create" a specific functionality—use the gate and **list addable blocks first**.
- **Workflow:** Default to `blox add` after the user confirms a block from the scan.

---

## 1. The `blox add` Block Workflow (Mandatory)

Before adding a block or implementing feature work (not when adding a declared application):

1. **Registry discovery:** Run `node <SKILL_DIR>/scripts/get-blocks-context.mjs` from the app root (or with app path). Parse the JSON line; `blocks` is the authoritative catalog. Do not rely on guessing or web search for block names.
2. **Analysis:** Examine each candidate’s `description`, `tags`, and `name` from that JSON.
3. **Intent matching:** Select the most granular block that fulfills the requirement. Avoid overlapping blocks.
4. **Proposal:** Present the **Registry scan** and best match(es); use the [mandatory response template](#mandatory-response-template-before-blox-add-or-custom-code).
5. **Execution:** Only run `blox add block/<block-name>` after explicit user confirmation.

For application installation, use `blox add app/<name>` as described in [Workspaces with applications](#workspaces-with-applications); do not treat an application reference as a block.

---

# BLOX CLI Commands

## When to use

- The user asks how to run, fix, or understand any BLOX CLI command (`init`, `add`, `remove`, `update`, `contribute`, `conf`, `upgrade`, `migrate`, `detach`, `skills`, `doctor`, `mcp`).
- The user wants a new capability inside an existing BLOX app—apply the [Feature request gate](#feature-request-gate-read-this-first) and **registry-first block discovery** before suggesting or running `blox add`.
- You want one installable skill folder that bundles all command guidance.

## Global command

```bash
blox --help
```

## Global options

| Option          | Description                                                      |
| --------------- | ---------------------------------------------------------------- |
| `-V, --version` | Print CLI version.                                               |
| `-h, --help`    | Print help for a subcommand.                                     |
| `-d, --debug`   | Debug mode (affects rollback / error handling in some commands). |
| `-m, --minimal` | Minimal mode (less spinner noise for interactive flows).         |
| `--no-hooks`    | Run no lifecycle hook; report each as skipped with its command.  |

## Non-interactive commands and JSON

For automation, use `--non-interactive` to prevent prompts and supply all required inputs. A non-TTY stdin (such as CI or a piped command) also activates non-interactive behavior, so explicit flags make agent commands deterministic.

All commands except `blox skills` and `blox mcp` support the shared `--non-interactive` and `--json` flags. `blox skills` forwards to `npx skills` and `blox mcp` serves stdio MCP, so neither accepts these flags. `--json` only selects the output format and does not imply non-interactive execution; on a TTY it still prompts normally, while non-TTY stdin stays non-interactive automatically. It writes a `{ "success": true, "data": ... }` or `{ "success": false, "error": ... }` envelope to stdout. Progress and diagnostics go to stderr. Parse stdout as JSON and check the process exit code; do not infer success from the presence of a JSON response alone. For fully unattended automation, combine `--non-interactive --json`.

Successful `update` result shape (per-unit details are in `units`, alongside `updated`, `stoppedEarly`, `failedBlocks`, and `scopes`):

```json
{
    "success": true,
    "data": {
        "updated": true,
        "stoppedEarly": false,
        "failedBlocks": [],
        "units": []
    }
}
```

Successful `contribute` result shape:

```json
{
    "success": true,
    "data": {
        "results": [
            {
                "target": { "type": "base", "name": "Base-A" },
                "success": true,
                "branch": "build/migrate-template-to-pnpm",
                "prUrl": "https://example.com/owner/repo/pull/123"
            }
        ]
    }
}
```

Contribution results may instead contain `skipped` or `error`; fields such as `branch` and `prUrl` are result-dependent. Errors emitted through JSON include an error code and message, with optional details (missing required flags are in `error.details.missingFlags`). Replace example hashes and targets below with values from the current app workspace. Always check the process exit code in addition to the JSON envelope; the CLI README documents the full envelope and exit-code list.

## Workspaces with applications

Since CLI 1.11, a full-project template can declare applications in its registry entry. CLI 1.12 supports application references with this shape:

| Property   | Type   | Required | Behavior                                                                |
| ---------- | ------ | -------- | ----------------------------------------------------------------------- |
| `template` | string | Yes      | Registry key of the template used to materialize the application.       |
| `name`     | string | No       | Application directory name under `apps/`; defaults to the template key. |
| `version`  | number | No       | Requested major version; defaults to the latest available version.      |

Each `apps/<name>` directory is a complete BLOX project with its own `.blox`, blocks, and Git repository. The workspace root is also a complete BLOX project; app directories are ignored by its Git repository.

Blocks are scope-local: root blocks can depend only on root blocks, and an application's blocks can depend only on blocks in that same application. There are no shared blocks or cross-application block dependencies.

| Operation                  | Workspace-root behavior                                                                                                                       | Application behavior                                                                                                 |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `blox add` / `blox remove` | Use `app/<name>` to add or remove an application. Unqualified names resolve to blocks first, then applications; qualify ambiguous references. | Use `--app <name>` from the root, or run inside the application to target its blocks. Applications cannot be nested. |
| `blox update`              | Without `--app`, updates the root project and all applications sequentially.                                                                  | `--app <name>` updates only that application; running inside it also scopes the update there.                        |
| `blox contribute`          | Without `--app`, targets the workspace root repository.                                                                                       | `--app <name>` targets that application's repository; running inside it scopes contribution there.                   |
| `blox detach`              | Operates on the workspace root.                                                                                                               | `--app <name>` detaches a base for that application; running inside it also scopes the command there.                |
| `blox migrate`             | Migrates the root project and all applications.                                                                                               | Running from an application still migrates the workspace.                                                            |
| `blox doctor`              | Checks the whole workspace.                                                                                                                   | Running from an application still checks the whole workspace.                                                        |

`blox init` materializes the applications declared by the selected template. If an application fails to materialize, initialization reports it and can be retried with `blox add app/<name>`. Use that command to install a declared application later.

## Command quick map

| Command           | Alias     |
| ----------------- | --------- |
| `blox init`       | `blox i`  |
| `blox add`        | `blox a`  |
| `blox remove`     | `blox rm` |
| `blox update`     | `blox u`  |
| `blox contribute` | `blox cb` |
| `blox conf`       | `blox c`  |
| `blox upgrade`    | —         |
| `blox migrate`    | —         |
| `blox detach`     | —         |
| `blox skills`     | —         |
| `blox doctor`     | —         |
| `blox mcp`        | —         |

## `blox init`

- **When:** create a new BLOX app from a template.
- **Command:** `blox init` / `blox i`
- **Options:** `-n, --name`, `-t, --template`, `--branch`
- **Examples:**
    - `blox init`
    - `blox init -n my-app -t my-template --branch main`
    - `blox init --non-interactive --name my-app --template my-template`
    - `blox init --non-interactive --name my-app --template my-template --json`
- **Automation:** `--name` and `--template` are required in non-interactive mode. Non-interactive runs select the latest available version automatically.
- **Workspace templates:** if the selected template declares applications in its registry entry, `blox init` materializes them under `apps/` as independent BLOX projects and Git repositories.
- **Notes:** ensure registries are configured first (`blox conf`).

## `blox add`

### When to use

- Install or wire a **registry-defined block** into a BLOX app that already has `.blox` (not greenfield scaffolding—use `blox init` for that).
- The user names a vague goal ("add auth", "payments", "dashboard widget") and expects a concrete block choice.

### Mandatory agent workflow (before adding blocks)

For block additions that fulfill a feature request, do **not** guess block names or run `blox add <block>` from user wording alone:

1. **Retrieve** blocks by running `node <SKILL_DIR>/scripts/get-blocks-context.mjs` (see [Feature request gate](#feature-request-gate-read-this-first)). Parse stdout JSON; use the `blocks` array (`name`, `description`, `tags`, `destination`, `source`, `template`).
2. **Read** each candidate’s registry fields from that output (not free-form web search).
3. **Match** the user’s requirement to the smallest set of blocks that actually satisfy it; prefer one best fit, note acceptable alternates if ties exist.
4. **Present** the **Registry scan** to the user and fill the [mandatory response template](#mandatory-response-template-before-blox-add-or-custom-code). Wait for confirmation **before** running `blox add`.
5. **Fallback:** If your installed `blox` CLI documents a non-interactive way to list blocks compatible with this workflow, you may use it **in addition** to the script; do not use an unverified interactive flow as the only source.

- **Command:** `blox add [blocks...]` / `blox a [blocks...]`
- **Options:** `--branch`, `--dest`, `--app <name>`, `--replace`, `--rewrite-deps`
- **References:** qualify components as `block/<name>` or `app/<name>` when needed. Use `blox add app/<name>` to materialize an application declared by the workspace template. `--app <name>` scopes block operations to an application; applications cannot be added inside another application.
- **Examples:**
    - `blox add`
    - `blox add my-block --dest custom-folder`
    - `blox add button card`
- **Automation:** supply block names and use `--non-interactive --json` to avoid prompts and receive a JSON result, for example `blox add --non-interactive --json my-block`. Add `--replace` or `--rewrite-deps` when explicitly authorizing those changes.
- **Notes:** aborts with a warning if the target project has uncommitted changes; without component arguments it opens an interactive multiselect of available blocks and applications. When scoped to an application, only its blocks are available.

## `blox remove`

- **When:** remove one or more installed blocks or applications.
- **Command:** `blox remove [components...]` / `blox rm [components...]`
- **Options:** `--app <name>` scopes block removal to an application; `-f, --force` skips block dependency checks.
- **Examples:**
    - `blox remove`
    - `blox remove my-block`
    - `blox remove app/web`
    - `blox remove auth --app web`
    - `blox remove button card --force`
- **Automation:** supply block names and use `blox remove --non-interactive --json my-block` to avoid prompts and receive a JSON result.
- **Notes:** requires a clean target project. Blocks and applications can be removed from the workspace root; an application must have a `.blox` file and no uncommitted changes. Block dependency checks are limited to the block's own project scope. Without arguments it offers an interactive multiselect of installed blocks and applications.

## `blox update`

- **When:** refresh app, bases, and/or blocks from registries.
- **Command:** `blox update` / `blox u`
- **Options:**
    - `-s, --scope <scope>`: `app`, `bases`, `block`, or `all` (default `all`)
    - `--app <name>`: update only the named application
    - `-b, --block <names...>`: blocks to update; valid only with `--scope block`
    - `--ignore <list...>`: files to skip, scoped as `repo:file-pattern`
    - `--hard`: overwrite local changes instead of merging
    - `--allow-breaking`: authorize applying updates that contain breaking changes (required in non-interactive mode)
    - `--on-conflict <mode>`: `rollback`, `keep`, or `prompt`
    - `--to <unit=ref...>` / `--release <file>` / `--strict`: exact update targets
    - `--deleted <policy>`: `keep` or `restore` for locally deleted files changed upstream
    - `--dry-run`: print the update plan without changing anything
    - `--continue` / `--abort`: finish or discard an update paused by `--on-conflict keep`
- **Examples:**
    - `blox update`
    - `blox update --scope block --block my-block`
    - `blox update --scope app --hard`
    - `blox update --ignore my-template:package.json`
    - `blox update --non-interactive --allow-breaking`
    - `blox update --non-interactive --scope block --block my-block --json`
    - `blox update --app web`
- **Automation:** `--non-interactive` prevents prompts; `--json` emits a structured result. On a TTY, `--json` alone can still prompt, so combine both for unattended runs. Updates containing breaking changes require `--allow-breaking` in non-interactive mode. A missing block is skipped in non-interactive mode; interactive mode asks whether to continue. On merge conflicts, non-interactive runs (`--on-conflict rollback`) restore every file the run changed in all scopes and exit `5`, listing all conflicts in `error.details.conflicts`. `--on-conflict keep` leaves the markers in place and pauses the update. Resolve them, then run `blox update --continue` to finish, or `blox update --abort` to discard. No other update runs while one is paused. For reproducible updates, pass exact targets with `--to <unit>=<commit>` or `--release <file.json> --strict`. Units are named `<name>` at the root and `<app>/<name>` in applications. Invalid targets fail with `INVALID_UPDATE_TARGETS` before anything changes. Run `blox update --dry-run --json` first to see the plan and its blockers. `--json` results list every unit in `units`, with its status, from/to, file lists, breaking notes, and hook output. A failing update hook rolls back the run (exit `7`) or, with `--on-conflict keep`, pauses it for `--continue`. Files deleted locally stay deleted in non-interactive runs (`--deleted restore` recreates them). Exit codes: `5` conflict, `6` approval, `7` hook, `8` network, `9` missing with `--strict`, `10` incompatible.
- **Notes:** requires clean working trees in every target project and may need manual conflict resolution. At the workspace root, the default update runs on the root and every application sequentially; `--app <name>` limits it to one application.

## `blox contribute`

- **When:** contribute changes back to template/base/block repos.
- **Command:** `blox contribute` / `blox cb`
- **Options:** `--existing`, `--title`, `--description`, `--commits`, `--targets`, `--type`, `--name`, `--commit-type`, `--breaking`, `--breaking-summary`, `--breaking-migration`, `--branch`, `--app`, `--force`
- **Examples:**
    - `blox contribute`
    - `blox contribute --type block --name my-block --title "Fix layout"`
    - `blox contribute --app web`
    - `blox contribute --non-interactive --commits abc123,def456 --targets template/ui-app --commit-type build --title "migrate template"`
    - `blox contribute --non-interactive --commits "abc123 def456" --targets base/Base-A --commit-type build --title "migrate base"`
    - `blox contribute --non-interactive --json --commits abc123 --targets block/auth --commit-type feat --title "drop legacy auth" --breaking --breaking-summary "Removed legacy auth API" --breaking-migration "Migrate callers to the new auth API"`
    - `blox contribute --non-interactive --json --existing --commits abc123 --targets template/ui-app --title "Follow-up changes" --branch fix/update-template`
- **Automation:** provide `--commits`, a target (`--targets` or both `--type` and `--name`), and `--title`. New contributions also need `--commit-type`; `--existing` needs `--branch` instead. `--breaking` requires both breaking metadata flags. Missing flags are reported together before contribution work starts.
- **Notes:** `--type` values are `template`, `base`, and `block`. `--targets` accepts comma-separated `type/name` entries. `--commits` accepts comma- or whitespace-separated hashes, which must be in the selected project's `HEAD` history. Use `--app <name>` from the workspace root to contribute from that application's repository; running inside an application scopes to it automatically. Any selected repository must have a clean working tree. A selected target can succeed as a no-op when no selected commit changes files for that target; inspect each result's `skipped` field as well as `success`. Any failed target produces a non-zero exit code.

## `blox conf`

- **When:** set BLOX local registries config.
- **Command:** `blox conf` / `blox c`
- **Options:** `-r, --registries <registries...>`
- **Examples:**
    - `blox conf -r https://example.com/registry.git`
    - `blox conf --registries https://a.com/r.git https://b.com/r.git`
- **Automation:** supply registry URLs and add `--non-interactive --json`, for example `blox conf --non-interactive --json --registries https://example.com/registry.git`.
- **Notes:** updates local BLOX config used by commands that sync registries. Entries can be remote git URLs or absolute paths to local registry directories.

## `blox upgrade`

- **When:** upgrade CLI package itself.
- **Command:** `blox upgrade`
- **Options:** shared `--non-interactive` and `--json`
- **Examples:**
    - `blox upgrade --non-interactive`
    - `blox upgrade --non-interactive --json`
    - `blox --version`
- **Notes:** this upgrades the tool, not project files. With `--json`, success data is `{ "upgraded": true }`.

## `blox migrate`

- **When:** run BLOX schema migrations on a project.
- **Command:** `blox migrate`
- **Options:** no command-specific options
- **Examples:**
    - `blox migrate --non-interactive`
    - `blox migrate --non-interactive --json`
- **Notes:** run from the workspace root or an application directory with `.blox`; migrations cover the root project and all applications. With `--json`, success data is `{ "migrated": true }`.

## `blox detach`

- **When:** detach app toward a base template.
- **Command:** `blox detach`
- **Options:** `--basic`, `--base <name>`, `--app <name>`, shared `--non-interactive` and `--json`
- **Examples:**
    - `blox detach`
    - `blox detach --basic`
    - `blox detach --non-interactive --base my-base --json`
    - `blox detach --app web --base api-base`
- **Notes:** requires valid `.blox` with bases; prompts to pick a base when several exist. In non-interactive mode, `--base` is required when multiple bases are configured. `--app <name>` selects an application from the workspace root; running inside an application scopes to it. `--basic` skips registry sync and schema migration.

## `blox skills`

- **When:** install, update, or manage BLOX CLI skills (for example this skill) from the internal skills repository.
- **Command:** `blox skills <args...>` — passes all arguments through to `npx skills`.
- **Examples:**
    - `blox skills add` — installs skills from the internal BLOX skills repo (the repo URL is injected automatically)
    - `blox skills update`
- **Notes:** all arguments are forwarded to `npx skills`, so any subcommand that CLI supports works. `blox skills add` always targets the internal skills repo; an explicit repo argument is replaced. On `add` and `update`, the CLI checks each skill's `cliCompatibility` against the installed CLI version and may ask you to run `blox upgrade` first.

## `blox doctor`

- **When:** diagnose a BLOX workspace — run from the workspace root or any application directory containing `.blox`; the entire workspace is checked either way.
- **Command:** `blox doctor`
- **Options:** `--fix` (apply automatic repairs for findings that support them)
- **Examples:**
    - `blox doctor`
    - `blox doctor --fix`
    - `blox doctor --non-interactive --json`
    - `blox doctor --non-interactive --fix --json`
- **Checks:**
    - `.blox` schema validation (fixable)
    - Missing block dependency declarations, including dependencies found in dynamic `import()` calls (fixable)
    - Circular block dependencies
    - Unresolved block dependencies (declared deps that do not resolve to a local block)
    - Dependency versions (installed deps vs declared ranges)
    - Available updates for the template, bases, and blocks
- **Notes:** diagnostics are classified `invalid`, `outdated`, or `informational`. Exit codes: `0` clean, `1` unresolved invalid diagnostics or a failed repair, `2` a check could not complete reliably. The report tells you when `--fix` can apply repairs. JSON success data contains the report and its exit code.

## `blox mcp`

- **When:** serve this BLOX project to an MCP client (for example an AI coding agent) over stdio.
- **Command:** `blox mcp [--cwd <dir>]`
- **Options:** `--cwd <dir>` — BLOX project directory to serve; defaults to the current directory. Relative paths resolve against the current directory.
- **Examples:**
    - `blox mcp`
    - `blox mcp --cwd /path/to/project`
- **Notes:** one server serves one BLOX project, validated at startup; it exits non-zero for missing or non-BLOX directories and never falls back to another project. Stdout carries MCP protocol frames only; diagnostics go to stderr. `blox mcp` forces non-interactive minimal mode internally and does not accept `--non-interactive`/`--json`. For tools, resources, scoping, dry-run workflows, and error contracts, use the `blox-mcp-guide` skill; for CLI-vs-MCP orientation, use `blox-cli-guide`.

## Notes

- This unified skill is editor-agnostic and CLI-focused.
- Prefer `blox <command> --help` if there is uncertainty about installed CLI behavior.
