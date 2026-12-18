# Aadhyatma

## Mandatory Vedansh acceptance checks

Before implementing or revising Vedansh, read [the shared build checklist](docs/engineering/vedansh-build-checklist.md) and applicable RULEBOOK.md, design.md and wiki/PRD sections. Apply universal checks U1–U12 and relevant conditional checks C1–C10; preserve the existing instructions below.

- Match the approved design and check all supported languages, Standard/Large, compact screens and enlarged system text for changed UI.
- For every UI change, compare the previous screen, approved design and implementation side by side. Review the code and rendered states, fix mismatches and regressions, then repeat the visual review and regression checks on the revised head. Include evidence in the PR. Label previews separately from native captures and keep missing checks pending.
- Verify the whole app journey, saved/fresh states, Back behaviour, persistence and relevant failure/lifecycle paths. Check actual content/artwork/manifest/CDN integration.
- Inspect sibling surfaces for the same defect; protect startup performance, platform accessibility and stable data IDs.
- Preserve work: commit and push coherent checkpoints early, open a draft PR when requested, and verify the remote branch before any worktree cleanup. Reconcile untracked required assets; never delete the only copy of unfinished work.
- Report PASS / FAIL / PENDING / N/A with evidence and the tested/remote commit. Required pending checks keep the PR draft. Tests, bundle exports and YAML parsing do not prove native visual verification.
- Honour the explicit task and current release rules. Apply these checks to implementation; read-only questions do not authorise writes.

## Wiki — mandatory on every task, for every assistant

This repo has a persistent knowledge wiki at `wiki/`. It must move with the code. The steps below apply to Claude, Codex, Copilot and any other assistant, on every task. The procedure is the `llm-wiki` skill: `.claude/skills/llm-wiki/SKILL.md`, with an identical copy for Codex at `.agents/skills/llm-wiki/SKILL.md`. An assistant without skill support reads that file and follows it by hand.

1. **Before working: query.** Read `wiki/index.md` and the pages for the area you will touch, Gotchas first, before opening source. `wiki/overview.md` covers architecture and the module map. Source code is canonical: when a page is wrong, trust the code and correct the page.
2. **After the change: ingest.** Before the final commit, run the skill's `ingest` over the files you changed. Update the affected pages, bump `last_verified_date`, and append a `## [YYYY-MM-DD] ingest | <summary>` entry to `wiki/log.md`. Create a page only for a new subsystem, concept, integration, runbook or decision.
3. **Commit it with the change.** The wiki update belongs to the same commit series and PR as the code. A PR that changes app behaviour, a data or integration contract, or a build/release step without a `wiki/` change is incomplete.
4. **Nothing to record?** For a purely mechanical change (version bump, formatting, test-only), write `Wiki: no change` with the reason in the PR and the final report. Never skip silently.

Read-only questions need step 1 only. `lint` runs on request.

## Kids stories

For every new or revised kids story, follow RULEBOOK §29 and `docs/content-parity/kids-story-pacing/authoring-checklist.md`. Review the complete sourced arc and every page transition, including character roles, motives, responses and consequences; reviewing only the opening is insufficient. Record the page-by-page pacing review with provenance and check all four full narratives. Preserve the complete illustrated content, allow vertical scrolling for captions and trim only a visually reviewed empty bottom band. Review every new or replaced image, including covers, and update its frame/hash in `mobile/src/components/kidsStoryArtFrames.json`; the frame must follow the painted boundary, never caption length. Inspect the full native sequence at Standard and Large sizes; passing tests does not establish narrative or artwork completeness. Record pending editorial/device checks explicitly.

Every new illustrated story section must also follow RULEBOOK §29.1 and design.md §76's image/layout contract. Use `docs/content-parity/kids-stories-art-style.md` for new generation prompts: do not reserve a blank lower fifth or caption area inside artwork. Inspect actual image bounds, aspect ratio, spacing and safe-area ownership before fixing scroll; never copy another image's crop percentage. Reusable implementation request: `docs/content-parity/story-image-layout-prompt.md`.
