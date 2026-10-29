# Smart Basement V2 — Final Acceptance

Date: 2026-10-29, Asia/Bangkok. Decision: **CONDITIONAL**. No unconditional freeze declared.

## Scope and changes

Retained house GLB, dashboard, simulation/controller, thresholds 70/40, Guided/Explain/Auto Camera, firmware and MQTT contract. This pass changed only:
- src/scene.js: bounded acceptance telemetry (400 windows maximum); X-ray shell opacity and material recompilation; internal particles rendered as an explicit X-ray overlay so shell does not hide them.
- src/main.js: after a completed scenario, entering an independent experiment clears completed status before play. Without this fix MANUAL commands changed but simulation time stayed stopped. Retested via browser: clock advanced after completion and dry MANUAL ON had no discharge.

X-ray particles remain 0.06 radius within a 0.13-radius pipe. In X-ray mode they intentionally ignore depth to show the internal route; this can also show them through nearby structure. Normal view remains opaque.

## PASS / limitations

| Check | Result | Evidence |
|---|---|---|
| Existing 32 tests | PASS | tests-final.txt, includes 200 engine reset/replay cycles |
| Production build | PASS | build-final.txt; vendor chunk warning remains |
| Protected firmware, LIVE adapter, house GLB | PASS | protected-files.json |
| Pump OFF initial | PASS | pump-off-initial.jpg |
| Guided 70% Pump/LED ON | PASS runtime | pump-on-70.jpg, actual 70.1% activation |
| X-ray pipe | PASS after fix | pipe-xray-final.jpg, new source/new radius; corrected shell transparency |
| Internal movement direction | PASS observed | pump-to-outlet route while advancing simulation; screenshots show positions only, not motion |
| Intake water effect | PARTIAL | effects active with water, but submerged intake particles are difficult to distinguish at full surface opacity; not accepted as a physically accurate intake simulation |
| Outside outlet discharge | PASS | outlet-final.jpg; jet lands on outside terrain, not garage |
| 40% OFF/flow stopped | PASS | pump-off-40-final.jpg |
| Dry MANUAL ON, LED ON, no forced flow | PASS | dry-manual-final.jpg; clock runs after latest UI fix |
| Full, Guided, replay | PASS | guided checkpoints observed and Full completed at 40%; final-source Full completed after UI fix |
| Pause/resume/reset | PASS | Guided pauses and manual resume; reset returns to initial state |
| 50% keeps ON | PASS unit/logic | existing hysteresis checks and draining state; no exact-50% runtime screenshot in this pass |
| LIVE isolation | PASS runtime | disconnected LIVE measurements dashes; no demo water/flow substituted |
| Console/WebGL | PASS observed | console-final.json has no captured warnings/errors |
| Minimum 10 minute observation | PASS | session-10min.json, 617.9 seconds / 308 windows |
| Target RTX 2050 | NOT TESTED | host inventory is AMD integrated + GTX1650, active rendering adapter not established |
| Exhaustive collision-free manual orbit | NOT TESTED | see camera-qa.md |

All listed screenshots in this directory were captured in this acceptance run. Files with '-final' were captured after the X-ray fix. Earlier images in qa/v2 are not used to establish final particle correctness.

## Controlled performance

Viewport override 1586×992; canvas CSS 1122×912; overview camera (-13.5,9.4,22), target (0,3.6,0); pixel ratio approximately 1.0 for included samples. High and Medium use same ratio. Warmup and non-overview samples excluded. Raw windows and filters are retained in session-10min.json, summarize.py, summary.json. Samples are two-second windows; arithmetic mean FPS and **mean of window p99 frame times**, not a global 1% low. Triangles/calls include shadow and postprocessing submissions.

| State | Quality | Windows | Mean FPS | Mean window p99 ms | Mean triangles | Mean calls |
|---|---|---:|---:|---:|---:|---:|
| Dry overview | High | 55 | 65.63 | 22.99 | 5,982,690 | 2,733 |
| Dry overview | Medium | 35 | 90.21 | 18.79 | 3,589,751 | 1,642 |
| Rain rising, pump OFF | High | 18 | 69.85 | 21.43 | 6,006,701 | 2,767 |
| Rain rising, pump OFF | Medium | 8 | 86.97 | 18.76 | 3,606,615 | 1,665 |
| Pump + X-ray + Explain | High | 23 | 60.18 | 24.37 | 6,029,288 | 2,894 |
| Pump + X-ray + Explain | Medium | 15 | 86.26 | 18.49 | 3,618,287 | 1,749 |

The rain/pump windows are selected from ongoing hydraulic cycles; water level varies naturally. They are condition-matched overview samples, not exact identical-level A/B frames. Host GPUs listed in hardware.json; browser GPU selection is unknown. Another earlier preview tab existed; results apply to this browser session, not an isolated GPU lab.

## Memory and repeated execution

JS heap ranged 54.0–113.1 MB (decimal); initial warm sample 79.1 MB, final 87.1 MB. GC-like downward steps occurred. Geometry counter rose 482→523 as water/particles/passes became visible, then remained at 523 through later samples; texture count stabilized at 58. Counters represent renderer resource tracking and JS heap estimates, not GPU VRAM or OS process memory.

No evidence of monotonic unbounded growth in this observed 10-minute session. This does **not** prove absence of memory leaks. The observation included repeated AUTO rain/pump cycles and reset/manual use. Automated 200 cycles test engine buffers only, not browser/GPU memory. The long session preceded the last X-ray visibility and MANUAL-after-completion fixes. Final patched source received shorter runtime regressions, not another 10-minute soak. Final-source replay memory comparison remains NOT TESTED at that duration.

## Acceptance decision and team guidance

**CONDITIONAL**: ready for supervised DEMO presentation, with Medium recommended. No critical simulation or command/flow bug remains observed. Unconditional freeze is withheld because exhaustive camera collision checking, clear intake close-up, and a final-patched-source 10-minute replay soak are still incomplete. No docs/DEMO_V2_FREEZE.md was created, in accordance with the requested PASS-only gate.

Run npm ci, npm run dev -- --port 5178. For presentation: DEMO → Medium → Explain → Auto Camera → Start. Use Guided + Next Step to discuss hysteresis; use X-ray briefly to show internal route. Use Reset before changing demo type. Use fixed camera presets rather than unrestricted orbit during presentation. LIVE integration can begin against preserved contract, but should retain this DEMO snapshot and the listed conditional status.

No AI images, firmware changes, commit or push.

## Subsequent freeze review — 2026-10-29
The latest camera/intake/label and paused-slider corrections, verification status and fresh runtime evidence are documented in [../freeze-review/REPORT.md](../freeze-review/REPORT.md). Decision remains CONDITIONAL. The earlier soak does not validate the revised final source. Browser access became disabled before the new 10-minute run completed. No freeze document created.

