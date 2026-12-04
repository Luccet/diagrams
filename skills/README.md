# Agent skills

Skills that teach coding agents (GitHub Copilot, Claude Code, Codex, Cursor and others) to use the diagrams kit. Each folder is one skill in the [Agent Skills](https://agentskills.io/specification) format: a `SKILL.md` that the agent reads when a task matches its description.

| Skill | What it teaches |
|---|---|
| [`luccet-circuits`](luccet-circuits/SKILL.md) | Writing schematics for `circuit.js`: loading it, the language, every part and its points, worked patterns (a divider, amplifiers, a transistor switch, a rectifier, logic, a 555), laying one out, the mistakes to avoid, and checking with `luccet check`. |

For the rest of a note, use the engine's skill, [`luccet-notes`](https://github.com/Luccet/luccet/tree/main/skills).

## Installing a skill in your project

With the GitHub CLI, from the release of the kit your notes use:

```sh
gh skill install Luccet/diagrams luccet-circuits                        # Copilot, Codex, Cursor …: .agents/skills/
gh skill install Luccet/diagrams luccet-circuits --agent claude-code    # Claude Code
```

Or copy the folder into the directory your agent reads: `.github/skills/`, `.agents/skills/` or `.claude/skills/` in the project, or `~/.copilot/skills/`, `~/.agents/skills/` or `~/.claude/skills/` for all your projects. The agent then uses the skill when you ask it for a schematic; you can also name it, as in "use /luccet-circuits to …".

A skill describes the kit of its release: install the one that matches the `circuit.js` your notes load.
