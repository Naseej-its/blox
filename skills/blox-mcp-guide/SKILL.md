---
name: blox-mcp-guide
description: >-
    BLOX MCP-only workflow for agents that must use BLOX exclusively through the
    connected BLOX MCP server: project context and scoping, block discovery and
    compatibility, install/remove/update with dry-run planning, structured
    results, error recovery, and the boundary between BLOX-managed state and
    application code. Use when the agent is connected to `blox mcp` and must
    never fall back to the BLOX CLI.
---

# BLOX MCP-only guide for agents

## Hard rule

**All BLOX operations go through the connected BLOX MCP server. Never fall back
to the BLOX CLI or bypass MCP to manipulate BLOX-managed state.**

- Use the `mcp__blox__*` tools (or the resources below) for every block
  operation: discovery, inspection, install, remove, update, and diagnostics.
- Never run `blox` CLI commands for project operations, even as a fallback when
  MCP fails.
- Never edit `.blox` files, block `.blox` files, or generated BLOX integration
  output by hand; BLOX and its lifecycle hooks own them.
- Never resolve a BLOX dirty-tree error by committing, resetting, stashing, or
  otherwise rewriting Git state yourself. Use your host environment's supported
  checkpoint or commit workflow and retry.

## When to use

Use this skill when you are connected to a BLOX project through `blox mcp` and
must operate BLOX only through MCP:

- discovering what a BLOX project or application contains
- finding and inspecting registry blocks before installing them
- adding, removing, or updating blocks and bases through MCP tools
- planning mutating operations with dry runs before asking for confirmation
- recovering from structured MCP errors without switching to the CLI

## When not to use

- For agents allowed to use either interface, use `blox-cli-guide` (general
  orientation) or `blox-cli`/`blox-commands` (CLI command reference).
- For project creation, registry configuration, CLI upgrades, or skill
  management, MCP does not expose those operations; they are out of scope here.
- For implementing interactive wizards in templates/blocks, use `blox-wizard`.

## Mental model (what you need)

- A BLOX project is a directory containing `.blox`; it is the source of truth
  for template, bases, blocks, checkpoints, and schema state.
- A workspace may contain a root project plus applications under `apps/<name>`,
  each a full BLOX project in its own Git repository.
- Blocks are scope-local: an application resolves only blocks in the same
  application; the root resolves only root blocks.
- Mutating operations require a clean Git working tree in the target scope;
  `add_blocks` and `remove_blocks` take `allowDirty=true` to keep uncommitted
  changes (a failed removal restores them with the rest of the tree).

## MCP surface

### Tools

| Tool                    | Purpose                                                                    | Notes                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `get_project_context`   | Workspace/project/app scope, template summary, installed blocks, git state | Read-only. Call first.                                                                                  |
| `list_installed_blocks` | Installed blocks with paths, versions, checkpoints, dependencies           | Read-only.                                                                                              |
| `list_available_blocks` | Registry blocks for the scope with installed status; query/tags            | May sync registries; read-only otherwise.                                                               |
| `get_block`             | Registry metadata, versions, definition, lifecycle hooks, installed state  | Read-only; may sync registries.                                                                         |
| `add_blocks`            | Add one or more blocks                                                     | Requires clean tree unless `allowDirty=true`; returns per-block results plus hook/compatibility status.                          |
| `remove_blocks`         | Remove installed blocks                                                    | Requires clean tree unless `allowDirty=true`; `dryRun` supported; dependents refused unless `force=true`; rolls back on failure. |
| `update_project`        | Update app/bases/blocks                                                    | Requires clean tree; `dryRun=true` returns a read-only plan; breaking changes need `allowBreaking`; conflicts roll back the whole run (`MERGE_CONFLICT`, `details.conflicts`), or pause it with `onConflict: "keep"`; exact targets via `to` / `release` + `strict`; `deleted` keep/restore; per-unit results in `units`; hook failures roll back or pause like conflicts. |
| `continue_update`       | Finish an update paused by `onConflict: "keep"`                            | Refuses while conflict markers remain; advances checkpoints, runs skipped hooks; never commits.        |
| `abort_update`          | Discard a paused update                                                    | Restores every scope to where the update started; `force=true` also drops commits made since.          |
| `run_doctor`            | Run doctor checks                                                          | Read-only unless `fix=true`.                                                                            |

### Resources

- `blox://project` — same data as `get_project_context`.
- `blox://project/installed-blocks` — same data as `list_installed_blocks`.
- `blox://project/available-blocks` — same data as `list_available_blocks`.
- `blox://blocks/{name}` — same data as `get_block`.

## Scoping

- The server is bound to one configured project/workspace. Omit `cwd` for the
  default scope.
- An optional `cwd` must stay inside the configured workspace after symlink
  resolution; escapes are rejected with `OUTSIDE_PROJECT`.
- `app` targets an application under `apps/`; starting inside `apps/<name>`
  also scopes the server there. Application management is not exposed.

## Workflow

1. Call `get_project_context` first; check `git.projectDirty`,
   `git.workspaceDirty`, and per-app `dirty` before any mutation.
2. Discover with `list_available_blocks`, `get_block`, or `blox://blocks/{name}`.
   Do not guess block names or capabilities.
3. Plan mutations: `update_project` and `remove_blocks` support `dryRun: true`;
   review `components`, `summary`, and `blockers` before proceeding.
4. Get explicit user confirmation before destructive or consent-gated options
   (`force`, `replace`, `rewriteDeps`, `hard`, `allowBreaking`, `fix`).
5. After mutations, run `run_doctor` and verify the affected pages/features.

## Errors and recovery

Tool failures return `isError: true` with a sanitized payload:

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

| Code                 | Meaning                                     | Recovery                                                                                                                                                     |
| -------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DIRTY_WORKING_TREE` | Target scope has uncommitted changes        | Use your host's checkpoint/commit workflow, or retry `add_blocks`/`remove_blocks` with `allowDirty=true`. Never commit/reset yourself unless your environment explicitly requires and allows it. |
| `NOT_FOUND`          | Block/app/scope does not exist              | Re-check names with `list_installed_blocks`, `list_available_blocks`, or `get_block`; fix the ref.                                                           |
| `VALIDATION`         | Input failed schema or semantic checks      | Read `message`/`details`, correct the arguments, retry once.                                                                                                 |
| `OUTSIDE_PROJECT`    | `cwd` escaped the configured workspace      | Omit `cwd` or pass a path inside the workspace; use `app` for apps.                                                                                          |
| `NO_PROJECT`         | Server was not started on a BLOX project    | This is a startup/configuration problem; report it, do not work around it.                                                                                   |
| `NOT_ACCESSIBLE`     | Project directory exists but cannot be read | Check permissions/locks on the project directory; report if it persists.                                                                                     |
| `REMOVE_FAILED`      | Removal failed after validation/rollback    | Read `details`; fix the cause and retry once. Do not loop.                                                                                                   |
| `CANCELLED`          | Operation was aborted                       | Retry once if still needed; otherwise report.                                                                                                                |
| `INTERNAL`           | Unexpected server error                     | Record details in your technical notes and report; do not switch to the CLI.                                                                                 |

Always prefer `suggestion` and `details` over guessing. If an operation fails,
fix the cause and retry once; do not retry in a loop.

## BLOX-managed state vs application code

- BLOX owns: `.blox` files, installed block metadata/checkpoints, generated
  integration output, and registry-driven block lifecycle.
- You own: application-specific implementation work inside the app (features,
  pages, business logic) that does not require changing BLOX-managed state.
- When a feature request could be satisfied by a block, discover and install
  the block through MCP first; only build custom code when no block fits.

## Pointers

- `blox-cli-guide` — general BLOX orientation for agents allowed to use CLI or MCP.
- `blox-cli` / `blox-commands` — CLI command reference (not for MCP-only agents).
- The BLOX CLI source repository (`src/mcp/`) — MCP implementation, schemas, errors.
