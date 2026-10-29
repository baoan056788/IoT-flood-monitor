# Verification record — 2026-10-29 (Asia/Bangkok)

## Automated

18/18 Node tests passed: five hysteresis boundary/hold cases, rain/inflow, pump/drain and LED, MANUAL override, no passive dry drainage, pause/reset, fixed step/speed equivalence, scenario complete/replay, no MQTT/network dependency in engine, volume limits, zero outflow when OFF/completed, initial LIVE isolation, TCP endpoint rejection, telemetry freshness and disconnect reset.

Vite production build succeeds. Three.js vendor chunk remains slightly above the 500 kB warning threshold (about 529 kB before gzip); this is a build warning, not a failed build. Initial HTTP GET returned 200. Browser console inspection returned no captured warnings/errors at the inspected point. This does not replace exhaustive runtime coverage.

Git diff check confirmed no changes to `src/main.cpp`, `platformio.ini`, `diagram.json`, or `wokwi.toml`; only `web/` was added.

## Observed browser interactions

- Real WebGL scene rendered; model, cutaway, vehicle, pump and labeled devices visible.
- Started scenario via button, selected speed, observed rain, rising water and chart/event updates.
- At approximately 70%, observed pump ON and LED ON; discharge became visible. Paused at 69.7%, after activation, and state held.
- Resumed; at approximately 40%, observed completed status, pump OFF, LED OFF, stopped discharge and ON/OFF event history.
- Reset and started again.
- MANUAL pump ON at low water stayed ON; pressing OFF turned pump/LED OFF.
- Device label opened GPIO34 information; focus button changed camera.
- Orbit drag and wheel zoom visibly changed view; reset camera restored view. Hide-house checkbox removed architecture.
- Explanation overlay displayed sensor → ESP32 → pump data paths and decision text.
- LIVE displayed unknown measurements and Disconnected; MQTT TCP URL rejected without connecting. No successful live broker test.
- Desktop reference-sized viewport 1586×992 and mobile 390×844 inspected. Mobile document scrollWidth equaled clientWidth (375 CSS px after scrollbar), no horizontal overflow. Sidebar scroll is needed on shorter screens.

## Screenshots

`rain-desktop.jpg`, `pumping-desktop.jpg`, `completed-desktop.jpg`, `live-disconnected.jpg`, `mobile.jpg` capture actual runtime states. Some captures precede the final car/detail refinements; `final-desktop.jpg` is the latest overview. Screenshots are evidence of the displayed state, not evidence of frame rate or physical calibration.

## Visual comparison with target

Layout and light teal/blue dashboard follow the reference; desktop proportions and named cards/navigation are present. Architecture and cutaway follow the concept, but the roof/house silhouette, planting, vehicle, textures and lighting do not match the reference's photoreal quality. Water is contained and responsive with subtle waves, but lacks realistic screen-space/planar reflections, refraction and caustics. Pump and pipe geometry is readable and state-linked. Typography is Vietnamese-capable with fallbacks. Full photoreal fidelity is NOT accepted/passed; see README remaining work.
