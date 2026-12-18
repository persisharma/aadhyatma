# /ship Learnings — deliver phase

Learnings are auto-captured after each /ship run. Read before starting the phase.

### gh auth switch when multiple GitHub accounts are keyring-attached and the active one isn't the repo owner

**Seen:** 1x — 2026-04-22
**Category:** tooling
**Example:** `gh pr create` failed with "GraphQL: must be a collaborator" on the first attempt because `gh auth status` showed two keyring accounts (prashantsharma-kc = active, persisharma = inactive). Fix: `gh auth switch -u persisharma`, then retry.
**Resolution pattern:** Before `gh pr create`, run `gh auth status` and confirm the **active** account matches the owner of the `origin` remote. If not, `gh auth switch -u <owner>` before any write operations (PR create, release, issue comment).

### A branch whose earlier work was squash-merged to main produces a NOISY PR — check 2-dot vs 3-dot diff before creating

**Seen:** 1x — 2026-05-29
**Category:** branch-hygiene
**Example:** Shipped the NEW-chip on `sanskar-kids-habits-prd`, whose Sanskar work was already squash-merged to main as #83. `git diff origin/main HEAD` was EMPTY (the branch tree already matches main), yet `git diff origin/main...HEAD` (what a GitHub PR shows = merge-base diff) listed 43 already-merged Sanskar files. A PR from this branch would redundantly display the whole Sanskar diff alongside the new feature.
**Resolution pattern:** Before creating a PR, compare `git diff origin/main HEAD --stat` (tip-to-tip) with `git diff origin/main...HEAD --stat` (merge-base). If they differ, the branch has squash-merged history → branch fresh off `origin/main` and cherry-pick the feature commit (or rebase onto origin/main) so the PR shows only the new diff. Confirm branch strategy with the user before pushing — it's outward-facing.


### Keep /ship process artifacts out of the code PR

**Seen:** 1x — 2026-12-09
**Category:** git-hygiene
**Example:** Batch B. Staged only the 6 context files + 2 test files; left .claude/ship-learnings/* and .claude/PRPs/* unstaged so the PR is a clean 8-file bug-fix.
**Resolution pattern:** `git add` the explicit code/test paths, never `git add -A`, during a /ship deliver.
### JS-only onboarding change ships as an OTA-safe commit — no version bump, no native build

**Seen:** 1x — 2026-12-09
**Category:** config
**Example:** PR-B touched only TS/copy/tests/docs — no native modules. Committed without bumping app.json/APP_TOUR_VERSION (the version-sync test stays green) and without an EAS build (sim-only verification, per the EAS-quota memory). The PR description states "JS-only, OTA-compatible" so the reviewer knows it can ship over OTA on 1.5.8.
**Resolution pattern:** For a JS-only change, say so explicitly in the commit/PR and leave versions untouched; reserve version bumps + builds for native changes.

### Separate visual coverage by surface and runtime

**Seen:** 1x — 2026-12-17
**Category:** verification
**Example:** Passing a browser chart matrix does not establish a native reader handoff or physical device performance.
**Resolution pattern:** Record the build, actual profile, tested paths and remaining device checks in the draft.

### Keep activation prerequisites visible in the draft

**Seen:** 1x — 2026-12-18
**Category:** operations
**Example:** The boot barrier can complete with the verified backend available and a withheld proxy startup marker. The shared virtual hosts can still be offline.
**Resolution pattern:** Require an independent outage alert and an isolated rehearsal before activation. Record the exact tested backend checkpoint separately from mobile work on a shared branch.
