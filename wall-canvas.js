(() => {
  "use strict";
  const radians = Math.PI / 180;
  const limit = (n, min, max) => Math.min(max, Math.max(min, n));
  const sizeOf = s => WallGeometry.size * s.scale;
  const difference = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
  const length = p => Math.hypot(p.x, p.y);
  const midpoint = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});

  const placed = s => Number.isFinite(s?.x) && Number.isFinite(s?.y);
  const nearScale = 1.2;
  const inside = (p, box, margin = 0) =>
    p.x >= box.left - margin && p.x <= box.right + margin &&
    p.y >= box.top - margin && p.y <= box.bottom + margin;

  function viewOf(center, width, height, scale, strip) {
    // Plates are 62 units wide and the geometry reserves 64.
    const tag = strip || scale >= 0.72 ? limit(0.85 / scale, 1, 64 / 62) : 0;
    return {
      left: center.x - width / (2 * scale), right: center.x + width / (2 * scale),
      top: center.y - height / (2 * scale), bottom: center.y + height / (2 * scale),
      scale, tag, strip
    };
  }

  function cloudBounds(stickers, draft) {
    const box = {left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity};
    for (const s of [...stickers, draft]) {
      if (!placed(s) || (s !== draft && s.no === draft?.no)) continue;
      const pad = sizeOf(s) * 0.72;
      box.left = Math.min(box.left, s.x - pad);
      box.right = Math.max(box.right, s.x + pad);
      box.top = Math.min(box.top, s.y - pad);
      box.bottom = Math.max(box.bottom, s.y + pad);
    }
    return Number.isFinite(box.left) ? box : WallGeometry.area;
  }

  function gripOf(draft, view) {
    const angle = draft.angle * radians + Math.PI / 4;
    const radius = sizeOf(draft) / Math.SQRT2;
    const inset = 15 / view.scale;
    // Keep the grip reachable when a rotated corner touches a wall edge.
    return {
      x: limit(draft.x + radius * Math.cos(angle), view.left + inset, view.right - inset),
      y: limit(draft.y + radius * Math.sin(angle), view.top + inset, view.bottom - inset)
    };
  }

  function paintDraft(ctx, draft, view, fits) {
    const edge = fits ? "#ffe374" : "#ff5158";
    const size = sizeOf(draft);
    ctx.save();
    ctx.translate(draft.x, draft.y);
    ctx.rotate(draft.angle * radians);
    const side = size / 2;
    ctx.lineWidth = 3 / view.scale;
    ctx.strokeStyle = "#172459";
    ctx.strokeRect(-side, -side, size, size);
    ctx.lineWidth = 1.5 / view.scale;
    ctx.strokeStyle = edge;
    ctx.strokeRect(-side, -side, size, size);
    ctx.restore();
    // Leave the corner clear for the handle while repositioning a numbered cloud.
    paintSticker(ctx, draft, true, 0, 12 / view.scale);
    if (!view.tag || !inside(draft, view)) return;
    const grip = gripOf(draft, view);
    ctx.save();
    ctx.translate(grip.x, grip.y);
    ctx.scale(1 / view.scale, 1 / view.scale);
    ctx.fillStyle = "#172459";
    ctx.fillRect(-12, -12, 24, 24);
    ctx.fillStyle = edge;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = "#172459";
    ctx.fillRect(-6, -6, 7, 2);
    ctx.fillRect(-6, -6, 2, 7);
    ctx.fillRect(4, -1, 2, 7);
    ctx.fillRect(-1, 4, 7, 2);
    for (let i = -4; i < 4; i += 2) ctx.fillRect(i, i, 2, 2);
    ctx.restore();
  }

  function paintBackdrop(ctx, view) {
    const {left, top, right, bottom} = WallGeometry.area;
    const worldPixel = 1 / view.scale;
    const sky = ctx.createLinearGradient(0, view.top, 0, view.bottom);
    sky.addColorStop(0, "#2740a4");
    sky.addColorStop(1, "#376bce");
    ctx.fillStyle = sky;
    ctx.fillRect(left, top, right - left, bottom - top);
    ctx.lineWidth = 2 * worldPixel;
    ctx.strokeStyle = "#9eaefe";
    ctx.strokeRect(left, top, right - left, bottom - top);

    // Faint flecks stay attached to the wall as it moves. Thin them out at
    // a distance, so they don't compete with the silhouettes in the overview.
    const step = view.scale < 0.2 ? 650 : 130;
    ctx.fillStyle = "#ffffff48";
    for (let j = Math.floor(view.top / step); j * step < view.bottom; j++) {
      for (let i = Math.floor(view.left / step); i * step < view.right; i++) {
        const seed = Math.imul(1013904223, Math.imul(i, 12719) ^ Math.imul(j, 48757));
        const x = (i + (seed & 255) / 256) * step;
        const y = (j + ((seed >> 12) & 255) / 256) * step;
        if (x < left || x > right || y < top || y > bottom) continue;
        const unit = worldPixel * (view.tag ? 1.5 : 1);
        if ((seed & 7) === 0) {
          ctx.fillRect(x - unit * 2, y, 5 * unit, unit);
          ctx.fillRect(x, y - unit * 2, unit, 5 * unit);
        } else ctx.fillRect(x, y, unit, unit);
      }
    }
  }

  function markFocus(ctx, sticker, scale) {
    const side = Math.max(7 / scale, 0.62 * sizeOf(sticker));
    const arm = Math.min(side / 2, 14 / scale);
    ctx.beginPath();
    for (const dx of [-1, 1]) {
      for (const dy of [-1, 1]) {
        const x = sticker.x + dx * side, y = sticker.y + dy * side;
        ctx.moveTo(x - arm * dx, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y - arm * dy);
      }
    }
    ctx.strokeStyle = "#172459";
    ctx.lineWidth = 5 / scale;
    ctx.stroke();
    ctx.strokeStyle = "#ffe374";
    ctx.lineWidth = 2.5 / scale;
    ctx.stroke();
  }

  function paint(ctx, stickers, mine, view, x, y, width, height, draft, focus) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.left, -view.top);
    if (!view.strip) paintBackdrop(ctx, view);
    let own, selected;
    for (const sticker of stickers) {
      if (draft && draft.no === sticker.no) continue;
      if (!inside(sticker, view, sizeOf(sticker))) continue;
      if (sticker.no === focus) selected = sticker;
      if (sticker.no === mine) own = sticker;
      else paintSticker(ctx, sticker, false, view.tag);
    }
    if (own) paintSticker(ctx, own, true, view.tag, 12 / view.scale);
    if (selected) markFocus(ctx, selected, view.scale);
    if (placed(draft)) paintDraft(ctx, draft, view, WallGeometry.fits(draft, stickers));
    ctx.restore();
  }

  window.paintWall = (ctx, stickers, mine, center, x, y, width, height) => {
    if (width <= 0 || height <= 0) return;
    paint(ctx, stickers, mine, viewOf(center, width, height, height / 270, true), x, y, width, height);
  };

  function hitBody(sticker, p) {
    const {x, y} = difference(p, sticker);
    const size = sizeOf(sticker);
    const angle = sticker.angle * radians;
    return Math.abs(x * Math.cos(angle) + y * Math.sin(angle)) <= size / 2 &&
      Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) <= size / 2;
  }

  function transformed(draft, from, to) {
    const turn = Math.atan2(from.x * to.y - from.y * to.x, from.x * to.x + from.y * to.y);
    const angle = limit(draft.angle + turn / radians, -35, 35);
    const scale = limit(draft.scale * length(to) / Math.max(1, length(from)), 0.75, 1.5);
    return {...draft, angle: Math.abs(angle) < 3 ? 0 : angle, scale};
  }

  window.mountWall = (canvas, {onSelect, onEdit, onZoom}) => {
    const ctx = canvas.getContext("2d");
    const strip = canvas.id === "wall-strip";
    const area = WallGeometry.area;
    const pointers = new Map();
    const events = new AbortController();
    const originalTouchAction = canvas.style.touchAction;
    canvas.style.touchAction = "none";
    let stickers = [], mine = null, draft = null, focus = null;
    let width = 0, height = 0, view, fitBox;
    let camera = {x: 143, y: 135, scale: nearScale};
    let gesture, frame = 0;

    function fitScale(box) {
      return Math.min(width / (box.right - box.left), height / (box.bottom - box.top)) * 0.9;
    }

    function boundCenter(value, min, max, pixels) {
      if (strip) return limit(value, min, max);
      const half = Math.min((max - min) / 2, 0.44 * pixels / camera.scale);
      return limit(value, min + half, max - half);
    }

    function far() {
      return !strip && (Boolean(fitBox) || camera.scale < 0.72);
    }

    function draw() {
      if (!width || !height) return;
      if (strip) camera.scale = height / 270;
      else if (fitBox) {
        camera = {
          x: (fitBox.left + fitBox.right) / 2,
          y: (fitBox.top + fitBox.bottom) / 2,
          scale: Math.min(0.68, fitScale(fitBox))
        };
      }
      camera.x = boundCenter(camera.x, area.left, area.right, width);
      camera.y = boundCenter(camera.y, area.top, area.bottom, height);
      const wasFar = view && !view.tag;
      view = viewOf(camera, width, height, camera.scale, strip);
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      ctx.clearRect(0, 0, width, height);
      paint(ctx, stickers, mine, view, 0, 0, width, height, draft, focus);
      if (wasFar !== undefined && wasFar !== far()) onZoom?.(far());
    }

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      draw();
    }

    function panTo(x, y, scale = camera.scale) {
      fitBox = null;
      camera = {x, y, scale};
      draw();
    }

    function center(x, y) {
      panTo(x, y, nearScale);
    }

    function zoomAt(anchor, p, scale) {
      scale = limit(scale, fitScale(area), 2.4);
      panTo(anchor.x - (p.x - width / 2) / scale, anchor.y - (p.y - height / 2) / scale, scale);
    }

    function overview(full = false) {
      // Snapshot the current bounds. A new arrival mustn't recenter the view.
      fitBox = full ? area : cloudBounds(stickers, draft);
      draw();
    }

    function world(p) {
      return {x: p.x / view.scale + view.left, y: p.y / view.scale + view.top};
    }

    function point(event) {
      const rect = canvas.getBoundingClientRect();
      return {x: event.clientX - rect.left, y: event.clientY - rect.top};
    }

    function edit(next) {
      draft = next;
      draw();
      onEdit(draft);
    }

    function modeAt(p, touch) {
      if (!placed(draft) || far()) return "pan";
      if (inside(draft, view)) {
        const delta = difference(p, gripOf(draft, view));
        if (Math.max(Math.abs(delta.x), Math.abs(delta.y)) * view.scale <= (touch ? 21 : 13)) return "grip";
      }
      return hitBody(draft, p) ? "drag" : "pan";
    }

    function begin(mode, moved = false) {
      const [a, b] = pointers.values();
      const start = b ? midpoint(a, b) : a;
      gesture = {mode, moved, start, origin: world(start), camera, draft};
      if (b) gesture.vector = difference(b, a);
    }

    function down(event) {
      if (!view || event.button !== 0 || pointers.size >= (strip ? 1 : 2)) return;
      const p = point(event);
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, p);
      if (pointers.size === 2) begin(gesture.mode === "pan" ? "zoom" : "pinch", true);
      else begin(modeAt(world(p), event.pointerType !== "mouse"));
    }

    function update() {
      const [a, b] = pointers.values();
      const p = b ? midpoint(a, b) : a;
      const g = gesture;
      if (!g.moved && length(difference(p, g.start)) < 4) return;
      g.moved = true;
      if (g.mode === "pan") {
        panTo(g.camera.x - (p.x - g.start.x) / view.scale, g.camera.y - (p.y - g.start.y) / view.scale);
        return;
      }
      if (g.mode === "zoom") {
        const ratio = length(difference(b, a)) / Math.max(1, length(g.vector));
        zoomAt(g.origin, p, g.camera.scale * ratio);
        return;
      }
      if (g.mode === "grip") {
        edit(transformed(g.draft, difference(g.origin, g.draft), difference(world(p), g.draft)));
        return;
      }
      const delta = difference(world(p), g.origin);
      const next = b ? transformed(g.draft, g.vector, difference(b, a)) : g.draft;
      edit({...next, x: limit(next.x + delta.x, area.left, area.right),
        y: limit(next.y + delta.y, area.top, area.bottom)});
    }

    function autoScroll(previous) {
      frame = requestAnimationFrame(now => {
        frame = 0;
        if (gesture?.mode !== "drag" || !gesture.moved) return;
        const p = pointers.values().next().value;
        const speed = (pos, end) => limit((pos - end + 44) / 44, 0, 1) - limit((44 - pos) / 44, 0, 1);
        const sx = speed(p.x, width), sy = speed(p.y, height);
        if (!sx && !sy) return;
        const before = camera;
        const step = limit(now - previous, 1, 32) * 0.18 / view.scale;
        panTo(before.x + sx * step, before.y + sy * step);
        if (before.x === camera.x && before.y === camera.y) return;
        update();
        autoScroll(now);
      });
    }

    function drag(event) {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, point(event));
      update();
      if (gesture?.mode === "drag" && gesture.moved && !frame) autoScroll(performance.now());
    }

    function release(event) {
      if (!pointers.has(event.pointerId)) return;
      if (event.type === "pointerup") {
        pointers.set(event.pointerId, point(event));
        update();
      }
      const g = gesture;
      pointers.delete(event.pointerId);
      if (pointers.size) {
        begin(g.mode === "zoom" ? "pan" : "drag", true);
        return;
      }
      gesture = null;
      if (event.type !== "pointerup" || !g || g.moved || g.mode !== "pan") return;
      const p = world(point(event));
      if (far()) {
        if (inside(p, area)) center(p.x, p.y);
        return;
      }
      // Prefer the closest centre when the transparent corners overlap.
      let selected, best = Infinity;
      for (const s of stickers) {
        if (draft?.no === s.no) continue;
        const offset = difference(p, s);
        if (Math.abs(offset.x) <= 31 * view.tag && Math.abs(offset.y - 0.47 * sizeOf(s)) <= 9 * view.tag) {
          selected = s;
          break;
        }
        if (!hitBody(s, p)) continue;
        const distance = length(offset) / s.scale;
        if (distance < best) {
          best = distance;
          selected = s;
        }
      }
      if (selected) onSelect(selected);
      else if (draft) edit({...draft, ...p});
      else onSelect(null);
    }

    function cancel() {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const id of pointers.keys()) {
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      }
      pointers.clear();
      gesture = null;
    }

    function wheel(event) {
      if (!view || gesture) return;
      event.preventDefault();
      const pixels = event.deltaMode === 2 ? width : event.deltaMode === 1 ? 16 : 1;
      if (strip || !event.deltaY) {
        panTo(camera.x + event.deltaX * pixels / view.scale, camera.y + event.deltaY * pixels / view.scale);
      } else {
        const p = point(event);
        const change = -event.deltaY * pixels * (event.ctrlKey ? 0.01 : 0.0025);
        zoomAt(world(p), p, camera.scale * Math.exp(limit(change, -1, 1)));
      }
    }

    const options = {signal: events.signal};
    canvas.addEventListener("pointerdown", down, options);
    canvas.addEventListener("pointermove", drag, options);
    canvas.addEventListener("pointerup", release, options);
    canvas.addEventListener("pointercancel", release, options);
    canvas.addEventListener("lostpointercapture", release, options);
    canvas.addEventListener("wheel", wheel, {...options, passive: false});
    window.addEventListener("resize", resize, options);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    return {
      set(list, number, editing) {
        if (draft?.no !== editing?.no || draft?.type !== editing?.type) cancel();
        stickers = list;
        mine = number;
        draft = editing;
        if (!strip && fitBox === undefined) fitBox = cloudBounds(list, editing);
        draw();
      },
      focus(no) {
        if (focus === no) return;
        focus = no;
        draw();
      },
      center, overview, far,
      point: () => ({x:camera.x, y:camera.y}),
      zoom(factor) {
        if (view) zoomAt(camera, {x:width / 2, y:height / 2}, camera.scale * factor);
      },
      move(dx, dy = 0) {
        if (view) panTo(camera.x + dx * width * 0.8 / view.scale, camera.y + dy * height * 0.8 / view.scale);
      },
      destroy() {
        cancel();
        observer.disconnect();
        events.abort();
        canvas.style.touchAction = originalTouchAction;
      }
    };
  };
})();
