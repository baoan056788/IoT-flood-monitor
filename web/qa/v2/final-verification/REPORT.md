# DEMO V2 — final verification only

> Final decision — 2026-10-29: **PASS — DEMO V2 FROZEN**. The mandatory runtime evidence is now complete and source hashes still match. See [freeze decision](../../../../docs/DEMO_V2_FREEZE.md) and [runtime evidence](runtime-20261029/REPORT.md). CONDITIONAL / NOT TESTED entries below describe earlier verification stages and are superseded for the DEMO acceptance scope.

Date: 2026-10-29 (Asia/Bangkok)
Decision: **CONDITIONAL — NOT FROZEN**.

No implementation changes were made in this round. Before/after SHA-256 manifests match for all recorded source, tests, public assets (including residence.glb), dependency manifests and firmware main.cpp: **0 changed files**. See source-before.csv, source-after.csv and results.json. No commit/push.

## Current-round results

| Mandatory criterion | Result | Evidence |
|---|---|---|
| Regression suite | PASS | 33/33, tests.txt; exit 0 |
| Production build | PASS | build.txt; exit 0. Existing >500 kB chunk warning remains |
| Source unchanged during verification | PASS | manifests match |
| Full Demo: rain → 70% ON → drain → 40% OFF, LED/pipe sync | NOT TESTED this round | Browser access blocked |
| Replay and Reset on final source | NOT TESTED this round | Browser access blocked |
| Guided: all seven checkpoints, Next Step, Pause/Resume | NOT TESTED this round | Browser access blocked |
| Presets, supported Manual Orbit, Auto/Takeover/Resume | NOT TESTED this round | Browser access blocked |
| Intake/pipe/outlet clarity during presentation | NOT TESTED this round | Previous limited evidence remains in freeze-review; no new screenshots |
| Continuous final-source soak >=600 s with replay cycles | NOT TESTED | Browser access blocked; no new runtime trace |
| FPS/frame time/JS heap/resource trend | NOT TESTED | No samples collected this round |
| Console/WebGL errors | NOT TESTED | No console access this round |

## Exact blocker

`cua.getState()` returned `browsers: []` and `Browsers: Error: Local browser use is disabled in Work settings`. Browser automation was not attempted through an alternate route. browser-blocker.txt records the error. Native app inventory being available does not establish browser permission.

No runtime evidence or screenshot was generated this round. Previous runtime screenshots and partial verification are linked from [freeze-review/REPORT.md](../freeze-review/REPORT.md); they remain historical evidence with their original revision limits. Neither the prior 617.9-second soak nor older successful Guided/Full runs satisfy verification of the current final source.

## Freeze gate / impact

No observed test/build failure. The blocking issue is incomplete mandatory runtime verification, rather than a confirmed simulation defect. The DEMO can retain its existing presentation workflow, but this report cannot certify final-source replay, camera stability or resource behavior over 600 seconds. Arbitrary camera angles, exact fluid dynamics, aesthetic refinements and an untested RTX 2050 benchmark are not added as freeze blockers.

JS heap is JavaScript-managed memory; geometries/textures are renderer resource counts, not measured VRAM bytes. No assertion about the absence or presence of a memory leak is made without a suitable trace. No performance PASS is assigned to any untested GPU.

`docs/DEMO_V2_FREEZE.md` has not been created. DEMO implementation work stops here, as requested. Remaining verification requires Local Browser Use to be enabled in Work settings; then run the unchanged source, all mandatory flows and >=600 seconds of observed rendering, saving screenshots, metrics and console evidence. Do not start LIVE MQTT integration or change the existing contract as part of this verification-only round.

## Browser permission recheck — 2026-10-29T16:04:40.8916203+07:00
Read both final-verification and freeze-review reports. Retried Local Browser Use with cua.getState(); result remains browsers=[] with the error 'Local browser use is disabled in Work settings'. Browser verification stopped immediately. No new runtime screenshots, telemetry or soak evidence; no unit/build rerun and no implementation changes in this follow-up. Decision remains CONDITIONAL; freeze document not created.



## Runtime continuation — 2026-10-29 19:38 +07

Browser read-only permission recheck PASS. Final-source Full/Guided (all seven checkpoints), Replay/Reset, Pause/Resume, camera presets/manual orbit/takeover/resume and >=600-second continuous rendering soak are now tested. Trace: 309 HUD windows, 617.162-second span, maximum gap 2.017 seconds. Zero captured console warnings/errors. All 58 source manifest hashes still match; existing tests/build were not rerun. No implementation changes or commit/push.

This supersedes the NOT TESTED runtime entries and permission blocker above for this continuation. See [runtime-20261029/REPORT.md](runtime-20261029/REPORT.md) for results, metrics and visual limitations. Runtime gate PASS for the exercised presentation workflow; fine intake visibility and exhaustive arbitrary camera/GPU guarantees remain qualified, so no unconditional freeze document is created.
