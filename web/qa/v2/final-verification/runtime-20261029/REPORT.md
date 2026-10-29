# Final-source runtime verification — 2026-10-29 (Asia/Bangkok)

> Final acceptance review — 2026-10-29: **PASS — DEMO V2 FROZEN**. See [DEMO_V2_FREEZE.md](../../../../../docs/DEMO_V2_FREEZE.md) for the complete gate matrix, performance audit, limitations and presentation instructions. The earlier no-freeze decision below is retained as verification history; it is superseded by the final scope decision.

Browser permission recheck: PASS. The first browser operation was read-only cua.getState(); it returned the in-app browser without the previous disabled-setting error. No alternate browser access route was used.

Decision: **mandatory runtime flows and >=600-second soak PASS within the tested presentation workflow**. Visual intake clarity remains qualified below; no unconditional aesthetic/collision or target-GPU certification. No freeze document created in this verification-only request.

## Runtime results

| Criterion | Result | Evidence |
|---|---|---|
| Current source unchanged | PASS | All 58 SHA-256 manifest entries match before and after; source-verification.json and source-after.csv |
| Full Demo | PASS | Rain/rising, 70% ON, drainage, exact 40% OFF observed; full-complete-40-off.jpg, observations.json |
| Guided / NEXT STEP | PASS | All seven checkpoints observed on final source, two completed Guided runs; guided-1 through guided-7-off and laptop observations |
| Replay / Reset | PASS | Full replay cycles complete at 40%; Reset returns 10%, ready, 00:00. Six Full completions plus two Guided completions recorded across the session |
| Pause / Resume | PASS | Full pause at 64.0104510451%, clock 00:14 held between two observations 5.2 wall seconds apart; Resume reached 40% OFF. Guided Next Step and Continue also advance |
| Pump / LED / flow synchronization | PASS | 70.055% pump ON, dashboard LED ON; Pump Activation flow 1.998; final 40% OFF and zero flow; laptop-70-on-led.jpg and soak-final.jpg |
| Camera presets | PASS for inspected presentation views | All seven selected and rendered, position/target telemetry retained. Pump Focus exposes pump without ceiling in foreground |
| Manual Orbit / takeover / Resume Auto | PASS for exercised actions | Actual mouse drag changes camera position; manual checkpoint marker and Resume Auto transition observed. manual-orbit.jpg and observations.json |
| Intake / pipe / outlet | QUALIFIED PASS for presentation | Pump and pale intake particles visible, X-ray shows pipe particles, outlet jet visible at both requested sizes. Fine submerged convergence remains subtle; still images do not prove exact fluid trajectories |
| Continuous rendering soak >=600 s | PASS | 309 consecutive HUD windows from 2.108 to 619.270 s, span 617.162 s, maximum sample gap 2.017 s; same document, no reload/source edit; includes Guided pauses and multiple replay cycles |
| Console / WebGL | PASS for captured session | console.json contains only two Vite debug connection messages; 0 warning/error entries, no observed context-loss symptom |

Evidence: [observations.json](observations.json), [soak-samples.json](soak-samples.json), [summary.json](summary.json), [console.json](console.json), [source-verification.json](source-verification.json).

## Performance and resource observations

Medium, pixel ratio 1.25; desktop 1920x1080 and laptop 1366x768, plus initial default viewport. This is a mixed-camera, mixed-viewport functional soak, not a controlled GPU benchmark. Tests/build already PASS were not rerun.

After excluding the first 120 seconds (250 two-second windows), FPS min/mean/max = 56.67 / 91.75 / 100.20. Mean window p95 = 13.38 ms; mean window p99 = 16.05 ms; worst window p99 = 39.70 ms. These are window statistics, not global percentiles or 1% lows.

JS heap used ranged 54.15–99.30 MB (decimal) after warmup, with downward steps; final = 62.50 MB. Geometry resources warm from 510 through 516 to 517 as X-ray/particles/views become visible; from 140 seconds onward all samples are exactly 517 geometries / 54 textures. Initial texture 58 becomes 54 after viewport resizing (render targets). No sustained monotonic resource growth observed in this trace. This does not prove absence of leaks, measure VRAM/process memory, or certify RTX 2050.

## Visual evidence and limits

- [Laptop intake](laptop-intake.jpg), [laptop X-ray](laptop-intake-xray.jpg), [laptop outlet ON](laptop-outlet-on.jpg), [laptop 70% ON/LED](laptop-70-on-led.jpg), [laptop 40% OFF](laptop-40-off.jpg).
- [Desktop intake ON](desktop-intake-on.jpg), [desktop outlet ON](desktop-outlet-on.jpg), [manual orbit](manual-orbit.jpg), [final completed state](soak-final.jpg).

Use the full-page evidence above for complete viewport framing. Some earlier fullPage:false images in this directory were clipped by the browser capture surface and must not be used as full-width layout evidence. Earlier historical partial snapshots in other QA directories retain their revision limits.

Preset transitions and a representative supported manual orbit were exercised; arbitrary orbit/pan/trees and triangle-level collision coverage are not exhaustively certified. Intake appearance remains fine/subtle, but pump/outlet presentation is inspectable. No code, firmware, MQTT contract or GLB edits, no LIVE connection, no commit/push.

## Final acceptance audit supplement

Raw trace rechecked without rerunning tests/build or runtime. Draw calls after 120 seconds: min/mean/max 661 / 931.752 / 1721; full trace 661 / 941.350 / 2733. Comparable completed overview observations around 531/573/619 seconds all retain 1642 calls and 3589751 submitted triangles. Draw calls vary with view/quality/effects and do not themselves measure memory.

Startup must be included in the record: first High window at 2.108 seconds is 8.54 FPS with p95/p99 511.5 ms. Full-trace mean FPS is 91.14. Full-trace heap used peaks at 140.71 MB; heap total at 166.43 MB. After 120 seconds, heap total min/mean/max is 127.11 / 134.53 / 141.27 MB; final heap used/total is 62.50 / 136.03 MB. The steady-state metrics above do not describe startup smoothness.

Resource warmup starts at 482 geometries, then 494/510/514/516/517; the earlier paragraph starts its description after initial loading. Texture count is 57 initially, then 58, then 54; the change coincides with viewport resizing. Render-target allocation is an interpretation, not a measured attribution. All samples from 140 seconds retain 517 geometries / 54 textures. No evidence of abnormal sustained resource growth in this observed trace; no absolute no-memory-leak claim.

Fine intake visibility is a presentation/aesthetic limitation, without observed impairment of controller, pump/LED state, flow gating or outlet. Exact fluid physics, arbitrary-angle collision certification and an unavailable RTX 2050 benchmark are not mandatory DEMO gates. All mandatory DEMO criteria PASS; LIVE MQTT/end-to-end work is the next priority and requires separate evidence.
