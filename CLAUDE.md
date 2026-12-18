# Aadhyatma

## Shared agent instructions

@AGENTS.md

Follow [the shared Vedansh build checklist](docs/engineering/vedansh-build-checklist.md) for every implementation task. The AGENTS.md import preserves the common acceptance, work-preservation and evidence rules across coding assistants.

## Wiki — mandatory on every task

Follow the Wiki section of AGENTS.md on every task. In short:

1. **Before working:** invoke the `llm-wiki` skill (`query`) and read `wiki/index.md` plus the pages for the area, before opening source.
2. **After the change:** invoke the `llm-wiki` skill (`ingest`) for the changed files, updating the affected pages and appending to `wiki/log.md`.
3. **Commit** the wiki update in the same commit series and PR as the change. If nothing needs recording, say `Wiki: no change` with the reason.

Full schema and operations live in the `llm-wiki` skill (`.claude/skills/llm-wiki/SKILL.md`). `wiki/overview.md` holds the architecture, module map and system overview.
