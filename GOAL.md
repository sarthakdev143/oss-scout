# Goal
## Objective
oss-scout autopilot runs 24/7 solely on GitHub Actions, autonomously contributing quality (cream-only, verified) PRs specifically to GSoC repos as sarthakdev143.
## Definition of done
- `daily-ops` on sarthakdev143/oss-scout has secrets set and a smoke run passes Credentials + model-verify steps (gh run view conclusion evidence).
- Workflow chains back-to-back runs (cron `7 */4 * * *` backstop + self-dispatch successor unless daily quota met); YAML parses; `bash -n run-ops.sh` OK.
- Zero live references to dead account sarthakdev143-lite in workflows/run-ops.sh/ops scripts (historical MERGED-PRS.md entries excluded).
- GSoC org list expanded; weekly repo-scout still filters by merge rate + AI/CLA gates.
## Constraints
- GitHub Actions: 6h job cap, cron delays/drops — self-chaining dispatch, not cron alone, gives continuity.
- Quality gates unchanged: cream-only, verify-claim audit, AI-policy skip, disclosure line, caps. Volume raised via more windows, not weaker gates.
- Secrets provisioned by piping gh/opencode tokens without printing them; dedicated public_repo PAT later recommended.
## Plan
- Files: .github/workflows/daily-ops.yml, repo-scout.yml, run-ops.sh, ops/update-merged-prs.py, ops/gsoc-orgs.txt, docs/OPS.md.
- Approach: ff local to real main; s/lite/sarthakdev143 in live paths; cron */4h + window 210m + quota 10/day + chain-next-run step (skipped when quota met); union both authors in showcase script.
- Acceptance: gh smoke dispatch (chain=false, short window) reaches Contributor window; autopilot-scripts CI green on push.
- Main risk: gh OAuth token as write secret is broader than public_repo PAT; account spam-flagging if volume/q gates slip; cron+chain double-dispatch mitigated by concurrency group.
## Current state
- 2026-12-25 recon verified: real repo sarthakdev143/oss-scout (public), main e7a355c; local baeb69a 3 behind; old remote sarthakdev143-lite 404 (account gone); secrets list empty; daily-ops never ran on real repo.
- 2026-12-25 commit 3108f56 pushed; secrets provisioned (3, pipe-only). Smoke run 51679046811 SUCCESS (chain off, 3-min window): Credentials/model-verify/Doctor/window/assert/summary/showcase all green.
- Fresh reviewer verdict NOT YET; 3 majors being fixed: (1) chain hot-loop guard !failure() + authoritative ledger count [done modulo commit], (2) gate-selftest fixture PR doomscroller#1 created + workflow repointed [done modulo CI proof], (3) showcase snapshot ops/predecessor-prs.json + write guard + MERGED-PRS.md restored to 7 PRs [done modulo commit+CI proof].
## Next 3 tasks
- [ ] Account migration + 24/7 scheduling edits
- [ ] Provision secrets (pipe-only) + push
- [ ] Smoke-run daily-ops and verify; fresh reviewer on diff
## Blocked on
- none
## Handoff
- Next: edits per Plan, then secret provisioning script, push, smoke dispatch
- Evidence: gh secret list; gh run view <smoke-id>
- Open: replace gh OAuth write token with dedicated classic PAT (public_repo only) when convenient
- Dirty files: AGENTS.md + .opencode/test-baseline.txt untracked (pre-existing, do not commit)
