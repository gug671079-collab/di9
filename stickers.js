(() => {
  "use strict";

  const ink = "#222857";
  const paper = "#fffdf9";
  const cutouts = [];
  const tags = new Map();

  window.stickerNumber = no => "No." + String(no).padStart(3, "0");

  function surface(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext("2d");
  }

  function cutout(type) {
    const art = surface(72, 72);
    drawCloud(art, type, 36, 36, 64, 1);

    // Expand the silhouette by three native pixels. The extra rows at
    // the bottom of the finished image hold the paper edge and shadow.
    const mask = surface(72, 72);
    for (let y = -3; y <= 3; y++) {
      for (let x = -3; x <= 3; x++) {
        if (x*x + y*y <= 11) mask.drawImage(art.canvas, x, y);
      }
    }
    mask.globalCompositeOperation = "source-in";
    const stamp = surface(72, 76);
    for (const [color, offset, alpha] of [[ink,4,.13],[ink,2,.27],["#c5c8e5",1,1],[paper,0,1]]) {
      mask.fillStyle = color;
      mask.fillRect(0, 0, 72, 72);
      stamp.globalAlpha = alpha;
      stamp.drawImage(mask.canvas, 0, offset);
    }
    stamp.drawImage(art.canvas, 0, 0);
    // Retain the square pixels but soften their edges on rotation.
    const enlarged = surface(216, 228);
    enlarged.imageSmoothingEnabled = false;
    enlarged.drawImage(stamp.canvas, 0, 0, 216, 228);
    return enlarged.canvas;
  }

  // The numerals share the flight countdown's 5-by-8 pixel alphabet.
  const prefix = {
    N: [17,25,29,29,23,23,19,17],
    o: [0,0,14,27,27,27,27,14],
    ".": [0,0,0,0,0,0,24,24]
  };
  function numberTag(no, mine) {
    const label = stickerNumber(no);
    const key = label + (mine ? "*" : "");
    if (tags.has(key)) return tags.get(key);

    const pen = surface(124, 42);
    function plate(color, left, top, width, height) {
      pen.fillStyle = color;
      pen.fillRect(left, top+4, width, height-8);
      pen.fillRect(left+2, top+2, width-4, height-4);
      pen.fillRect(left+4, top, width-8, height);
    }
    plate("#1e256142", 0,6,124,36);
    plate("#abaecc", 0,2,124,36);
    plate(paper, 0,0,124,36);
    plate(mine ? "#ffd446" : "#fff2cf", 3,3,118,30);
    pen.fillStyle = ink;
    // Every glyph takes five pixels plus one space except the narrow dot.
    const columns = label.length * 6 - 4;
    const unit = Math.min(3, 112 / columns);
    let x = (124 - unit*columns) / 2;
    for (const char of label) {
      const rows = prefix[char] || glyphs[char];
      rows.forEach((row, y) => {
        for (let bit = 0; bit < 5; bit++) {
          if (!(row & (16 >> bit))) continue;
          const start = Math.round(x + bit*unit);
          const end = Math.round(x + (bit+1)*unit);
          pen.fillRect(start, 6 + 3*y, end-start, 3);
        }
      });
      x += (char === "." ? 3 : 6)*unit;
    }
    if (tags.size === 128) tags.delete(tags.keys().next().value);
    tags.set(key, pen.canvas);
    return pen.canvas;
  }

  function makeStar() {
    const rows = [
      "     ww     ",
      "    whhw    ",
      "    wyhw    ",
      "wwwwyhyywwww",
      "whhhhyyyyyyw",
      "woyhyyyyyyow",
      " woyyyyyyow ",
      "  wyyyyyyw  ",
      "  wyyoyyyw  ",
      "  wyowwoyw  ",
      "  wow  wow  ",
      "   w    w   "
    ];
    const colors = {w:paper,h:"#fff7a9",y:"#ffc932",o:"#dd8834"};
    const pen = surface(12, 13);
    rows.forEach((row, y) => {
      Array.from(row).forEach((color, x) => {
        if (color === " ") return;
        pen.fillStyle = "#2b30697a";
        pen.fillRect(x, y+1, 1, 1);
        pen.fillStyle = colors[color];
        pen.fillRect(x, y, 1, 1);
      });
    });
    return pen.canvas;
  }
  const star = makeStar();

  window.paintSticker = function(ctx, sticker, mine = false, tagScale = 1, minStarWidth = 0) {
    const {x, y, type, angle, scale, no} = sticker;
    const size = 90 * scale;
    const tagY = size * .47;
    const stamp = cutouts[type] || (cutouts[type] = cutout(type));
    ctx.save();
    ctx.translate(x, y);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "low";
    if (no != null && tagScale > 0) {
      // A narrow paper tab joins the number even to short, tilted clouds.
      const width = Math.min(size*.16, 18);
      ctx.fillStyle = paper;
      ctx.fillRect(-width/2, 0, width, tagY);
    }
    ctx.save();
    ctx.rotate(angle * Math.PI / 180);
    ctx.drawImage(stamp, -size/2, -size/2, size, size*76/72);
    ctx.restore();
    if (mine) {
      const width = Math.max(16, size*.2, minStarWidth);
      // The flattened stratus has little paper above its horizontal axis.
      const starY = type === 6 ? -.09 - .004 * angle : -.18;
      const top = width > size * .45 ? -width - size*.2 : size*starY - width/2;
      ctx.drawImage(star, -size*.32-width/2, top, width, width*13/12);
    }
    if (no != null && tagScale > 0) {
      ctx.drawImage(numberTag(no, mine), -31*tagScale, tagY-9*tagScale, 62*tagScale, 21*tagScale);
    }
    ctx.restore();
  };
})();
