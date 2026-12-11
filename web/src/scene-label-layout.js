const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

// Input order is priority. Labels that cannot fit yield to the labels already placed.
export function layoutSceneLabels(labels, width, height, { gap = 8, reserved = [] } = {}) {
  const occupied = reserved.slice();
  return labels.map(label => {
    if (!label || label.width + 2 * gap > width || label.height + 2 * gap > height) return null;
    const w = label.width / 2;
    const h = label.height / 2;
    const left = gap + w, right = width - gap - w;
    const top = gap + h, bottom = height - gap - h;
    const x = clamp(label.x, left, right), y = clamp(label.y, top, bottom);
    const xs = new Set([x, left, right]);
    const ys = new Set([y, top, bottom]);
    const bounds = occupied.map(rect => ({
      minX: rect.x - (rect.width / 2 + w + gap),
      maxX: rect.x + (rect.width / 2 + w + gap),
      minY: rect.y - (rect.height / 2 + h + gap),
      maxY: rect.y + (rect.height / 2 + h + gap),
    }));
    for (const { minX, maxX, minY, maxY } of bounds) {
      if (minX >= left) xs.add(minX);
      if (maxX <= right) xs.add(maxX);
      if (minY >= top) ys.add(minY);
      if (maxY <= bottom) ys.add(maxY);
    }
    let best = null, bestDistance = Infinity;
    for (const a of xs) {
      if (a < left || a > right) continue;
      for (const b of ys) {
        if (b < top || b > bottom) continue;
        const distance = (a - x) ** 2 + (b - y) ** 2;
        if (distance >= bestDistance || bounds.some(rect =>
          a > rect.minX && a < rect.maxX && b > rect.minY && b < rect.maxY)) continue;
        best = { x: a, y: b };
        bestDistance = distance;
      }
    }
    if (best) occupied.push({ ...best, width: label.width, height: label.height });
    return best;
  });
}

export function applySceneLabelPositions(labels, positions) {
  labels.forEach(({ el }, index) => {
    const position = positions[index];
    el.style.visibility = position ? "" : "hidden";
    if (!position) return;
    el.style.left = Math.round(position.x) + "px";
    el.style.top = Math.round(position.y) + "px";
  });
}
