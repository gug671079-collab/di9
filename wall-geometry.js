"use strict";

(() => {
  const size = 90;
  // The original two rows keep their coordinates when the wall grows around them.
  const area = {left: -3500, right: 4500, top: -3865, bottom: 4135};

  function presets() {
    return [
      [7,  62,  68, 1.04, -15], [4,  53, 180, .91,  11],
      [1, 150,  54,  .85,  14], [2, 143, 204, .96, -12],
      [3, 298,  62,  .96,  -8], [8, 305, 199, 1.06, 16],
      [5, 391,  88, 1.07,  17], [0, 402, 198, .90,  -8],
      [6, 490,  65, 1.02,  -9], [7, 496, 178, 1.08, 12],
      [2, 579,  77,  .90,  13], [3, 590, 202, .93, -16],
      [0, 671,  65, 1.06, -14], [4, 683, 184, 1.04,  7],
      [1, 765,  87,  .98,   6], [6, 776, 201, .96, -12],
      [8, 855,  60,  .93, -15], [5, 867, 178, .97,  17],
      [7, 947,  77, 1.07,  11], [2, 963, 200, 1.02, -5]
    ].map(([type, x, y, scale, angle], i) =>
      ({no: i + 1, type, x, y, scale, angle, preset: true, revision: 1}));
  }

  function extent(sticker) {
    const side = size * sticker.scale;
    const tilt = Math.abs(Math.sin(sticker.angle * Math.PI / 180));
    // Leave room for the tilted outline and the owner's star.
    return Math.ceil(Math.max((.52 + .1 * tilt) * side, .42 * side + 10) + 2);
  }

  function inBounds(sticker) {
    if (![sticker.x, sticker.y, sticker.scale, sticker.angle].every(Number.isFinite) ||
        sticker.scale < .75 || sticker.scale > 1.5 || Math.abs(sticker.angle) > 35) return false;
    const edge = extent(sticker);
    const bottom = Math.max(edge, Math.ceil(.47 * size * sticker.scale + 12));
    return sticker.x >= area.left + edge && sticker.x <= area.right - edge &&
      sticker.y >= area.top + edge && sticker.y <= area.bottom - bottom;
  }

  // Thin edges can touch. Keep the central cloud and the entire level
  // 62 × 18 number plate clear, regardless of which sticker is drawn last.
  function overlaps(a, b) {
    if (a.no != null && a.no === b.no) return false;
    const dx = Math.abs(a.x - b.x);
    const sa = size * a.scale;
    const sb = size * b.scale;
    const plateA = a.y + .47 * sa;
    const plateB = b.y + .47 * sb;
    if (dx < 64 && Math.abs(plateA - plateB) < 20) return true;
    if (dx ** 2 + (a.y - b.y) ** 2 < (.49 * (sa + sb)) ** 2) return true;
    const toPlateX = Math.max(0, dx - 32);
    const toPlateA = Math.max(0, Math.abs(b.y - plateA) - 10);
    const toPlateB = Math.max(0, Math.abs(a.y - plateB) - 10);
    return toPlateX ** 2 + toPlateA ** 2 < (.53 * sb) ** 2 ||
      toPlateX ** 2 + toPlateB ** 2 < (.53 * sa) ** 2;
  }

  function fits(sticker, stickers) {
    return inBounds(sticker) && !stickers.some(other => overlaps(sticker, other));
  }

  const geometry = {size, area, presets, fits, inBounds};
  if (typeof module !== "undefined" && module.exports) module.exports = geometry;
  else window.WallGeometry = geometry;
})();
