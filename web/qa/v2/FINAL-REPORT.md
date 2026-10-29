# V2 finalization audit — 2026-10-29 Asia/Bangkok

This report supersedes the NOT TESTED browser status in V2.md for the specific observations below.

## Audit: retained implementation

All V2 features existed before this pass: shared sump mapping; gauge/ticks; flow gating; X-ray; camera director; seven guided checkpoints; explain copy; 31 tests. This pass did not rebuild them. Firmware, LIVE adapter and residence GLB were verified unchanged using protected hashes (protected-final.json).

## Corrections in this pass

- Moved physical sensor/gauge forward because the motor occluded it at the actual sensor camera. Added compact screen gauge with the same percentage and 40/70 markers. Mapping remains 40% below floor by 0.12 m, 70% above by 0.24 m, explicitly simulated.
- Connected pump head to the existing pipe after relocating pump into sump.
- Reduced pipe particle radius from 0.155 to 0.06 to fit a 0.13-radius pipe; made internal core translucent so it does not hide moving particles.
- Cleared Pump Started highlight when simulation clock resets.
- Recorded final 40% history sample at completion so chart ends at actual stop.
- Replaced deprecated RGBELoader with HDRLoader.
- Added 200-cycle deterministic replay regression with bounded event/history checks.

Changed this pass: src/scene.js, src/water-instrumentation.js, src/style.css, src/simulation.js, src/architectural-assets.js, tests/v2.test.js, V2.md and this report. Existing house GLB and firmware remain unchanged.

## Results

| Verification | Status | Evidence / scope |
|---|---|---|
| Regression tests | PASS | 32/32, tests-final.txt; includes existing 18 and 200 repeated engine runs |
| Production build | PASS | build-final.txt; large Three.js vendor chunk warning remains |
| Protected files | PASS | protected-final.json |
| Initial browser load/assets | PASS | actual Chromium in-app browser at localhost:5178 |
| Guided seven checkpoints / Next Step | PASS | Rain, Rising, Sensor, Decision (~70.1%), Activation (~70%), Drainage (60%), Deactivation (40%) observed through UI |
| Full demo replay | PASS | two Full cycles observed completed at 40% with LED/pump OFF, plus one Guided cycle |
| X-ray intake/pipe/discharge gating | PARTIAL | active pumping/X-ray captured; dry MANUAL case inspected without visible discharge; mathematical gating covered by tests; outlet splash not separately inspected close-up |
| Gauge/readout | PASS with limitation | runtime level and threshold labels visible; below-floor physical gauge partly occluded, screen gauge provides readout |
| Camera manual takeover/resume | PASS | drag enabled Resume Auto Camera; resume disabled it; auto guided focus visibly changed angles |
| Camera no collision for arbitrary orbit | NOT TESTED | prescribed guided views exercised; not exhaustive collision proof |
| LIVE isolation | PASS | switch displayed dashes/no simulated measurements; successful live broker telemetry NOT TESTED |
| Console/WebGL | PASS for observed session | no captured error entries; one old RGBELoader deprecation before loader correction; no newly observed WebGL error |
| GPU sustained performance/memory | NOT TESTED | snapshots only; no target-hardware or long-duration memory benchmark |

## Performance evidence

Desktop viewport override 1586×992. HUD render dimensions 1122×912, High, pixel ratio ~1.0, overview, reset level 10%, no rain, no explain, X-ray checked. Before final flow/highlight correction: 65.42 FPS / p95 17.9 ms / 5,980,770 submitted triangles / 2732 calls. After: 48.53 FPS / p95 24.2 ms / exactly the same submitted triangles and calls. Raw JSON stored as performance-before.json and performance-after.json.

These are individual two-second HUD windows, not a controlled long benchmark. Other observed overview samples varied around 41–65 FPS. Guided close-ups showed ~90–100 FPS, but are not comparable to overview. No claim of zero regression, stable minimum FPS or RTX2050 PASS is made. Counters include shadow/postprocessing submissions, not unique scene polygon counts. Medium was selectable and rendered; no sustained Medium benchmark was collected.

## Evidence

- pump-xray.jpg: actual Guided activation and visible water/pipe state; captured before final particle-radius adjustment.
- completed.jpg: actual 40% deactivation checkpoint.
- dry-manual.jpg: zero-level manual trial with no visible discharge.
- final-overview.jpg: latest overview capture, if present.

Screenshots are actual runtime, not generated illustrations. Rendering/text quality is limited by screenshot capture scaling.

## Acceptance decision

Functional simulation and checkpoint demonstration are ready for a supervised presentation. **Full V2 acceptance remains CONDITIONAL**, not an unconditional PASS: conduct a sustained target-device performance/memory run and final outlet close-up/camera collision checks. No firmware or MQTT contract changes, no commit/push.
