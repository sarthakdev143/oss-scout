# How the autopilot runs (post-VPS)

The 8x VPS is gone. The contributor loop now runs on GitHub Actions, free for this public repo.

## Schedule (24/7)

`.github/workflows/daily-ops.yml` runs around the clock as `sarthakdev143`:

- **Self-chaining:** each run dispatches its own successor at the end (PAT-triggered
  `workflow_dispatch`), unless the daily PR quota (10/day) is already met. GitHub caps jobs at
  6h and cron is routinely delayed/dropped, so the chain — not cron — provides continuity.
- Cron `7 */4 * * *` is the backstop: if a chain dispatch is ever lost, the next 4-hourly tick
  restarts it. Plus manual dispatch (`chain=false` for short tests).
- A failed run does **not** chain (no fail-fast hot loop); the cron backstop covers it. Known
  intermittency: `opencode auth import` can stall on plugin activation — the Credentials step
  runs it detached with a timeout and verifies auth state instead of trusting its exit code.
- **Commit identity:** workflow git identity is `sarthakdev143 <148764141+sarthakdev143@users.noreply.github.com>`.
  GitHub attributes commits by email; the noreply address links to `sarthakdev143`, whereas
  `sarthakdev143.official@gmail.com` links to the dead predecessor `sarthakdev143-lite`
  (PR OpenRefine#8191's commit shows exactly that mismatch). The agent prompt mandates the
  noreply identity in every fresh clone before committing.
- `concurrency: oss-scout-daily` — never two runs at once; a queued successor waits its turn.
- `timeout-minutes: 340` — under the 6h job ceiling.
- **A run opens its own window from when the job actually starts.** GitHub's scheduler is late in
  practice (observed 6.5h), so a wall-clock window would already be closed and the job would do
  nothing while reporting success. `RUN_ONCE=1` implies `FORCE_WINDOW=1`.
- Window length 210 min by default; the loop exits early when the daily PR quota (10) is met.
  Quota met → no chain dispatch; the cron backstop restarts the chain next window (next UTC day's
  ledger file resets the count). The 24/7 cadence raises *coverage* (more cycles, PR follow-ups
  answered sooner), not the quality bar: cream-only gate, verify-claim audit and caps are unchanged.

## What one cycle does

0. Read `docs/ORG-FEASIBILITY.md` (known per-repo gates) and, for a repo it has never contributed to,
   read that repo's AI policy first. A repo that forbids unsolicited autonomous-agent PRs is skipped.
1. Check PR follow-ups first, then check issues already assigned to `sarthakdev143` in allow-listed
   repos (priority queue for assignment-gated repos). Otherwise pick an org by rotation (least recently
   submitted).
2. Build a candidate pool: up to 100 open, unassigned issues per org carrying a target label (pinned OWASP/* repos may also include unlabeled open, unassigned maintainer-filed issues).
3. Reject only on five provable blockers: assigned, linked PR, acknowledged claim, 180-day stale,
   AI policy restricts. "Looks contested" is not a blocker. For assignment-gated repos with no AI ban or CLA
   (`s2b`), post one root-cause + fix plan comment requesting assignment instead of opening an unassigned PR.
4. Implement in a clean workspace, failing test first, minimal diff.
5. Gates: verification, critic (0.85), security.
6. Submit: fork, push, PR with the disclosure line.
7. Record the submission in `docs/daily/SUBMITTED-<date>.md`.

## How the target set is chosen

`ops/repo-scout.py` ranks repos by the share of **outside contributors'** PRs that merged in the last
90 days, joined with live labeled-issue supply. In `--discover` mode it scans both curated GSoC
organizations (`ops/gsoc-orgs.txt`, `>=100` stars, `>=35%` merge rate) and general GitHub repos
(`>=1000` stars, `>=40%` merge rate), filtering out CLA-gated and AI-banned repos and capping the
allow-list at `--max-total 45` (pinned repos + balanced GSoC and general OSS discoveries).

- `ops/pinned-repos.txt` is always kept, whatever the ranking says.
- `repo-scout` runs **every Monday 05:00 UTC**, refreshes the allow-list, and commits the change.
- Re-run on demand: `gh workflow run repo-scout.yml -f discover=true -f min_stars=1000 -f apply=true`

Measured range as of 2026-11-13: many prestigious GSoC orgs merge 3–21% of outside PRs (oppia 9%,
CircuitVerse 3%, django 19%, scikit-learn 20%, zulip 21%); the repos that became the allow-list merge
36–65%. Optimising for prestige rather than merge rate is how effort disappears.

## The ledger contract

One line per submission: a list marker, six metadata fields, then the command:

```
- <owner/repo> <PR-URL> <digest> <code+tests|docs-only> <issue-URL> <fixed_file> <verify_cmd>
```

`verify_cmd` is everything from field 8 to end of line (field 1 is the leading `-`), so it may
contain spaces.
Lines in the older 8-field shape (ending in `main`/`master`) are recognised as legacy and are
never executed or auto-closed.

## Verification (the part that must not be trusted on faith)

`ops/verify-claim.sh <repo> <pr-url> <fixed_file> <base> <verify_cmd>`

- Clones the base repo, `gh pr checkout` (fork PRs included).
- Installs dependencies: pinned, then unpinned on failure; pytest for manifest-less repos; npm
  for Node.
- Runs `verify_cmd` with the fix → must succeed.
- Reverts only `fixed_file` to base → `verify_cmd` must now fail.
- `VERIFY_BASELINE=1` additionally compares full-suite pass counts against base.

Exit codes: `0` verified · `1` claim did not reproduce · `2` unreachable · `3` environment could
not be built.

Behaviour in the nightly audit:

| Outcome | Action |
|---|---|
| verified (exit 0) | recorded, PR left open |
| exit 1, twice | **PR closed** with a neutral comment (one negative run is not enough: it may be flaky) |
| exit 1 once, then 0 or 3 | `INCONCLUSIVE`, PR left open |
| exit 3 (malformed command, unbuildable env) | `UNVERIFIED-ENV`, PR left open — never closed for our own tooling gap |
| missing verifier / no fields | violation; blocks the next submission |

A `verify_cmd` whose first token is a file in the repo is refused as malformed (exit 3) rather than run:
that shape is a ledger mix-up, not a failing test, and it once closed a good PR here.

`.github/workflows/gate-selftest.yml` pins this behaviour: a known-good fix must verify, and a
command that proves nothing (`true`) must be rejected. It runs weekly.

## Inspect

```bash
gh run list --workflow=daily-ops.yml --limit 5
gh run view <id> --log
gh pr list --author sarthakdev143 --state all
gh api "repos/sarthakdev143/oss-scout/commits?sha=dev/vps-$(date -u +%F)&per_page=10"
```

## Stop it

```bash
gh workflow disable daily-ops
```

Per-run: cancel from the Actions tab. To stop the 24/7 chain entirely, disable the workflow
(`gh workflow disable daily-ops`) — chained dispatches cannot restart a disabled workflow.

## Limits worth remembering

- Cron can start hours late; 60 days of repo inactivity disables the schedule.
- Free minutes apply because the repo is public; a private repo would consume quota.
- `verify_cmd` is agent-supplied and executes in the runner. It proves claims; it does not sandbox
  a hostile agent. The agent already runs arbitrary commands during a cycle, so this is not a new
  privilege — but it is not containment either.
- Java/Node repos rely on the command bringing its own tooling; those surface as `UNVERIFIED-ENV`
  rather than false verdicts.
- AI policies vary by project and some forbid exactly this workflow (BeeWare: "no unsolicited PRs from
  autonomous tools"; CircuitVerse: "never create a PR"). A repo's merge rate never overrides its policy.
- Success is merge rate, not PR count.

## Merged PRs showcase

`MERGED-PRS.md` is automatically maintained by `ops/update-merged-prs.py` via the `update-showcase` job
in `.github/workflows/daily-ops.yml`, listing all merged external PRs (GSoC and general OSS) with
organization highlights and diff metrics.
