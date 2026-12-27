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
## Current state (final, 2026-12-25)
- main at 06d448b. Secrets set (3). Smoke 51679046811 SUCCESS. Scheduled fail 51734362081 fixed (auth import hardened). Gate selftest 51749345528 SUCCESS (code fixture doomscroller#3 + verifier new-file revert fix).
- Chain smoke 51749504503 SUCCESS: Chain step dispatched successor 51751316425 - cancelled by hand. Real 24/7 chain started: run 51751509657 (210-min window, 10/day quota) in_progress; daily-ops workflow state=active; ops branch dev/vps-2026-12-25 exists.
- Definition of done met: secrets+smoke ✓; chained back-to-back runs + 4h cron backstop, YAML parses, bash -n OK ✓; zero live sarthakdev143-lite refs in workflows/run-ops.sh (remaining hits are intentional: showcase snapshot/note, GOAL.md) ✓; GSoC org list expanded (20->41), weekly repo-scout merge-rate/AI/CLA filters unchanged ✓.
## Next 3 tasks
- [x] Account migration + 24/7 scheduling edits
- [x] Provision secrets (pipe-only) + push
- [x] Smoke-run daily-ops and verify; fresh reviewer on diff; chain smoke; real chain started
## Blocked on
- none (sole pending step is the smoke watcher, which resumes this session)
## Handoff
- Next: monitor `gh run list --workflow daily-ops.yml` (chain self-perpetuates; quota 10/day stops chaining, 4h cron restarts). Stop anytime: `gh workflow disable daily-ops`.
- Evidence: runs 51679046811, 51749504503, 51749345528 (gate), 51751509657 (live chain); ops branch dev/vps-2026-12-25; docs/daily/SUBMITTED-2026-12-25.md on that branch
- Commit identity (2026-12-25): workflows + agent prompt now commit as sarthakdev143 <148764141+sarthakdev143@users.noreply.github.com> (9a27ef2). OpenRefine#8191 commit rewritten 318d65d->670a84f same tree/diff, force-with-leased to sarthakdev143 fork; GitHub now attributes author/committer login = sarthakdev143. (gmail author email had linked to dead sarthakdev143-lite.) Chain continues: run 51751509657 SUCCESS, successor 51778110954 in Contributor window (10 cycles logged, ledger still 0 - cream bar rejecting all candidates so far).
- Model chain (51a47bb, owner preference): DeepSeek V4.1 Flash free primary -> Muse Ember 1.1 free -> Qwen4-35B-A3B NVIDIA -> best free. Verified live replies; fallback tests 5 pass, typecheck+shellcheck CI green (autopilot-scripts 51785225195). Takes effect from next chained run (in-flight run keeps Claude).
- FIRST PRODUCTION SUBMISSION (2026-12-25T12:07Z): neomjs/neo#24784 "fix(collection): reconcile sorter configs and live instances (#24780)" code+tests, 2 files, author/committer sarthakdev143@users.noreply.github.com (login resolves: sarthakdev143). Ledger line on dev/vps-2026-12-25 with verify_cmd recorded; nightly verify-claim audit will re-run it. **MERGED same day (by 16:35Z).**
- INCIDENT 2026-12-25/26: owner's replacement WRITE token was on the dead lite account (dispatch 403 "Must have admin rights" in run 51778110954 chain step; showcase rate-limited as user 142305614) and CI pinned opencode 2.2.1 lacked DeepSeek/Muse free ids with Claude removed from chain -> scheduled runs 51808407138..52001388997 all failed "no model in the chain replied". No Dec26 submissions (branch dev/vps-2026-12-26 created, ledger empty). FIXED 2026-12-26T23:03Z: WRITE/READ secrets restored to sarthakdev143 OAuth (pipe-only); CI pin 2.6.7; fallback chain = owner's 3 + Claude safety net (attempted regardless of listing) + every free model; verify step logs failed attempts (2593cd1). Owner guidance: narrow PAT must be generated ON sarthakdev143 with public_repo+workflow scopes. VERIFIED FIXED 2026-12-26T23:14Z: smoke 52022727168 SUCCESS (verify on CLI 2.6.7), successor 52023436002 cancelled, showcase updated to 8 merged PRs (neo included, +854/-98). Real 24/7 chain restarted: run 52023548760 in_progress, Credentials+Verify ✅. AUTO-CHAIN PROVEN 2026-12-27T02:47Z: 52023548760 SUCCESS (cycle+showcase+Chain step all success) -> successor 52046448452 auto-dispatched, in_progress at Contributor window, no manual trigger (scheduled check aut_2b4b25983001V0OHQBeUW897IZ). Dec26 ledger: 1 submission neomjs/neo#25092 (23:59Z) AUTO-CLOSED 00:02Z by own verify-claim audit (claim did not reproduce x2) - gate working, not a maintainer rejection. Dec27 ledger exists (0 lines yet). OpenRefine#8191 still OPEN/REVIEW_REQUIRED, 0 comments since Dec25 - awaiting maintainers, nothing to follow up.
- Open: replace gh OAuth write token with dedicated classic PAT (public_repo only) when convenient; watch first real submissions + PR quality in docs/daily/
- Dirty files: AGENTS.md + .opencode/test-baseline.txt untracked (pre-existing, do not commit)
