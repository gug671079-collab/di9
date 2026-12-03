"use strict";

const types = [
  ["枕头云", "我也通宵了，睡了个通宵。"],
  ["常驻云", "我出门去趟宿舍，一会儿就回专教。"],
  ["算力云", "我们组就我一个人，另外三个都是 AI。"],
  ["寄居云", "我最喜欢的小组作业是每人一组。"],
  ["龙卷云", "我没卷啊，这八版都是初稿。"],
  ["没汁云", "灵感一滴没挤出来，眼泪倒是挤出来了。"],
  ["平流云", "“明天就要交了”的意思是“今天不用交”。"],
  ["小笼云", "这门课最难的问题是下课吃什么。"],
  ["点火云", "大家还在说“要不咱们”，你已经把分工发群里了。"],
];
const openingTime = Date.parse("2026-12-22T19:00:00+08:00");
const units = ["天", "时", "分", "秒"];
const plane = new Image();
plane.src = "assets/plane.png";

function countdown(now) {
  const seconds = Math.ceil((openingTime - now) / 1000);
  if (seconds <= 0) return null;
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, "0"));
}

// Five-by-eight glyphs from the pixel flight study. Extra day digits extend the first group.
const glyphs = [
  [14,27,27,27,27,27,27,14], [6,14,6,6,6,6,6,15],
  [14,27,3,3,6,12,24,31], [30,3,3,14,3,3,27,14],
  [3,7,15,27,27,31,3,3], [31,24,24,30,3,3,27,14],
  [14,24,24,30,27,27,27,14], [31,3,3,6,12,12,12,12],
  [14,27,27,14,27,27,27,14], [14,27,27,27,15,3,3,14]
];

function drawDigits(canvas, parts) {
  const total = 59 + (parts[0].length - 2) * 6;
  canvas.width = total * 4;
  canvas.height = 32;
  const pen = canvas.getContext("2d");
  const centers = [];
  let pos = 0;
  for (const group of parts) {
    centers.push((pos + (group.length * 6 - 1) / 2) / total);
    pen.fillStyle = "#fff9e6";
    for (const digit of group) {
      glyphs[digit].forEach((row, y) => {
        for (let x = 0; x < 5; x++) {
          if (row & (16 >> x)) pen.fillRect((pos + x) * 4, y * 4, 4, 4);
        }
      });
      pos += 6;
    }
    pen.fillStyle = "#ffdb60";
    pen.fillRect((pos + 1) * 4, 8, 4, 4);
    pen.fillRect((pos + 1) * 4, 20, 4, 4);
    pos += 4;
  }
  return centers;
}

function smooth(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}

function lightAt(seconds) {
  const phase = Math.floor(seconds / 12) % 3;
  const fade = smooth((seconds % 12 - 8) / 4);
  if (phase === 0) return [fade, 0];
  if (phase === 1) return [1 - fade, fade];
  return [0, 1 - fade];
}

function drawPlane(ctx, cx, cy, width, t, night) {
  if (!plane.naturalWidth) return;
  const scale = width / 136;
  const x = Math.round(cx - width / 2);
  const y = Math.round(cy - 23 * scale);
  ctx.save();
  ctx.fillStyle = "#fffae3";
  for (let i = 0; i < 15; i++) {
    const d = (i + t * 4) % 15;
    ctx.globalAlpha = (15 - d) * .05;
    ctx.fillRect(Math.round(x - d * 9 * scale), Math.round(y + (29 + Math.sin(t - d / 4) * 2) * scale),
      Math.ceil(5 * scale), Math.ceil(scale));
  }
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(plane, x, y, Math.round(width), Math.round(46 * scale));
  ctx.globalAlpha = night;
  ctx.fillStyle = "#ffe184";
  for (const offset of [54, 66, 78, 89, 101]) {
    ctx.fillRect(Math.round(x + offset * scale), Math.round(y + 25 * scale),
      Math.max(1, Math.round(4 * scale)), Math.max(1, Math.round(3 * scale)));
  }
  ctx.restore();
}

function routePose(w, h, progress, t) {
  const width = Math.min(h * 1.88, w * .32);
  const inset = width * .55;
  return {
    width,
    x: inset + (w - 2 * inset) * progress + width * .035 * Math.sin(t),
    y: h * (.48 + .11 * Math.sin(1.9 * t))
  };
}

function drawRoute(canvas, progress, t, night) {
  // The same plane and window lighting carry through to the reveal.
  const h = 72;
  const w = Math.max(1, Math.round(h * canvas.clientWidth / Math.max(1, canvas.clientHeight)));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  const pose = routePose(w, h, progress, t);
  const y = Math.round(h / 2);
  for (let x = -Math.floor(t * 43 % 23); x < w; x += 23) {
    ctx.fillStyle = x < pose.x ? "#ffdf70" : "#fffbeaac";
    ctx.fillRect(x, y, 12, 4);
  }
  drawPlane(ctx, pose.x, pose.y, pose.width, t, night);
}

function sparkle(ctx, x, y, size) {
  const n = Math.round(size);
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = "#ffe474";
  ctx.fillRect(x - n, y, 2 * n + 1, 1);
  ctx.fillRect(x, y - n, 1, 2 * n + 1);
  ctx.fillStyle = "#fffbea";
  ctx.fillRect(x - 1, y - 1, 3, 3);
}

function halo(ctx, x, y, size, t) {
  [[-.52,-.24], [.49,.14], [-.4,.33], [.28,-.4]].forEach(([a,b], i) => {
    sparkle(ctx, x + a * size, y + b * size, 2.8 + 1.5 * Math.sin(t * 2 + i * 2));
  });
}

// t drives movement independently of the light cycle and manual scene changes.
function drawFlight(ctx, w, h, type, t, light, reveal = 3, start, withWall = true) {
  const [dusk, night] = lightAt(light);
  const span = Math.min(w, h * .67);
  drawSky(ctx, w, h, t, dusk, night);
  let x = w / 2;
  let y = h * (.254 + .009 * Math.sin(t * 1.3));
  let width = span * .53;
  if (reveal < 2.35) {
    const approach = 1 - smooth(reveal / 2.35);
    x += (start.planeX * w - x) * approach;
    y += (start.planeY * h - y) * approach;
    width += (start.planeWidth * w - width) * approach;
  }
  drawPlane(ctx, x, y, width, t, night);

  if (withWall && reveal >= 3) return;
  const size = Math.min(w * .43, h * .19);
  const cy = h * .69;
  if (reveal < 1.15) {
    const p = smooth(reveal / 1.15);
    drawCloud(ctx, -1, w * (start.x * (1-p) + .5 * p) + Math.sin(p * Math.PI) * size * .6,
      h * (start.y * (1-p) + 1.13 * p), h * start.size * (1-p) + size * .52 * p, t, dusk, night);
  } else {
    const p = smooth((reveal - 1.15) / 1.73);
    const cloudX = w / 2;
    const cloudY = cy * p + h * 1.1 * (1 - p);
    drawCloud(ctx, type, cloudX, cloudY, size, t, dusk, night);
    if (p > .96) halo(ctx, cloudX, cloudY, size, t);
  }
  if (reveal < 2.6) drawCloudBank(ctx, w, h, t, dusk, night);
}

function paintPoster(type, t, light, now, wall) {
  const scene = document.createElement("canvas");
  scene.width = 270;
  scene.height = 480;
  drawFlight(scene.getContext("2d"), 270, 480, type, t, light, 3, null, !!wall);
  const poster = document.createElement("canvas");
  poster.width = 1080;
  poster.height = 1920;
  const ctx = poster.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene, 0, 0, 1080, 1920);

  function label(text, x, y, size, color = "#fff9e6") {
    ctx.font = size + "px Fusion, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = "#20285b";
    ctx.strokeText(text, x, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  label("ON CLOUD 9  /  分云帽", 540, 120, 48);
  const parts = countdown(now);
  if (parts) {
    label("距双年晚会开场", 540, 830, 48);
    const digits = document.createElement("canvas");
    const centers = drawDigits(digits, parts);
    const height = 880 * digits.height / digits.width;
    ctx.save();
    ctx.shadowColor = "#20285b";
    ctx.shadowOffsetY = 9;
    ctx.drawImage(digits, 100, 960 - height / 2, 880, height);
    ctx.restore();
    units.forEach((unit, i) => label(unit, 100 + 880 * centers[i], 1076, 36));
  } else label("双年晚会已开场", 540, 960, 78);
  if (wall) {
    paintWall(ctx, wall.stickers, wall.own.no, wall.own, 0, 1120, 1080, 466);
    label(types[type][0] + "  " + stickerNumber(wall.own.no), 540, 1620, 60, "#ffe378");
  } else {
    label(types[type][0], 540, 1570, 72, "#ffe378");
  }
  // Give the punchline a whole line on the narrow portrait card.
  const line = types[type][1];
  const split = line.indexOf("，") + 1;
  const y = wall ? 1700 : 1670;
  if (line.length > 20 && split) {
    label(line.slice(0, split), 540, y, 45);
    label(line.slice(split), 540, y + 54, 45);
  } else label(line, 540, y, 45);
  label("设创双年晚会   2026.12.22  19:00", 540, 1830, 36);
  return poster;
}
