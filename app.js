"use strict";
const app = document.querySelector("#app");
const scene = document.querySelector("#scene");
const pen = scene.getContext("2d");
const dialog = document.querySelector("#keepsake");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const key = "oncloud9:cloud-hat:14:v1";
const letters = "ABC";
const count = CloudQuestions.length;
const brand = '<span class="brand"><i></i>ON CLOUD 9</span>';
let session = readRun();
let screen, type, t = 0, light = 0, reveal = 3, paused;
let departure, routeIndex = 0;
let wall;
let lastFrame = 0, frame, timer, messageTimer;
let answerAfter = 0;

function readRun() {
  try {
    const data = JSON.parse(sessionStorage.getItem(key));
    if (!Array.isArray(data?.answers) || data.answers.length > count ||
        !data.answers.every(n => Number.isInteger(n) && n >= 0 && n <= 2) ||
        !Number.isInteger(data.index) || data.index < 0 || data.index > data.answers.length) return null;
    return data;
  } catch { return null; }
}

function persist() {
  try { sessionStorage.setItem(key, JSON.stringify(session)); }
  catch { message("浏览器无法保存进度，刷新后需重新答题"); }
}

function rememberSky() {
  if (session && (screen === "quiz" || (screen === "flight" && !app.querySelector("#picker")))) {
    session.sky = {t, light};
    persist();
  }
}
window.addEventListener("pagehide", rememberSky);

function message(text) {
  const el = document.querySelector("#message");
  el.textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => el.textContent = "", 3500);
}

function header(left, right) {
  return `<header>${left}${right}</header>`;
}

function navigate(hash, animate = false) {
  if (location.hash !== hash) history.pushState(null, "", hash);
  showRoute(animate);
}

function showRoute(animate = false) {
  rememberSky();
  wall?.destroy();
  wall = null;
  clearTimeout(timer);
  if (dialog.open) dialog.close();
  const preview = /^#flight\/([1-9])$/.exec(location.hash);
  const run = session && ["#quiz", "#result"].includes(location.hash);
  const leavingHome = screen === "home";
  paused = motion.matches;
  if (run) {
    const sky = session.sky;
    t = Number.isFinite(sky?.t) && sky.t >= 0 ? sky.t : t * .48;
    light = Number.isFinite(sky?.light) && sky.light >= 0 ? sky.light % 36 : 0;
    if (screen !== "quiz" || paused) routeIndex = session.index;
  }
  if (preview || (run && session.index === count)) {
    type = preview ? Number(preview[1]) - 1 : matchCloud(session.answers);
    if (type === null) {
      message("结果数据加载失败，请刷新重试");
      home();
    } else {
      reveal = animate && !paused ? 0 : 3;
      if (preview) { light = 0; t = 0; }
      flight(!!preview, animate || !!preview);
    }
  } else if (run) question();
  else home();
  app.className = screen;
  document.title = (screen === "flight" ? types[type][0] + " · " : "") + "分云帽 · On Cloud 9";
  app.scrollTop = 0;
  redraw();
  if (leavingHome && screen === "quiz" && !paused) {
    const hat = app.querySelector("#hat");
    const rect = hat.getBoundingClientRect();
    const dx = app.clientWidth / 2 - rect.left - rect.width / 2;
    const dy = app.clientHeight * .29 - rect.top - rect.height / 2;
    const scale = Math.min(app.clientWidth * .68, app.clientHeight * .35) / (rect.width * 128 / 150);
    hat.animate([{transform:`translate(${dx}px,${dy}px) scale(${scale})`}, {transform:"none"}],
      {duration:420,easing:"ease-out"});
  }
}
window.addEventListener("hashchange", () => showRoute());

function start() {
  session = {index:0, answers:[]};
  persist();
  navigate("#quiz");
}

function home() {
  screen = "home";
  const done = session?.index === count;
  app.innerHTML = header(brand, "<span>设创双年晚会 · 12.22</span>") + `
    <section class="intro">
      <h1>分云帽</h1>
      <p>你会变成哪朵云？</p>
      <button class="tile gold begin">${session ? (done ? "回到飞行" : "继续答题") : "戴上试试"} <i class="arrow"></i></button>
      ${session ? '<button class="small-link restart">重新测试</button>' : ''}
    </section>`;
  app.querySelector(".begin").onclick = session ? () => navigate(done ? "#result" : "#quiz") : start;
  if (session) app.querySelector(".restart").onclick = start;
}

function goBack() {
  if (!session.index) return navigate("#home");
  session.index--;
  persist();
  navigate("#quiz");
}

function question() {
  screen = "quiz";
  const n = session.index;
  const q = CloudQuestions[n];
  const visual = q.stemImage || q.optionImages;
  const prompt = visual
    ? q.text.replace(/的时候|工作曲线|玻璃杯|设创|报告厅|十分钟|一个人/g, '<span class="phrase">$&</span>')
    : q.text;
  app.innerHTML = header(
    '<button class="small-link prev">‹ ' + (n ? "上一题" : "首页") + '</button>',
    '<a href="#home" aria-label="回首页">' + brand + '</a>'
  ) + `<div class="progress">
      <canvas id="route" aria-hidden="true"></canvas>
      <span>${String(n + 1).padStart(2,"0")} / ${count}</span>
    </div>
    <section class="test ${visual ? "visual" : ""}">
    <canvas id="hat" aria-hidden="true" width="150" height="150"></canvas>
    <article>
      <h1 tabindex="-1">${prompt}${visual ? '<small class="loading">（图片没加载出来请稍等）</small>' : ''}</h1>
      <div id="choices"></div>
      <button class="small-link retry" hidden>图片没加载出来，点此重试</button>
    </article>
  </section>`;
  app.querySelector(".prev").onclick = goBack;
  const choices = app.querySelector("#choices");
  const retry = app.querySelector(".retry");
  const loading = app.querySelector(".loading");
  const failed = new Set();
  function updateLoading() {
    loading.hidden = [...choices.querySelectorAll("img")].every(img => img.complete);
    if (q.stemImage) {
      const ready = choices.querySelector("img").naturalWidth > 0;
      for (const seat of choices.querySelectorAll(".seat")) seat.hidden = !ready;
    }
  }
  function picture(path, alt) {
    const img = new Image();
    img.alt = alt;
    img.onload = () => {
      img.classList.add("loaded");
      updateLoading();
    };
    img.onerror = () => {
      failed.add(img);
      retry.hidden = false;
      updateLoading();
    };
    img.src = path;
    return img;
  }
  retry.onclick = () => {
    loading.hidden = false;
    for (const img of failed) img.src = img.src.split("?")[0] + "?retry=" + Date.now();
    failed.clear();
    retry.hidden = true;
  };

  function choose(i) {
    if (performance.now() < answerAfter) return;
    answerAfter = performance.now() + 280;
    session.answers[n] = i;
    session.index++;
    rememberSky();
    if (session.index === count) {
      const rect = app.querySelector("#hat").getBoundingClientRect();
      const canvas = app.querySelector("#route");
      const track = canvas.getBoundingClientRect();
      const pose = routePose(track.width, track.height, routeIndex / (count-1), t);
      departure = {
        x: (rect.left + rect.width / 2) / app.clientWidth,
        y: Math.max(.12, (rect.top + rect.height / 2) / app.clientHeight),
        size: rect.width * 128 / 150 / app.clientHeight,
        planeX: (track.left + pose.x) / app.clientWidth,
        planeY: (track.top + pose.y) / app.clientHeight,
        planeWidth: pose.width / app.clientWidth
      };
      navigate("#result", true);
    }
    else {
      question();
      app.scrollTop = 0;
      redraw();
    }
  }
  if (q.stemImage) {
    choices.className = "seats";
    const map = document.createElement("div");
    map.className = "map";
    map.append(picture(q.stemImage, "A 前排靠中央过道，B 后排人群中间，C 右侧靠插排"));
    map.insertAdjacentHTML("beforeend", '<span class="legend" aria-hidden="true"><span>有人</span><span>可选</span></span>');
    [[659,310], [910,687], [1318,461]].forEach(([x,y], i) => {
      const seat = document.createElement("button");
      seat.className = "seat";
      seat.hidden = true;
      seat.style.left = x / 1536 * 100 + "%";
      seat.style.top = y / 1024 * 100 + "%";
      seat.setAttribute("aria-label", "座位 " + letters[i]);
      seat.textContent = letters[i];
      seat.onclick = () => choose(i);
      map.append(seat);
    });
    choices.append(map);
  }
  if (q.optionImages) choices.className = q.optionLayout === "charts" ? "charts" : "cups";
  q.options.forEach((option, i) => {
    const button = document.createElement("button");
    button.className = "tile option";
    button.setAttribute("aria-pressed", session.answers[n] === i);
    if (q.optionImages) {
      const img = picture(q.optionImages[i], letters[i] + "：" + option);
      if (q.optionLayout === "charts") {
        const chart = document.createElement("span");
        chart.className = "chart";
        chart.innerHTML = `<span aria-hidden="true" class="axes">
          <span class="series"><strong>${letters[i]}</strong> 项目进度</span>
          <span class="tick high">100%</span><span class="tick middle">50%</span><span class="tick low">0%</span>
          <span class="time">时间</span><strong class="deadline">DDL</strong>
        </span>`;
        chart.prepend(img);
        button.append(chart);
      } else button.append(img);
    } else {
      if (!q.stemImage) button.innerHTML = '<b>' + letters[i] + '</b>';
      button.append(option);
    }
    button.onclick = () => choose(i);
    choices.append(button);
  });
  app.querySelector("h1").focus({preventScroll:true});
}

function flight(preview, fresh = false) {
  screen = "flight";
  app.innerHTML = header(`<a href="#home" class="small-link">‹ 首页</a>
    <div class="sky-controls" hidden>
      <button id="pause"></button><button id="change">换天色</button>
    </div>`,
    preview ? `<label>预览 <select id="picker" aria-label="选择云种">
      ${types.map(([name], i) => `<option value="${i+1}">${name}</option>`).join("")}
    </select></label>` : '<button class="small-link edit">修改答案</button>') + `
    <section class="flight-ui" hidden>
      <div id="clock" role="timer">
        <div class="caption">距双年晚会开场</div>
        <canvas id="digits" aria-hidden="true"></canvas>
        <div class="units" aria-hidden="true">${units.map(u => `<span>${u}</span>`).join("")}</div>
      </div>
      <div class="wall-band">
        <button id="me" aria-label="你是${types[type][0]}，查看短评" aria-expanded="false" aria-controls="note">
          <canvas aria-hidden="true" width="112" height="98"></canvas>
          <span>${types[type][0]}</span>
        </button>
        <p id="note" role="status">${types[type][1]}</p>
        <canvas id="wall-strip" aria-label="匿名云贴纸墙"></canvas>
      </div>
      <nav>
        <button class="tile" id="browse">看贴纸墙</button>
        <button class="tile gold" id="post">贴上我的云</button>
        <button class="tile" id="save">保存这一刻</button>
      </nav>
    </section>
    <button class="skip">轻点跳过</button>`;
  if (preview) {
    const picker = app.querySelector("#picker");
    picker.value = type + 1;
    picker.onchange = () => {
      type = Number(picker.value) - 1;
      history.replaceState(null, "", "#flight/" + picker.value);
      clearTimeout(timer);
      wall.destroy();
      flight(true, true);
      document.title = types[type][0] + " · 分云帽 · On Cloud 9";
      redraw();
    };
  } else app.querySelector(".edit").onclick = goBack;
  app.querySelector(".skip").onclick = () => { finishReveal(); redraw(); };
  app.querySelector("#pause").onclick = () => {
    paused = !paused;
    setPauseLabel();
    redraw();
  };
  app.querySelector("#change").onclick = () => {
    light = ((Math.floor(light / 12) + 1) % 3) * 12;
    redraw();
  };
  app.querySelector("#me").onclick = showNote;
  app.querySelector("#save").onclick = savePicture;
  wall = createSharedWall(app, type, preview);
  setPauseLabel();
  tick();
  if (reveal >= 3) finishReveal(fresh);
}

function setPauseLabel() {
  app.querySelector("#pause").textContent = paused ? "继续" : "暂停";
}

function finishReveal(fresh = true) {
  reveal = 3;
  app.querySelector(".skip").hidden = true;
  app.querySelector(".flight-ui").hidden = false;
  app.querySelector(".sky-controls").hidden = false;
  wall.show();
  if (fresh) showNote();
}

function showNote() {
  const me = app.querySelector("#me");
  const reading = me.getAttribute("aria-expanded") !== "true";
  me.setAttribute("aria-expanded", reading);
}

function tick() {
  const clock = app.querySelector("#clock");
  const now = Date.now();
  const parts = countdown(now);
  if (!parts) {
    clock.removeAttribute("aria-label");
    clock.textContent = "双年晚会已开场";
    return;
  }
  const centers = drawDigits(clock.querySelector("canvas"), parts);
  clock.querySelectorAll("span").forEach((span, i) => span.style.left = centers[i] * 100 + "%");
  clock.setAttribute("aria-label", "距双年晚会开场" + parts.map((p,i) => p + units[i]).join(""));
  timer = setTimeout(tick, 1002 - now % 1000);
}

async function savePicture(event) {
  const button = event.currentTarget;
  const sample = [type, t, light, Date.now(), wall.snapshot()];
  button.disabled = true;
  button.textContent = "正在生成";
  try {
    if (plane.complete && !plane.naturalWidth) plane.src = "assets/plane.png?retry=" + Date.now();
    await Promise.all([plane.decode(), document.fonts.ready]);
    const poster = paintPoster(...sample);
    const blob = await new Promise(resolve => poster.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("No PNG");
    if (!button.isConnected) return;
    const url = URL.createObjectURL(blob);
    const link = dialog.querySelector("a");
    link.href = url;
    link.download = "分云帽-" + types[sample[0]][0] + ".png";
    dialog.querySelector("img").src = url;
    dialog.addEventListener("close", () => URL.revokeObjectURL(url), {once:true});
    dialog.showModal();
  } catch { message("图片生成失败，请再试一次"); }
  finally {
    button.disabled = false;
    button.textContent = "保存这一刻";
  }
}
dialog.querySelector("#close").onclick = () => dialog.close();
dialog.addEventListener("close", redraw);

function render(now) {
  const delta = lastFrame ? (now - lastFrame) / 1000 : 0;
  if (lastFrame && delta < 1/32) {
    frame = requestAnimationFrame(render);
    return;
  }
  lastFrame = now;
  const active = !paused && !document.hidden && !dialog.open;
  if (active) {
    t += delta;
    if (screen !== "home") light = (light + delta) % 36;
  }
  const w = scene.width, h = scene.height;
  if (screen === "flight") {
    if (active && reveal < 3) {
      reveal += delta;
      if (reveal >= 3) finishReveal();
    }
    drawFlight(pen, w, h, type, t, light, reveal, departure);
    if (reveal >= 3) {
      const cloud = app.querySelector("#me canvas").getContext("2d");
      cloud.clearRect(0, 0, 112, 98);
      drawCloud(cloud, type, 56, 49, 90, t, ...lightAt(light));
      halo(cloud, 56, 49, 90, t);
    }
  } else {
    if (screen === "home") {
      drawSky(pen, w, h, t * .48, 0, 0);
      const size = Math.min(w * .68, h * .35);
      const y = h * (.29 + .009 * Math.sin(1.4 * t));
      const planeWidth = Math.min(size * .37, w * .20);
      const planeX = Math.max(w / 2 - size * .68, planeWidth / 2 + w * .04);
      drawPlane(pen, planeX, h * .33, planeWidth, t, 0);
      drawCloud(pen, -1, w / 2, y, size, t, 0, 0);
      halo(pen, w / 2, y, size, t);
    } else {
      const [dusk, night] = lightAt(light);
      drawSky(pen, w, h, t, dusk, night);
      const distance = session.index - routeIndex;
      if (paused || Math.abs(distance) < .005) routeIndex = session.index;
      else if (active) routeIndex += distance * (1 - Math.exp(-8 * delta));
      drawRoute(app.querySelector("#route"), routeIndex / (count - 1), t, night);
      const ctx = app.querySelector("#hat").getContext("2d");
      ctx.clearRect(0, 0, 150, 150);
      drawCloud(ctx, -1, 75, 75 + 3 * Math.sin(1.4*t), 128, t, dusk, night);
      halo(ctx, 75, 75, 128, t);
    }
  }
  if (active) frame = requestAnimationFrame(render);
}

function redraw() {
  cancelAnimationFrame(frame);
  lastFrame = 0;
  const aspect = scene.clientWidth / Math.max(1, scene.clientHeight);
  const height = Math.round(Math.min(480, 1080 / aspect));
  const width = Math.round(height * aspect);
  if (scene.width !== width || scene.height !== height) {
    scene.width = width;
    scene.height = height;
  }
  render(performance.now());
}

window.addEventListener("resize", redraw);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) rememberSky();
  if (!document.hidden && screen === "flight") {
    clearTimeout(timer);
    tick();
  }
  redraw();
});
motion.addEventListener("change", () => {
  paused = motion.matches;
  if (screen === "flight") {
    if (paused && reveal < 3) finishReveal();
    setPauseLabel();
  }
  redraw();
});
plane.onload = redraw;
showRoute();
