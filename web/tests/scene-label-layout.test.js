import test from "node:test";
import assert from "node:assert/strict";
import { placeSceneLabels } from "../src/scene-label-layout.js";

const water = { x: 145, y: 110, width: 112, height: 27 };
const pump = { x: 151, y: 111, width: 144, height: 30 };

test("overlapping captions separate using their measured sizes", () => {
  for (const [width, height] of [[305, 220], [620, 380], [1280, 540], [172, 81]]) {
    const result = placeSceneLabels(water, pump, width, height);
    const a = result.water, b = result.pump;
    assert.ok(Math.abs(a.x - b.x) >= (water.width + pump.width) / 2 + 8 - 1e-6 ||
      Math.abs(a.y - b.y) >= (water.height + pump.height) / 2 + 8 - 1e-6, `${width}×${height}`);
    for (const [pos, { width: w, height: h }] of [[a, water], [b, pump]]) {
      assert.ok(pos.x - w / 2 >= 8 && pos.x + w / 2 <= width - 8);
      assert.ok(pos.y - h / 2 >= 8 && pos.y + h / 2 <= height - 8);
    }
  }
});

test("stable, separated anchors are preserved and a missing caption reserves no space", () => {
  assert.deepEqual(placeSceneLabels(water, { ...pump, x: 320 }, 520, 240), {
    water: { x: 145, y: 110 }, pump: { x: 320, y: 111 },
  });
  assert.deepEqual(placeSceneLabels(null, { ...pump, x: 5 }, 320, 240), {
    water: null, pump: { x: 80, y: 111 },
  });
});
