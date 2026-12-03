(() => {
  "use strict";

  const tileWidth = 960;
  const clamp = value => Math.max(0, Math.min(value, 1));
  const wrap = (n, length) => ((n % length) + length) % length;
  const rgb = hex => [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4), 16)];
  const palette = colors => colors.split(" ").map(rgb);

  // Paint all three versions from the same pixel masks. Only the lighting
  // changes when the sky changes colour, never the silhouette or position.
  const clouds = [
    palette("fff7d8 fffdef e1eaff afc9f3 8ba7e7 768acf"),
    palette("fff4ad ffb894 fc8997 d4669c 99579b 6e4d97"),
    palette("b8baff 8881db 6c6bca 4a50a9 3a408e 302f75")
  ];
  const sky = [
    palette("162dbb 1452e0 1268e6 398ded 9ee8ff"),
    palette("4033a0 8b4cb2 de6498 ff9b78 ffee93"),
    palette("0b103a 181956 222170 3938a0 9565cf")
  ];
  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function ellipse(mask, x, y, rx, ry, ink) {
    for (let row = Math.max(0, Math.ceil(y - ry)); row <= Math.min(mask.length - 1, y + ry); row++) {
      const width = rx * Math.sqrt(Math.max(0, 1 - ((row - y) / ry) ** 2));
      mask[row].fill(ink, Math.max(0, Math.round(x - width)), Math.round(x + width));
    }
  }

  // Each bank is made of separate, overlapping billows. Smaller tufts break
  // up the light/shadow edge, and the darkest plane is down and to the left.
  function billow(radius, rand) {
    const width = Math.ceil(8 * radius);
    const height = Math.ceil(4 * radius);
    const shape = Array.from({length: height}, () => new Uint8Array(width));
    const puffs = [];
    for (let i = -4; i <= 4; i++) {
      const x = width / 2 + radius * (0.7 * i + rand() * 0.3);
      const size = radius * (1 - Math.abs(i) * 0.14) * (0.75 + rand() * 0.54);
      const y = 3 * radius - size * (0.45 + rand() * 0.33);
      puffs.push([x, y, size]);
      for (let j = 0; j < 5; j++) {
        const angle = rand() * Math.PI;
        puffs.push([x + 0.86 * size * Math.cos(angle), y - 0.74 * size * Math.sin(angle), size * (0.18 + rand() * 0.21)]);
      }
    }
    ellipse(shape, width / 2, 3 * radius, 3.5 * radius, 0.43 * radius, 1);
    for (const [x, y, r] of puffs) ellipse(shape, x, y, r, r * 0.92, 1);
    const tones = shape.map(row => row.slice());
    const steps = [0.1, 0.36, 0.69, 1.04, 1.38];
    steps.forEach((shade, i) => {
      ellipse(tones, width / 2, (3 + shade * 0.45) * radius, 3.55 * radius, 0.41 * radius, i + 2);
      for (const [x, y, r] of puffs) {
        const offset = shade * (radius * 0.47 + r * 0.53);
        const size = r * (1 + (rand() - 0.6) * Math.min(shade, 0.32));
        ellipse(tones, x - offset * 0.57, y + offset, size, size * 0.92, i + 2);
      }
    });
    return shape.map((row, y) => row.map((ink, x) => ink && tones[y][x]));
  }

  function paintTile(mask, colors) {
    const canvas = document.createElement("canvas");
    canvas.width = tileWidth;
    canvas.height = mask.length;
    const ctx = canvas.getContext("2d");
    const frame = ctx.createImageData(canvas.width, canvas.height);
    let i = 0;
    for (const row of mask) {
      for (const ink of row) {
        if (ink) {
          frame.data.set(colors[ink - 1], i);
          frame.data[i + 3] = 255;
        }
        i += 4;
      }
    }
    ctx.putImageData(frame, 0, 0);
    return canvas;
  }

  function makeLayer(radius, count, flat, y, speed, seed, bank = true) {
    const rand = seeded(seed);
    const anchor = Math.ceil(3.3 * radius * flat);
    const height = anchor + Math.ceil(radius * 1.2);
    const mask = Array.from({length:height}, (_, row) =>
      new Uint8Array(tileWidth).fill(bank && row > anchor ? 6 : 0));
    for (let i = 0; i < count; i++) {
      const r = radius * (0.66 + 0.6 * rand());
      const profile = billow(r, rand);
      const x = Math.round(tileWidth * (i + (bank ? 0.32 : 0.96) * rand()) / count - 4 * r);
      const top = Math.round(anchor - 3 * r * flat + radius * (rand() - 0.5) * (bank ? 0.45 : 1.6));
      for (let row = Math.max(0, -top); row < Math.min(height - top, profile.length * flat); row++) {
        const src = profile[Math.floor(row / flat)];
        for (let col = 0; col < src.length; col++) {
          if (src[col]) mask[top + row][wrap(col + x, tileWidth)] = src[col];
        }
      }
    }
    return {y, speed, anchor, tiles: clouds.map(colors => paintTile(mask, colors))};
  }

  function drawLayer(ctx, layer, w, h, t, dusk, night, opacity = 1) {
    const scale = h / 460;
    const width = Math.max(1, Math.round(tileWidth * scale));
    const top = Math.round(h * layer.y - layer.anchor * scale);
    const height = Math.round(layer.tiles[0].height * scale);
    const start = -Math.floor(wrap(t * layer.speed * scale, width));
    const weights = [1 - dusk - night, dusk, night];
    // Correct source-over weights so translucent distant layers keep their
    // opacity while crossfading between two palettes.
    let sum = 1 - opacity;
    for (let i = 0; i < weights.length; i++) {
      if (weights[i] <= 0) continue;
      sum += opacity * weights[i];
      ctx.globalAlpha = opacity * weights[i] / sum;
      for (let x = start; x < w; x += width) {
        ctx.drawImage(layer.tiles[i], x, top, width, height);
      }
    }
    ctx.globalAlpha = 1;
  }

  // A ribbon of distant stardust. Wrap each glow and its flecks together
  // so the tile can drift behind the stars without a visible edge.
  function makeGalaxy() {
    const canvas = document.createElement("canvas");
    canvas.width = tileWidth;
    canvas.height = 190;
    const ctx = canvas.getContext("2d");
    const rand = seeded(744);
    for (let i = 0; i < 230; i++) {
      const x = rand() * tileWidth;
      const y = 50 + 86 * Math.sin(x / tileWidth * Math.PI * 2 - 0.58) + 28 * (rand() - 0.5);
      const radius = 9 + rand() * 54;
      const color = rand() > 0.6 ? "225,94,215" : "69,104,245";
      for (const cx of [x - tileWidth, x, x + tileWidth]) {
        if (cx < -radius || cx > tileWidth + radius) continue;
        const glow = ctx.createRadialGradient(cx, y, 0, cx, y, radius);
        glow.addColorStop(0, `rgba(${color},0.1)`);
        glow.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(cx - radius, y - radius, 2 * radius, 2 * radius);
      }
      for (let j = 0; j < 7; j++) {
        const px = Math.round(x + (rand() - 0.5) * radius);
        const py = Math.round(y + (rand() - 0.5) * radius);
        ctx.fillStyle = `rgba(218,220,255,${0.15 + rand() * 0.55})`;
        ctx.fillRect(wrap(px, tileWidth), py, 1, 1);
      }
    }
    return canvas;
  }

  // Long, broken ribbons of cirrus. Paint into separate decals to keep
  // the wind pattern intact while the edges catch the evening light.
  function makeCirrus() {
    const rand = seeded(197);
    const mask = Array.from({length: 364}, () => new Uint8Array(tileWidth));
    for (let i = 0; i < 78; i++) {
      const x = rand() * tileWidth;
      const y = (i % 2 ? 340 : 49) + (rand() - 0.5) * (i % 2 ? 39 : 104);
      const length = 22 + rand() * 74;
      const tilt = i % 2 ? 0.025 : -0.19;
      for (let j = 0; j < 55; j++) {
        const dx = length * (rand() - 0.5);
        const spread = 1 - Math.abs(dx) / length;
        const py = Math.round(y + tilt * dx + (rand() - 0.5) * spread * 7);
        const width = 2 + spread * rand() * 14;
        if (!mask[py]) continue;
        for (let k = 0; k < width; k++) mask[py][wrap(Math.round(x + dx + k), tileWidth)] = j % 4 + 1;
      }
    }
    return {anchor: 0, speed: 3, y: 0, tiles: clouds.map(colors => paintTile(mask, colors))};
  }

  let galaxy;
  const rand = seeded(9022);
  const stars = Array.from({length: 680}, () => ({
    x: rand() * tileWidth, y: rand() * 0.8,
    twinkle: rand() * 7, magnitude: rand()
  }));

  function drawStars(ctx, w, h, t, night) {
    if (!night) return;
    const scale = h / 460;
    const width = Math.max(1, Math.round(tileWidth * scale));
    ctx.globalAlpha = night;
    for (let x = -Math.floor(wrap(t * 0.3 * scale, width)); x < w; x += width) {
      ctx.drawImage(galaxy, x, 0, width, Math.round(galaxy.height * scale));
    }
    ctx.fillStyle = "#fff4dc";
    for (const star of stars) {
      const start = wrap(star.x - t * 0.62, tileWidth) * scale;
      if (start >= w) continue;
      const m = star.magnitude;
      const pulse = 0.72 + 0.28 * Math.sin(t * 1.8 + star.twinkle);
      const light = clamp((night - (1 - m) * 0.7) * 2) * (0.35 + m * 0.65) * pulse;
      const y = Math.floor(star.y * h);
      for (let at = start; at < w; at += tileWidth * scale) {
        const x = Math.floor(at);
        const middle = star.y > 0.4 && star.y < 0.56 && x > w * 0.1 && x < w * 0.9;
        ctx.globalAlpha = middle ? light * 0.25 : light;
        ctx.fillRect(x, y, 1, 1);
        if (m > 0.93 && !middle) {
          ctx.globalAlpha *= 0.72;
          const r = pulse > 0.93 ? 3 : 1;
          ctx.fillRect(x - r, y, 2 * r + 1, 1);
          ctx.fillRect(x, y - r - 1, 1, 2 * r + 3);
        }
      }
    }
    const pass = wrap(t, 7);
    if (pass < 1) {
      const x = w * 0.63 - pass * 0.26 * h;
      for (let i = 0; i < 26; i++) {
        ctx.globalAlpha = night * Math.sin(pass * Math.PI) * (1 - i / 26);
        ctx.fillRect(Math.round(x + i), Math.round(h * (0.06 + 0.115 * pass) - i * 0.44), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  function orb(ctx, x, y, radius, moon, strength) {
    if (strength <= 0) return;
    x = Math.round(x);
    y = Math.round(y);
    const glowRadius = radius * (moon ? 5 : 7);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
    const tint = moon ? "174,175,255" : "255,224,160";
    for (const [point, alpha] of [[0,0.75],[0.24,0.34],[0.45,0.14],[1,0]]) {
      glow.addColorStop(point, `rgba(${tint},${alpha})`);
    }
    ctx.globalAlpha = strength;
    ctx.fillStyle = glow;
    ctx.fillRect(x - glowRadius, y - glowRadius, 2 * glowRadius, 2 * glowRadius);
    ctx.fillStyle = "#fff7d8";
    const span = dy => Math.round(Math.sqrt(Math.max(0, radius ** 2 - dy ** 2)));
    for (let dy = 1 - radius; dy < radius; dy++) {
      const half = span(dy);
      const bite = moon ? span(dy + radius * 0.37) : 0;
      const left = bite ? Math.max(-half, bite - Math.round(radius * 0.54)) : -half;
      if (left <= half) ctx.fillRect(x + left, y + dy, half - left + 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  let layers, cirrus;
  window.drawSky = (ctx, w, h, t, dusk, night) => {
    if (w < 1 || h < 1) return;
    if (!layers) {
      galaxy = makeGalaxy();
      cirrus = makeCirrus();
      layers = [
        makeLayer(23, 4, 0.69, 0.073, 7, 10, false),
        makeLayer(12, 5, 0.26, 0.317, 12, 73, false),
        makeLayer(13, 6, 0.34, 0.688, 9, 149, false),
        makeLayer(16, 18, 0.86, 0.838, 10, 12),
        makeLayer(26, 11, 0.91, 0.905, 19, 57),
        makeLayer(38, 8, 1, 1, 32, 122)
      ];
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const day = clamp(1 - dusk - night);
    const dawn = day * night;
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    [0, 0.26, 0.53, 0.71, 0.84].forEach((stop, i) => {
      const warm = dawn * stop * 1.1;
      const color = sky[0][i].map((v, k) =>
        Math.round(v * day + sky[1][i][k] * (dusk + warm) + sky[2][i][k] * (night - warm)));
      gradient.addColorStop(stop, `rgb(${color.join(",")})`);
    });
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    drawStars(ctx, w, h, t, night);
    const r = Math.max(3, Math.round(Math.min(w * 0.065, h * 0.032)));
    const sunY = 0.142 * day + 0.757 * dusk + 0.89 * night;
    // Curve beyond the edge when passing the central countdown.
    const sunArc = Math.exp(-(((sunY - 0.50) / 0.17) ** 2));
    orb(ctx, w * (0.86 - 0.04 * (1 - day) + 0.29 * sunArc), h * sunY, r, false, clamp((1 - night) * 2));
    orb(ctx, w * 0.8, h * (0.14 + 0.05 * (1 - night)), r, true, clamp(night * 2 - 0.72));

    const blush = dusk * day * 0.55 + dawn * 0.55;
    drawLayer(ctx, cirrus, w, h, t, dusk, night, 0.16 * day + 0.38 * dusk + 0.1 * night);
    const opacity = [0.86, 0.45, 0.65, 0.76, 0.92, 1];
    layers.forEach((layer, i) => drawLayer(ctx, layer, w, h, t, dusk + blush, night, opacity[i]));
    ctx.restore();
  };

  // Foreground bank occludes the hat while it changes into the player's cloud.
  window.drawCloudBank = (ctx, w, h, t, dusk, night) => {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const blush = (dusk + night) * clamp(1 - dusk - night) * 0.55;
    for (const layer of layers.slice(-2)) drawLayer(ctx, layer, w, h, t, dusk + blush, night, 1);
    ctx.restore();
  };
})();
