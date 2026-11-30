# BLOX CLI agent skills

This directory holds **agent skills** for the BLOX CLI: reusable instructions that tell AI assistants how to **invoke and explain** `blox` commands correctly.

## Available skills

- `blox-commands/` — a **single bundled skill** covering the full BLOX command surface (`init`, `add`, `remove`, `update`, `conf`, `upgrade`, `migrate`, `detach`, `contribute`, `skills`, `doctor`, `mcp`), multi-application workspaces, and the registry-first workflow for block installs.
- `blox-cli-guide/` — an **orientation skill** for agents: BLOX project model, command map, application workspaces, non-interactive/JSON behavior, and the `blox mcp` stdio server (tools, resources, scoping, and safety workflow).
- `blox-mcp-guide/` — an **MCP-only skill** for agents that must use BLOX exclusively through the connected `blox mcp` server: discovery, install/remove/update with dry-run planning, structured errors, and the BLOX-vs-application boundary. Never falls back to the CLI.
- `blox-wizard/` — guides implementation of interactive wizards for BLOX templates and blocks using `@naseej/blox/sdk`.

## Install

With the BLOX CLI installed, run inside your project:

```bash
blox skills add
```

This installs skills from the internal BLOX skills repository (the CLI injects the repo URL automatically).

Alternatively, install skills directly from this repository with:

```bash
npx skills add <repo-url>
```

Replace `<repo-url>` with the Git URL of this project (or a fork) as needed.

## Compatibility

These skills are **not tied to a specific editor or product**. They work across tools that support skill-style instructions. Metadata marks agents as `generic` for broad use.
