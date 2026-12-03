"use strict";

const editKey = "oncloud9:sticker:edit";

// Across tabs in the same browser, the first submission creates one shared editing key.
async function editingKey() {
  function getOrCreate() {
    let key = localStorage.getItem(editKey);
    if (!key) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      key = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(editKey, key);
    }
    return key;
  }
  return navigator.locks ? navigator.locks.request(editKey, getOrCreate) : getOrCreate();
}

function createSharedWall(root, result, preview) {
  const geometry = WallGeometry;
  const endpoint = document.querySelector('meta[name="wall-api"]')?.content || "/api/wall";
  const panel = document.createElement("dialog");
  panel.id = "wall-panel";
  panel.setAttribute("aria-labelledby", "wall-title");
  panel.innerHTML = `
    <div class="wall-head">
      <h2 id="wall-title" class="brand"><i></i>云贴纸墙</h2>
      <div class="view-tools">
        <button id="overview" title="查看所有贴纸">云群</button>
        <button id="full-wall" title="查看墙面边界">全墙</button>
        <button id="zoom-out" aria-label="缩小视野">−</button>
        <button id="zoom-in" aria-label="放大视野">+</button>
      </div>
      <form id="search-wall">
        <input id="number" inputmode="numeric" placeholder="编号" aria-label="贴纸编号" autocomplete="off">
        <button>找云</button>
      </form>
      <button id="leave-wall" class="small-link" autofocus>返回飞行</button>
    </div>
    <div id="wall-space">
      <canvas id="board" tabindex="0" aria-label="云贴纸墙。方向键移动视野或草稿，回车放大或在中心放云。"></canvas>
    </div>
    <footer class="wall-dock">
      <div class="wall-info">
        <button id="locate" aria-label="定位这朵云"><canvas width="140" height="140"></canvas></button>
        <div>
          <div id="details" aria-live="polite" hidden><strong></strong><p><span></span><span></span></p></div>
          <span id="guide"></span>
          <p><span id="wall-status" role="status"></span> <button id="retry-wall" hidden>重试</button></p>
        </div>
        <button id="close-detail" class="small-link" aria-label="收起短评">×</button>
      </div>
      <div id="tools" hidden>
        <div><button data-scale="-.05" aria-label="缩小贴纸">−</button><output id="scale"></output>
          <button data-scale=".05" aria-label="放大贴纸">+</button></div>
        <div><button data-angle="-5" aria-label="逆时针转">↶</button><output id="angle"></output>
          <button data-angle="5" aria-label="顺时针转">↷</button></div>
        <button id="restore" title="恢复大小和角度">复位</button>
      </div>
      <div class="wall-actions">
        <button id="find" class="tile">找到我的云</button>
        <button id="remove" class="small-link">移除</button>
        <button id="arrange" class="tile gold"></button>
        <button id="commit" class="tile gold">贴好了</button>
      </div>
    </footer>`;
  root.append(panel);
  const el = id => root.querySelector("#" + id);
  let stickers = geometry.presets();
  let own, draft, selected, removeTarget, poll, syncing, awaitingReceipt, cacheKey, version;
  let ready = false, busy = false, closed = false, offline = false;
  let feedback = "", thumbType;
  const strip = mountWall(el("wall-strip"), {onSelect: s => browse(s)});
  const board = mountWall(el("board"), {
    onSelect(s) {
      if (busy) return;
      if (draft) {
        feedback = "点空白处放下你的云";
        controls();
        return;
      }
      selected = s;
      removeTarget = null;
      feedback = "";
      board.focus(s?.no ?? null);
      controls();
    },
    onEdit(s) {
      draft = s;
      board.focus(null);
      feedback = "";
      controls();
    },
    onZoom() { if (panel.open) controls(); }
  });

  function confirmed(deletedNo) {
    panel.close();
    el("me").setAttribute("aria-expanded", "false");
    awaitingReceipt = null;
    if (deletedNo) message("已移除 " + stickerNumber(deletedNo));
    else {
      strip.center(own.x, own.y);
      message("贴好了  " + stickerNumber(own.no));
    }
  }

  function received(item, data, deleting) {
    if (deleting) return !data.stickers.some(s => s.no === item.no);
    const placed = data.stickers.find(s => s.no === data.mine);
    return placed && (item.no == null || item.no === placed.no) &&
      ["type","x","y","scale","angle"].every(k => placed[k] === item[k]);
  }

  function apply(data, key) {
    offline = false;
    if (data.unchanged) {
      controls();
      return;
    }
    const firstLoad = !ready;
    cacheKey = key;
    version = data.version;
    stickers = data.stickers;
    own = stickers.find(s => s.no === data.mine);
    if (selected) selected = stickers.find(s => s.no === selected.no);
    ready = true;
    strip.set(stickers, own?.no ?? null, null);
    if (firstLoad && own) strip.center(own.x, own.y);
    if (!busy && panel.open) {
      // A lost acknowledgement can leave the draft on top of its newly issued number.
      const pending = awaitingReceipt;
      if (pending && pending === removeTarget && received(pending,data,true)) {
        confirmed(pending.no);
      } else if (pending && pending === draft && received(pending,data,false)) {
        confirmed();
      } else if (draft && (draft.no !== (own?.no ?? null) || draft.revision !== (own?.revision ?? null))) {
        draft = {...draft,no:own?.no ?? null,revision:own?.revision ?? null};
        feedback = "这张贴纸有了新改动，请检查后再确认";
      } else if (removeTarget && (removeTarget.no !== own?.no || removeTarget.revision !== own.revision)) {
        removeTarget = null;
        feedback = "贴纸有了新改动，请重新选择";
      }
    }
    if (panel.open) {
      board.set(stickers, own?.no ?? null, draft);
      if (firstLoad && board.far() && draft?.x == null && !selected) board.overview();
    }
    controls();
  }

  async function request(method, key, body) {
    const headers = {};
    if (key) headers["X-Cloud-Edit"] = key;
    if (body) headers["Content-Type"] = "application/json";
    const conditional = method === "GET" && cacheKey === key && version != null;
    const url = conditional ? endpoint + (endpoint.includes("?") ? "&v=" : "?v=") + encodeURIComponent(version) : endpoint;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let response, data;
    try {
      response = await fetch(url, {method, headers, cache:"no-store", credentials:"omit",
        signal:controller.signal, body:body && JSON.stringify(body)});
      data = await response.json();
    } finally { clearTimeout(timeout); }
    if (conditional && response.ok && data.unchanged) return data;
    if (!Array.isArray(data.stickers) || !(response.ok || response.status === 409)) {
      throw new Error("Wall unavailable");
    }
    return data;
  }

  async function sync() {
    clearTimeout(poll);
    if (closed || busy || document.hidden) return;
    let key;
    if (!preview) {
      try { key = localStorage.getItem(editKey); } catch { /* Browsing is still available. */ }
    }
    const read = request("GET", key);
    syncing = read;
    try {
      const data = await read;
      if (!closed && syncing === read) apply(data, key);
    } catch {
      if (!closed && syncing === read) {
        offline = true;
        controls();
      }
    } finally {
      if (!closed && syncing === read) {
        syncing = null;
        // Keep the live editor responsive without polling a parked countdown as often.
        const delay = endpoint === "/api/wall" ? 4000 : offline ? 30000 : panel.open ? 10000 : 45000;
        poll = setTimeout(sync, delay);
      }
    }
  }

  function controls() {
    const edit = !!draft;
    const placed = draft?.x != null;
    const same = own?.type === result;
    const replacing = edit && own && draft.type !== own.type;
    const valid = placed && geometry.fits(draft, stickers);
    const action = !own ? "贴上我的云" : same ? "调整我的云" : "换成" + types[result][0];
    el("post").hidden = preview;
    el("post").textContent = action;
    el("browse").textContent = offline ? "离线墙面" : "看贴纸墙";
    el("me").classList.toggle("posted", same);
    if (!panel.open) return;
    panel.classList.toggle("placing", edit);
    el("leave-wall").textContent = edit ? "取消" : "返回飞行";
    let guide = "拖动浏览 · 点云看短评";
    if (edit) guide = placed ? "拖云移动，拉角缩放旋转" : "点空白处放下你的云";
    if (board.far()) guide = "点一片天空放大";
    const active = draft || selected;
    el("details").hidden = el("locate").hidden = !active;
    el("close-detail").hidden = edit || !selected;
    if (active) {
      const label = active.no ? stickerNumber(active.no) + "  " : "";
      const title = label + types[active.type][0] + (active.preset ? " · 预设贴纸" : "");
      el("details").querySelector("strong").textContent = title;
      // Keep the two halves of each line together when the footer is narrow.
      const quote = edit ? "" : types[active.type][1];
      const split = (quote.includes("，") ? quote.indexOf("，") : quote.lastIndexOf("是")) + 1;
      const text = el("details").querySelector("p");
      text.firstChild.textContent = quote.slice(0,split);
      text.lastChild.textContent = quote.slice(split);
      if (thumbType !== active.type) {
        const ctx = el("locate").querySelector("canvas").getContext("2d");
        ctx.clearRect(0,0,140,140);
        paintSticker(ctx,{type:active.type,x:70,y:68,scale:1.5,angle:0,no:null});
        thumbType = active.type;
      }
    }
    el("tools").hidden = !edit;
    if (edit) {
      el("scale").textContent = Math.round(draft.scale * 100) + "%";
      el("angle").textContent = Math.round(draft.angle) + "°";
    }
    const myDetail = own && selected?.no === own.no;
    el("find").hidden = edit || !own || myDetail;
    el("remove").hidden = edit || !myDetail;
    el("remove").textContent = removeTarget ? "确认移除" : "移除";
    el("arrange").hidden = edit || preview;
    el("arrange").textContent = removeTarget ? "保留" : myDetail ? "重新摆放" : action;
    el("commit").hidden = !edit;
    panel.querySelectorAll("button").forEach(button => button.disabled = busy);
    el("tools").inert = !placed;
    el("number").disabled = busy;
    el("retry-wall").hidden = !offline;
    el("remove").disabled = busy || offline;
    el("locate").disabled = busy || active?.x == null;
    el("board").inert = busy;
    el("commit").disabled = busy || !valid || offline || !ready;
    el("commit").textContent = busy ? "正在贴" : replacing ? "确认换云" : "贴好了";
    const conflict = placed && !valid;
    let hint = "";
    if (removeTarget) hint = "移除后，" + stickerNumber(removeTarget.no) + " 将永久留空";
    if (conflict) hint = geometry.inBounds(draft) ? "挡住其他贴纸了，挪一下" : "超出墙面了，挪进来一点";
    const status = offline ? "共享墙离线，正在重连" : !ready ? "正在连接共享墙" : feedback || hint;
    el("wall-status").textContent = status;
    el("wall-status").classList.toggle("invalid", conflict);
    el("guide").hidden = (!edit && selected) || !!status;
    el("guide").textContent = guide;
  }

  function openBoard() {
    el("me").setAttribute("aria-expanded", "false");
    if (!panel.open) {
      panel.showModal();
      if (!syncing) sync();
    }
    board.set(stickers, own?.no ?? null, draft);
    board.focus(selected?.no ?? null);
    controls();
  }

  function browse(sticker) {
    selected = sticker;
    feedback = "";
    removeTarget = null;
    openBoard();
    if (sticker) board.center(sticker.x, sticker.y);
  }

  function edit(type) {
    feedback = "";
    removeTarget = selected = null;
    const blank = {no:null,revision:null,x:null,y:null,scale:1,angle:0};
    draft = {...(own ?? blank), type};
    openBoard();
    if (own) board.center(own.x, own.y);
    else board.overview();
    el("board").focus({preventScroll:true});
  }

  function adjust(patch) {
    draft = {...draft, ...patch};
    feedback = "";
    board.set(stickers, own?.no ?? null, draft);
    board.focus(null);
    controls();
  }

  async function submit(deleting) {
    if (busy || !ready || offline || preview || (!deleting && !geometry.fits(draft, stickers))) return;
    const item = deleting ? removeTarget : draft;
    const {no,revision,type,x,y,angle,scale} = item;
    busy = true;
    syncing = null;
    clearTimeout(poll);
    controls();
    let key;
    try {
      key = await editingKey();
      const data = deleting
        ? await request("DELETE", key, {no,revision})
        : await request("PUT", key, {no,revision,type,x,y,angle,scale});
      if (closed) return;
      if (!data.error && !received(item,data,deleting)) throw new Error("Unconfirmed change");
      apply(data,key);
      if (data.error === "position") {
        feedback = "这里刚贴上了一朵云，请挪一下";
      } else if (data.error === "stale") {
        if (deleting) removeTarget = null;
        else {
          draft = {...draft,no:own?.no ?? null,revision:own?.revision ?? null};
          board.set(stickers,own?.no ?? null,draft);
        }
        feedback = "这张贴纸有了新改动，请检查后再确认";
      } else if (!data.error) {
        confirmed(deleting ? no : null);
      } else {
        feedback = "修改未生效，请重试";
      }
    } catch {
      awaitingReceipt = key ? item : null;
      offline = !!key;
      feedback = key ? "还没收到确认，可以重试" : "请允许浏览器保存数据，才能保留编辑权";
    } finally {
      busy = false;
      if (!closed) {
        controls();
        poll = setTimeout(sync, 4000);
      }
    }
  }

  el("browse").onclick = () => browse();
  el("post").onclick = () => edit(result);
  el("retry-wall").onclick = sync;
  el("leave-wall").onclick = () => panel.close();
  panel.oncancel = event => { if (busy) event.preventDefault(); };
  panel.onclose = () => {
    draft = selected = removeTarget = awaitingReceipt = null;
    feedback = "";
    el("number").value = "";
  };
  el("arrange").onclick = () => {
    if (removeTarget) {
      removeTarget = null;
      controls();
    } else edit(own && selected?.no === own.no ? own.type : result);
  };
  el("find").onclick = () => browse(own);
  el("remove").onclick = () => {
    if (removeTarget) submit(true);
    else { removeTarget = own; controls(); }
  };
  el("commit").onclick = () => submit(false);
  el("zoom-in").onclick = () => board.zoom(1.6);
  el("zoom-out").onclick = () => board.zoom(1/1.6);
  el("overview").onclick = () => board.overview();
  el("full-wall").onclick = () => board.overview(true);
  el("locate").onclick = () => {
    const item = draft || selected;
    board.focus(item.no);
    board.center(item.x,item.y);
  };
  el("close-detail").onclick = () => browse();
  el("search-wall").onsubmit = event => {
    event.preventDefault();
    const input = el("number");
    const value = input.value.normalize("NFKC").trim().replace(/^no\.\s*/i, "");
    const target = /^\d+$/.test(value) && stickers.find(s => s.no === Number(value));
    feedback = target ? "" : "没找到这朵云";
    if (target) {
      input.blur();
      if (draft) {
        const item = draft.no === target.no && draft.x != null ? draft : target;
        board.focus(item.no);
        board.center(item.x,item.y);
      } else browse(target);
    }
    controls();
  };
  el("restore").onclick = () => adjust({scale:1,angle:0});
  el("tools").querySelectorAll("[data-scale],[data-angle]").forEach(button => {
    button.onclick = () => {
      const {scale,angle} = button.dataset;
      if (scale) adjust({scale:Math.max(.75,Math.min(1.5,draft.scale + Number(scale)))});
      if (angle) adjust({angle:Math.max(-35,Math.min(35,draft.angle + Number(angle)))});
    };
  });
  el("board").onkeydown = event => {
    if (busy) return;
    if (event.key === "Enter") {
      const point = board.point();
      if (board.far()) board.center(point.x,point.y);
      else if (draft) adjust(point);
      return;
    }
    const directions = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]};
    if (!directions[event.key]) return;
    event.preventDefault();
    const [dx,dy] = directions[event.key];
    if (draft?.x != null && !board.far()) adjust({x:draft.x + dx*5, y:draft.y + dy*5});
    else board.move(dx*.25,dy*.25);
  };
  controls();
  return {
    show() {
      strip.set(stickers, null, null);
      document.addEventListener("visibilitychange", sync);
      sync();
    },
    snapshot() {
      return own?.type === result ? {stickers,own} : null;
    },
    destroy() {
      closed = true;
      clearTimeout(poll);
      document.removeEventListener("visibilitychange", sync);
      strip.destroy();
      board.destroy();
      panel.remove();
    }
  };
}
