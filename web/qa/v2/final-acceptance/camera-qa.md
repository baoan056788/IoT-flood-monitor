# Camera QA

Observed in Chromium in-app browser, 1586×992.

| Camera action | Result |
|---|---|
| Overview/reset | PASS: whole residence/garage visible; reset recovered after close-up and drag |
| Water Sensor preset | PASS framing with limitation: below-floor sensor marks are partly occluded by sump/floor; screen gauge remains readable; camera-sensor.jpg |
| ESP32 preset | PASS: cabinet visible, camera-esp32.jpg |
| Pump preset | PASS: motor/intake region visible; pipe-xray-final.jpg |
| Drain preset | PASS: outlet and exterior landing visible, outlet-final.jpg |
| Guided transitions | PASS observed event sequence; no visible camera embedding on exercised path |
| Manual orbit | PASS for exercised short drag; no guarantee for arbitrary orbit/pan/zoom |
| Resume Auto Camera | PASS: drag relinquished ownership; resume button accepted action |
| Reset after close-up/orbit | PASS: overview restored, not stuck |
| All possible camera collision paths | NOT TESTED; existing distance/polar limits and waypoint are not a general collision solver |

No new camera controller was added since no reproducible collision was established in the exercised routes. Do not interpret this table as exhaustive collision certification.
