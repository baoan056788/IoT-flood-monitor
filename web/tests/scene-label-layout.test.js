import test from "node:test";
import assert from "node:assert/strict";
import { applySceneLabelPositions, layoutSceneLabels } from "../src/scene-label-layout.js";

const water = { x: 145, y: 110, width: 112, height: 27 };
const pump = { x: 151, y: 111, width: 144, height: 30 };

test("overlapping captions separate using their measured sizes", () => {
  for (const [width, height] of [[305, 220], [620, 380], [1280, 540], [172, 81]]) {
    const [a, b] = layoutSceneLabels([water, pump], width, height);
    assert.ok(Math.abs(a.x - b.x) >= (water.width + pump.width) / 2 + 8 - 1e-6 ||
      Math.abs(a.y - b.y) >= (water.height + pump.height) / 2 + 8 - 1e-6, `${width}×${height}`);
    for (const [pos, { width: w, height: h }] of [[a, water], [b, pump]]) {
      assert.ok(pos.x - w / 2 >= 8 && pos.x + w / 2 <= width - 8);
      assert.ok(pos.y - h / 2 >= 8 && pos.y + h / 2 <= height - 8);
    }
  }
});

test("stable, separated anchors are preserved and a missing caption reserves no space", () => {
  assert.deepEqual(layoutSceneLabels([water, { ...pump, x: 320 }], 520, 240),
    [{ x: 145, y: 110 }, { x: 320, y: 111 }]);
  assert.deepEqual(layoutSceneLabels([null, { ...pump, x: 5 }], 320, 240),
    [null, { x: 80, y: 111 }]);
});

test("five coincident default labels avoid the source switch and fit a compact viewport", () => {
  const reserved = [{ x: 100, y: 33, width: 182, height: 44 }];
  const labels = [112, 121, 130, 143, 155].map(width => ({ x: 114, y: 55, width, height: 28 }));
  const positions = layoutSceneLabels(labels, 300, 310, { reserved });
  assert.ok(positions.every(Boolean));
  const boxes = [...reserved, ...positions.map((pos, i) => ({ ...labels[i], ...pos }))];
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i+1)) {
    assert.ok(Math.abs(a.x-b.x) >= (a.width+b.width)/2+8 || Math.abs(a.y-b.y) >= (a.height+b.height)/2+8);
  }
});

test("repeatedly hiding labels removes every readout and restores new positions", () => {
  const labels = Array.from({ length: 7 }, () => ({ el: { style: {} } }));
  for (let i = 0; i < 4; i++) {
    applySceneLabelPositions(labels, labels.map(() => null));
    assert.ok(labels.every(({ el }) => el.style.visibility === "hidden"));
    applySceneLabelPositions(labels, labels.map((_, index) => ({ x: 90 + i, y: 30 + index * 25 })));
    assert.ok(labels.every(({ el }, index) => el.style.visibility === "" &&
      el.style.left === (90 + i) + "px" && el.style.top === (30 + index * 25) + "px"));
  }
});
