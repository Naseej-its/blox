---
name: blox-cli-guide
description: >-
    BLOX CLI orientation for agents: understand BLOX projects (.blox, templates,
    bases, blocks, registries, checkpoints), the command surface, application
    workspaces, non-interactive/JSON behavior, and the blox mcp stdio server
    with its tools, resources, scoping, and safety workflow. Use when explaining
    or operating the BLOX CLI, choosing between CLI commands and MCP tools, or
    onboarding to BLOX project structure.
---

# BLOX CLI guide for agents

## When to use

Use this skill when you need to understand or operate the BLOX CLI as a whole:

- explaining what BLOX projects, templates, bases, blocks, registries, or checkpoints are
- choosing between a normal `blox` command and the `blox mcp` server
- operating inside a BLOX workspace with `apps/<name>` applications
- understanding MCP tools/resources, scoping, dry-runs, and safety gates
- onboarding to BLOX before making project changes

## When not to use

- For registry-first feature/capability work, use the bundled `blox-cli` command skill (`blox-commands`) so available blocks are scanned before custom code.
- For implementing interactive wizards in templates/blocks, use `blox-wizard`.
- For exact command flags and examples, prefer `blox <command> --help` and the full command reference in `blox-commands`; this skill is the orientation layer.
- If your environment requires MCP-only BLOX access, use `blox-mcp-guide` instead; this guide is for agents allowed to choose either interface.

## Mental model

- A BLOX project is a directory containing `.blox`. Most commands must run inside that project or an application under it.
- `.blox` is the source of truth: it stores the project definition, dependency checkpoints, and schema state.
- Registries provide templates, bases, and blocks. `blox conf` configures local registries; commands sync registry state as needed.
- A template can extend bases. A block can depend on templates and other blocks, and may declare lifecycle hooks such as `init`, `add`, `update`, and `remove`.
- A workspace can contain a root BLOX project plus independent applications under `apps/<name>`. Each application has its own `.blox`, `blocks/`, dependencies, and Git repository.
- Blocks are scope-local: root blocks resolve only root blocks, and application blocks resolve only blocks in the same application.
- Mutating commands usually require a clean Git working tree in the target scope so changes can be reviewed or rolled back. `blox add` and `blox remove` accept `--allow-dirty` to run on a tree with changes: they are kept, and a failure restores the tree as it was.

## CLI command map

| Command           | Alias     | Purpose                          | Agent notes                                                                                 |
| ----------------- | --------- | -------------------------------- | ------------------------------------------------------------------------------------------- |
| `blox init`       | `blox i`  | Create a project from a template | Requires registries; materializes declared apps. Non-interactive needs `--name --template`. |
| `blox add`        | `blox a`  | Install blocks or applications   | Clean target tree, or `--allow-dirty`. Feature work should scan registry blocks first.      |
| `blox remove`     | `blox rm` | Remove installed blocks/apps     | Clean target tree, or `--allow-dirty`; dependency checks are scope-local.                   |
| `blox update`     | `blox u`  | Update app/bases/blocks          | Use `--scope`; `scope=block` needs `--block`; breaking changes need `--allow-breaking`.     |
| `blox conf`       | `blox c`  | Configure registries             | Needed before registry-backed commands can discover templates/blocks.                       |
| `blox contribute` | `blox cb` | Contribute changes upstream      | Needs explicit commits/targets/title in non-interactive mode.                               |
| `blox detach`     | —         | Detach toward a base             | Requires valid `.blox` bases; `--base` required when ambiguous.                             |
| `blox migrate`    | —         | Run schema migrations            | Covers root project and applications.                                                       |
| `blox upgrade`    | —         | Upgrade the CLI package          | Upgrades the tool, not project files.                                                       |
| `blox skills`     | —         | Manage BLOX agent skills         | Forwards to `npx skills`; does not support `--non-interactive`/`--json`.                    |
| `blox doctor`     | —         | Diagnose/repair workspace        | Checks schema, dependencies, cycles, unresolved deps, versions, updates.                    |
| `blox mcp`        | —         | Start stdio MCP server           | For MCP clients; not a normal JSON/non-interactive command.                                 |

## Non-interactive and JSON behavior

- All commands except `blox skills` and `blox mcp` support `--non-interactive` and `--json`.
- Non-interactive mode activates with `--non-interactive` or automatically when stdin is not a TTY.
- `--json` emits one `{ "success": true, "data": ... }` or `{ "success": false, "error": ... }` envelope on stdout; progress and diagnostics go to stderr.
- `--json` does not imply non-interactive mode on a TTY; combine `--non-interactive --json` for unattended automation.
- Always check the process exit code in addition to parsing JSON.

## `blox mcp` server

Start one server per BLOX project:

```sh
blox mcp                              # serve the project containing the current directory
blox mcp --cwd /projects/my-dashboard # serve an explicit project
blox mcp --cwd ../my-dashboard        # relative paths resolve against the current directory
```

- Transport: stdio. Stdout is reserved for MCP protocol frames; BLOX diagnostics go to stderr.
- Startup validates the project once and exits non-zero for missing/inaccessible/non-BLOX directories; it never falls back to another project.
- MCP clients own the server lifecycle and should terminate it on shutdown.

Example client configuration:

```json
{
    "mcpServers": {
        "blox": { "command": "blox", "args": ["mcp", "--cwd", "/projects/my-dashboard"] }
    }
}
```

### Scoping

- The server is bound to the configured project; omit `cwd` for the default scope.
- Optional tool `cwd` must stay inside the configured workspace after symlink resolution; `..` and escapes are rejected with `OUTSIDE_PROJECT`.
- `app` targets an application under `apps/`; starting inside `apps/<name>` also scopes the server there.
- Application management is not exposed through MCP.

### Tools

| Tool                    | Purpose                                                                            | Safety notes                                                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `get_project_context`   | Workspace/project/app scope, template summary, installed blocks, git dirtiness     | Read-only. Call first.                                                                                                       |
| `list_installed_blocks` | Installed blocks with paths, versions, checkpoints, dependencies                   | Read-only.                                                                                                                   |
| `list_available_blocks` | Registry blocks for the scope with installed status; supports query/tags           | May sync registries; read-only otherwise.                                                                                    |
| `get_block`             | Registry metadata, versions, selected definition, lifecycle hooks, installed state | Read-only; may sync registries.                                                                                              |
| `add_blocks`            | Add one or more blocks                                                             | Requires clean tree unless `allowDirty=true`; may clone sources and run hooks; returns per-block results plus hook/compatibility status.              |
| `remove_blocks`         | Remove installed blocks                                                            | Requires clean tree unless `allowDirty=true`; validate whole batch; dependents refused unless `force=true`; rolls back on failure; supports `dryRun`. |
| `update_project`        | Update app/bases/blocks                                                            | Requires clean tree; `dryRun=true` returns a read-only plan; breaking changes need `allowBreaking`; conflicts roll back the whole run (`MERGE_CONFLICT`, `details.conflicts`), or pause it with `onConflict: "keep"`; exact targets via `to` / `release` + `strict`; `deleted` keep/restore; per-unit results in `units`; hook failures roll back or pause like conflicts. |
| `continue_update`       | Finish an update paused by `onConflict: "keep"`                                    | Refuses while conflict markers remain; advances checkpoints, runs skipped hooks; never commits.                              |
| `abort_update`          | Discard a paused update                                                            | Restores every scope to where the update started; `force=true` also drops commits made since.                                |
| `run_doctor`            | Run doctor checks                                                                  | Read-only unless `fix=true`; returns diagnostics, repairs, check errors, and exit code.                                      |

### Resources

- `blox://project` — same data as `get_project_context`.
- `blox://project/installed-blocks` — same data as `list_installed_blocks`.
- `blox://project/available-blocks` — same data as `list_available_blocks` without source URLs.
- `blox://blocks/{name}` — same data as `get_block`, with completion for installed block names.

### MCP workflow

1. Call `get_project_context` first; check `git.projectDirty`, `git.workspaceDirty`, and per-app `dirty` before mutations.
2. Explore with `list_available_blocks`, `get_block`, or `blox://blocks/{name}`.
3. For updates, call `update_project` with `dryRun: true` and review `components`, `summary`, and `blockers`.
4. For removals, call `remove_blocks` with `dryRun: true` and review paths, dependents, hooks, and blockers; get user confirmation before real removal.
5. Only set destructive/consent flags (`replace`, `rewriteDeps`, `force`, `hard`, `allowBreaking`, `fix`) after explicit user approval.
6. Use `run_doctor` to diagnose or repair workspace issues.

### MCP errors

Tool failures return `isError: true` with a sanitized payload shaped like:

```json
{
    "ok": false,
    "error": {
        "code": "VALIDATION",
        "message": "...",
        "suggestion": "...",
        "details": {},
        "exitCode": 1
    }
}
```

Common codes include `NO_PROJECT`, `NOT_ACCESSIBLE`, `OUTSIDE_PROJECT`, `NOT_FOUND`, `VALIDATION`, `MISSING_ARGUMENTS`, `DIRTY_WORKING_TREE`, `REMOVE_FAILED`, `CANCELLED`, and `INTERNAL`.

## Choosing the right interface

- Use MCP when an agent is already connected to a BLOX project and needs structured, repeatable project operations with dry-run plans and resources.
- Agents that must use MCP exclusively should follow `blox-mcp-guide`; the CLI options below are for agents allowed to use the CLI.
- Use the normal CLI for one-off commands, project creation (`init`), registry configuration (`conf`), CLI upgrades (`upgrade`), skill management (`skills`), or shell automation with `--non-interactive --json`.
- MCP does not manage applications, expose `conf`/`init`/`upgrade`/`skills`, or replace the registry-first feature workflow.

## Agent rules

- Verify the project context before assuming state; do not guess block names or paths.
- Respect clean-tree requirements and dry-run gates before mutations.
- Ask before using consent-gated options that can overwrite or break local work.
- Prefer `structuredContent`/resources over scraping human-readable output.
- For feature/capability requests in BLOX apps, follow the registry-first workflow before writing custom code.
- For MCP server changes, remember stdout is protocol-only and stdin must not be paused by spinners.

## Pointers

- The BLOX CLI README and `blox <command> --help` — user-facing command and MCP documentation.
- `blox-cli` (`blox-commands`) — full CLI command reference and registry-first block workflow.
- `blox-mcp-guide` — MCP-only workflow for agents that must not use the CLI.
- `blox-wizard` — SDK-based wizard implementation guidance.
- The BLOX CLI source repository (`src/mcp/`) — MCP server implementation: tools, resources, schemas, context, errors, serialization, stdio.
