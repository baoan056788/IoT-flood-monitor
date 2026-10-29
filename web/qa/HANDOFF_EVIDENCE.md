# Evidence included in the team handoff

Current decisions are in [TEAM_HANDOFF](../../docs/TEAM_HANDOFF.md), [DEMO freeze](../../docs/DEMO_V2_FREEZE.md) and [LIVE-01](../../docs/LIVE_01_INTEGRATION_REPORT.md).

The handoff preserves final-source DEMO evidence in `v2/final-verification/` (including the 309-window soak, summary, console, source manifests and presentation screenshots), the small supporting freeze-review evidence, and LIVE-01 tests/build, public-broker probes, clearly labeled local-fixture checks and screenshots. `live-01/frozen-baseline/` preserves the three original web files, byte-for-byte, to recover the DEMO freeze reference alongside the other unchanged files.

The 3.26 MiB final-source `observations.json` is retained because freeze reports link to it and it substantiates checkpoint/resource observations. `soak-samples.json` is the standalone final 309-window trace. Neither is new LIVE-01 soak evidence. QA content predating these final decisions is historical, not a fresh acceptance result.

Excluded from Git, retained locally by explicit `.gitignore` rules:

- Initial `qa/*.jpg`, `qa/visual-overhaul/`, and early `qa/v2/*.jpg` screenshots.
- `v2/final-acceptance/*.jpg` and `session-*.json`: older screenshots/raw sessions superseded by final-source evidence. Their original reports and small summaries remain for historical context; links from those reports to excluded files are intentionally archival/local-only.
- One-off source patch tools `v2/final-acceptance/fix-xray.py`, `instrument.py`, `v2/freeze-review/patch.py`, `v2/scene-before.txt` and `web/scripts/integrate-visuals.py`. Do not rerun old patch tools against frozen source.
- Build products, dependency caches, original downloaded vegetation directories, Blender backup, personal editor configuration and secret-file patterns. Ready-to-use `*-web.glb` vegetation, house/SUV GLBs, HDR, water normal and textures ARE included; running the website needs no Blender or asset regeneration.

`handoff/` contains fresh handoff test/build logs, firmware build outcome, safety audit and file-selection evidence. Secret scanning is pattern-based; an empty finding list is not an absolute guarantee. No credential values are printed by the audit script.

Recorded SHA-256 manifests contain original absolute paths for provenance. On another machine compare hashes by repository-relative suffix; do not assume `D:\HK2\IOT\DA_IoT\iot-flood-monitor` exists there. Never regenerate historical evidence solely to replace its paths.
