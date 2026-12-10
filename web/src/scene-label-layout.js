const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function placeSceneLabels(water, pump, width, height, gap = 8) {
  const fit = (label, x = label.x, y = label.y) => ({
    x: clamp(x, gap + label.width / 2, width - gap - label.width / 2),
    y: clamp(y, gap + label.height / 2, height - gap - label.height / 2),
  });
  const waterPosition = water && fit(water);
  const pumpPosition = pump && fit(pump);
  if (!waterPosition || !pumpPosition) return { water: waterPosition, pump: pumpPosition };

  const horizontal = (water.width + pump.width) / 2 + gap;
  const vertical = (water.height + pump.height) / 2 + gap;
  const clear = ({ x, y }) => Math.abs(x - waterPosition.x) >= horizontal - 1e-6 ||
    Math.abs(y - waterPosition.y) >= vertical - 1e-6;
  if (clear(pumpPosition)) return { water: waterPosition, pump: pumpPosition };

  const candidates = [
    fit(pump, pumpPosition.x, waterPosition.y - vertical),
    fit(pump, pumpPosition.x, waterPosition.y + vertical),
    fit(pump, waterPosition.x - horizontal, pumpPosition.y),
    fit(pump, waterPosition.x + horizontal, pumpPosition.y),
  ].filter(clear);
  const distance = ({ x, y }) => (x - pumpPosition.x) ** 2 + (y - pumpPosition.y) ** 2;
  if (candidates.length) {
    return { water: waterPosition, pump: candidates.reduce((best, next) =>
      distance(best) <= distance(next) ? best : next) };
  }

  // If the anchor sits in the middle of a narrow viewport, move the pair together.
  const top = clamp(waterPosition.y - water.height / 2, gap,
    height - water.height - pump.height - 2 * gap);
  return {
    water: { x: waterPosition.x, y: top + water.height / 2 },
    pump: { x: pumpPosition.x, y: top + water.height + gap + pump.height / 2 },
  };
}
