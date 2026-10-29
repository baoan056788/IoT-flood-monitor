# Smart Basement V2 — freeze review, 2026-10-29

Decision: **CONDITIONAL — NOT FROZEN**.

## Changes (small corrections only)

- `src/scene.js`: lower Pump Focus at (0.8,1.7,8.8), target (4,0.3,2.8); offsets for water/pump/LED labels; camera target limits and conservative collision envelopes; X-ray particles depth-test against real geometry again so unrelated walls occlude them.
- `src/camera-bounds.js`: conservative house/retaining-earth envelopes and minimum camera elevation. This is not a triangle-level collision solver or tree collision model.
- `src/water-instrumentation.js`: intake particles now start outside motor footprint (0.85 m radius) at water surface and converge down toward intake. Flow gating unchanged; water calculations unchanged.
- `src/main.js`: initial-level slider preserves Pause, preventing rapid water loss while adjusting a presentation snapshot.
- `tests/camera-bounds.test.js`: envelope/floor boundary regression.

Protected hashes verify firmware, LIVE adapter and residence GLB unchanged. Simulation engine and 70/40 controller were not modified in this pass. No redesign or new scenario. No commit/push.

## Verification

| Item | Status | Evidence and limits |
|---|---|---|
| All previous tests + camera bound test | PASS | 33/33, tests.txt |
| Production build | PASS | build.txt, large vendor chunk warning remains |
| Pump Focus | PASS for inspected views | lower view exposes motor/sump and pipe, desktop-intake-70.jpg; no ceiling occupying foreground |
| Intake visibility | IMPROVED / PARTIAL | visible pale particles around pump now converge from wider area; fine submerged motion remains subtle, screenshots do not prove trajectory |
| X-ray | PASS for inspected views | current radius remains 0.06, depthTest true; visible pipe particles and no unconditional wall-through rendering |
| Full Demo/replay | PASS on earlier patch in this pass | observed completed at 40%; after final slider-only correction not replayed to completion before browser access ended |
| Guided Demo | PASS on earlier patch | observed 70% decision/activation and prior checkpoints; final slider-only correction is not a second Guided engine |
| 50% AUTO Pump ON | PASS runtime on final source | exact 50.0% and KEEP PREVIOUS STATE (ON), 50-pump-on-final.jpg |
| 70% Pump ON | PASS runtime | 70-pump-on-final.jpg and earlier Guided activation image; see note about UI refresh lag below |
| 40% OFF | PASS on earlier patch | 40-off-laptop.jpg; final source must still receive full replay verification |
| MANUAL / Pause slider | PASS runtime | changing initial-level while paused holds time after correction; switching AUTO retained hysteresis |
| UI 1366×768 | PASS layout check | innerWidth=1366, scrollWidth=1366; sidebar scroll required, laptop-pump.jpg |
| UI 1920×1080 | PASS layout check | innerWidth=1920, scrollWidth=1920; desktop screenshots captured |
| Preset/manual collision coverage | PARTIAL | camera envelopes unit-tested; Pump view inspected; arbitrary orbit/pan/trees and every transition not exhaustively validated on final source |
| Final-source 10-minute soak | NOT COMPLETED | session restarted after intake and Pause-slider corrections; Local Browser Use was disabled mid-run before a saved 10-minute trace could be collected |
| Final-source FPS/heap/resource trend | NOT TESTED at required duration | HUD snapshots observed about 62–100 FPS Medium across overview/close-up; not comparable benchmark. No final trace exported after access ended |
| Final-source WebGL/console | NOT TESTED exhaustively | scene visibly rendered, but final console export was blocked when browser access ended |

## Evidence notes

All screenshots are actual browser screenshots. `43-manual-on.jpg` is intentionally named for the observed ~43% state; it is not evidence for 50%. `50-pump-on-final.jpg` is the later exact paused-50% state. `70-pump-on-final.jpg` was captured immediately after range input, so one dashboard refresh can lag 180 ms; the subsequent accessibility snapshot confirmed 70% / PUMP ON / correct decision. `outlet-final-source.jpg` shows the same external pipe route; capture framing may crop the far right of the source viewport in the tool display. Do not infer full unobstructed outlet acceptance from that crop alone.

The prior 617.9-second trace in `../final-acceptance/` does not apply to this final source. It has not been relabeled as a new soak. No claim of no memory leak, no stable target-GPU guarantee.

## Impact on presentation and freeze gate

Supervised presentation can use Medium, fixed presets and paused threshold snapshots. Reduced label overlap and lower Pump Focus improve explanation. Remaining blockers to unconditional freeze are the uninterrupted final-source 10-minute trace, post-fix complete Full/Guided replay, final console export and broader collision/intake visual QA. These are verification gaps, not an observed controller failure. `docs/DEMO_V2_FREEZE.md` was not created because mandatory criteria are not all PASS.

To finish once browser permission returns: run the exact source manifest in source-final.csv without editing, collect >=600 seconds of acceptance HUD windows, exercise replay/Reset/Full/Guided and compare resource counts after warmup; capture outlet, 40% OFF and intake at both sizes; inspect console. Stop and restart soak after any further source edit.

## Verification-only follow-up — 2026-10-29
See [../final-verification/REPORT.md](../final-verification/REPORT.md). Source unchanged; 33/33 tests and production build PASS again. Local Browser Use remains disabled, so required runtime/600-second soak remain NOT TESTED this round. Decision: CONDITIONAL, no freeze document. Implementation work stopped; no commit/push.

