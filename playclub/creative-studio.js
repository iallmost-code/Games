(function () {
  "use strict";
  const { ArtDraft } = CreativeRules,
    { studioPages: pages, palette, coloringSVG, icon } = CreativeArt,
    library = new Map(),
    imageCache = new Map(),
    maskCache = new Map();
  function imageFrom(svg) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Error("The picture could not be prepared."));
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }
  // Stamp shapes. CreativeArt.icon has no star, heart or bubble (they all came out as plain circles),
  // so those three are drawn here; everything else falls back to the shared icon art.
  const STAMPS = ["star", "heart", "flower", "bubble", "fish"];
  function stampSVG(name, color) {
    const edge = 'stroke="#464363" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"',
      wrap = (b) => '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">' + b + "</svg>";
    if (name === "star")
      return wrap('<path d="M50 6 62 36 94 38 69 59 77 91 50 73 23 91 31 59 6 38 38 36Z" fill="' + color + '" ' + edge + "/>");
    if (name === "heart")
      return wrap(
        '<path d="M50 88C20 66 6 50 6 32 6 18 17 8 30 8c9 0 16 5 20 13 4-8 11-13 20-13 13 0 24 10 24 24 0 18-14 34-44 56Z" fill="' +
          color + '" ' + edge + "/>",
      );
    if (name === "bubble")
      return wrap(
        '<circle cx="50" cy="50" r="40" fill="' + color + '" fill-opacity=".55" ' + edge +
          '/><path d="M30 38q6-13 20-15" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',
      );
    return icon(name, color);
  }
  // Simple pictures for the big phone buttons (no emoji, so every device shows the same thing).
  function toolIcon(name, color) {
    const s = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"',
      wrap = (b) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + b + "</svg>";
    if (name === "fill")
      return wrap(
        '<path d="M5 11h12.2L11 17Z" fill="' + color + '"/><path d="M4 10 11 3l7 7-7 7Z" ' + s + '/>' +
          '<path d="M20.3 14.2c1 1.6 1.6 2.8 1.6 3.7a1.9 1.9 0 0 1-3.8 0c0-.9.6-2.1 2.2-3.7Z" fill="' + color +
          '" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
      );
    if (name === "brush")
      return wrap(
        '<path d="M20.5 3.5 11.5 12.5" ' + s + ' stroke-width="3.4"/>' +
          '<path d="M10.5 11.5c-3 0-4.5 2-4.5 4.5 0 2-1.2 3.2-3 3.5 2 1.6 4 1.8 6 1.2 3-1 4.4-3.4 4.1-6Z" fill="' + color +
          '" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
      );
    if (name === "rainbow")
      return wrap(
        ["#f477a4", "#ffc66f", "#99dba9", "#8bbdeb"]
          .map((c, i) => {
            const r = 9 - i * 2.2;
            return '<path d="M' + (12 - r) + " 19a" + r + " " + r + " 0 0 1 " + 2 * r + ' 0" fill="none" stroke="' + c +
              '" stroke-width="2.4" stroke-linecap="round"/>';
          })
          .join(""),
      );
    if (name === "eraser")
      return wrap(
        '<path d="M14.5 3.5 21 10 11 20H6.5L3 16.5Z" fill="#f7b8cc" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M8.5 9.5 15 16M11 20h10" ' + s + "/>",
      );
    if (name === "undo") return wrap('<path d="M9 14 4 9l5-5" ' + s + '/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" ' + s + "/>");
    if (name === "redo") return wrap('<path d="m15 14 5-5-5-5" ' + s + '/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" ' + s + "/>");
    if (name === "home") return wrap('<path d="M3 11.5 12 4l9 7.5" ' + s + '/><path d="M5.5 10v10h5v-6h3v6h5V10" ' + s + "/>");
    if (name === "trash")
      return wrap('<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" ' + s + "/>");
    if (name === "prev") return wrap('<path d="M15 4 7 12l8 8" ' + s + ' stroke-width="3.2"/>');
    if (name === "next") return wrap('<path d="m9 4 8 8-8 8" ' + s + ' stroke-width="3.2"/>');
    return "";
  }
  // Phones (and very small windows): the 1280x800 stage would shrink the studio to about half size,
  // so the studio gets its own full-screen layout with big buttons instead.
  function phoneLayout() {
    const w = window.innerWidth || document.documentElement.clientWidth,
      h = window.innerHeight || document.documentElement.clientHeight;
    return Math.min(w, h) < 600 || Math.min(w / 1280, h / 800) < 0.7;
  }
  function stampImage(name, color) {
    const key = name + color;
    if (!imageCache.has(key))
      imageCache.set(
        key,
        imageFrom(stampSVG(name, color)).catch((e) => {
          imageCache.delete(key);
          throw e;
        }),
      );
    return imageCache.get(key);
  }
  function draftFor(key) {
    if (!library.has(key)) {
      let data;
      try {
        data = JSON.parse(localStorage.getItem("playclub.art." + key) || "null");
      } catch {}
      library.set(key, ArtDraft.from(data));
    }
    return library.get(key);
  }
  function drawStroke(c, a) {
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = a.size;
    c.globalCompositeOperation = a.tool === "eraser" ? "destination-out" : "source-over";
    if (a.points.length === 1) {
      c.fillStyle = a.color;
      c.beginPath();
      c.arc(a.points[0][0], a.points[0][1], a.size / 2, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 1; i < a.points.length; i++) {
      c.strokeStyle =
        a.tool === "rainbow"
          ? ["#f477a4", "#ffc66f", "#ffe688", "#99dba9", "#72d6d0", "#8bbdeb", "#ada0e4"][Math.floor(i / 5) % 7]
          : a.color;
      c.beginPath();
      c.moveTo(...a.points[i - 1]);
      c.lineTo(...a.points[i]);
      c.stroke();
    }
    c.restore();
  }
  window.createCreativeStudio = function (options) {
    let mode = options.mode === "coloring" ? "coloring" : "painting",
      pageIndex = 0,
      tool = mode === "coloring" ? "fill" : "brush",
      color = palette[0],
      size = 18,
      stamp = "star",
      draft = draftFor(mode === "painting" ? "painting" : pages[0].draftKey),
      destroyed = false,
      paused = false,
      live = null,
      pointerId = null,
      cursor = [450, 270],
      keyboardVisible = false,
      renderTicket = 0,
      canvas = null,
      ctx = null,
      under = null,
      over = null,
      status = null,
      clearPrompt = false,
      colorsOpen = false,
      art = null,
      saveTimer = 0,
      phone = phoneLayout(),
      portrait = window.innerHeight > window.innerWidth,
      toastTimer = 0,
      resizeTimer = 0,
      fitWatch = null,
      root = document.createElement("section");
    root.className = "cr-studio";
    options.parent.append(root);
    // On a phone the studio lives outside the scaled stage, as its own full-screen layer.
    function mountRoot() {
      const parent = phone ? document.body : options.parent;
      if (root.parentNode !== parent) parent.append(root);
      root.className = "cr-studio" + (phone ? " cr-phone " + (portrait ? "cr-port" : "cr-land") : "");
    }
    // Phone brush sizes are fixed (no slider): big enough for a small finger to see.
    const curSize = () => (phone ? (tool === "eraser" ? 34 : 22) : size);
    const key = () => (mode === "painting" ? "painting" : pages[pageIndex].draftKey);
    function el(tag, cls, parent = root, text) {
      const n = document.createElement(tag);
      n.className = cls;
      if (text !== undefined) n.textContent = String(text);
      parent.append(n);
      return n;
    }
    function btn(text, cls, action, parent = root, label) {
      const b = el("button", cls, parent, text);
      b.type = "button";
      if (label) b.setAttribute("aria-label", label);
      b.onclick = () => {
        if (!paused && !destroyed) action();
      };
      return b;
    }
    function say(text) {
      if (!status) return;
      status.textContent = text;
      if (phone) {
        clearTimeout(toastTimer);
        const tip = !/^(Saved on this device|Your art saves)/.test(text);
        status.classList.toggle("show", tip);
        if (tip) toastTimer = setTimeout(() => status && status.classList.remove("show"), 2600);
      }
    }
    function saveNow() {
      clearTimeout(saveTimer);
      saveTimer = 0;
      try {
        const k = "playclub.art." + key();
        if (draft.actions.length) localStorage.setItem(k, JSON.stringify(draft.serialize()));
        else localStorage.removeItem(k);
        return true;
      } catch {
        return false;
      }
    }
    function persist() {
      clearTimeout(saveTimer);
      const savingKey = key(),
        savingDraft = draft;
      saveTimer = setTimeout(() => {
        saveTimer = 0;
        try {
          const k = "playclub.art." + savingKey;
          if (savingDraft.actions.length) localStorage.setItem(k, JSON.stringify(savingDraft.serialize()));
          else localStorage.removeItem(k);
          say("Saved on this device.");
        } catch {
          say("This device is out of room to save art. Your art stays while this page is open.");
        }
      }, 400);
    }
    function filled() {
      const out = {};
      for (const a of draft.actions) if (a.type === "fill") out[a.region] = a.color;
      return out;
    }
    function outline(s) {
      return s
        .replace(/fill="(?!none)[^"]*"/g, 'fill="#ffffff"')
        .replace(/data-region="[^"]*"|role="button"|tabindex="0"|aria-label="[^"]*"/g, "");
    }
    async function renderInk() {
      if (!ctx || destroyed) return;
      const ticket = ++renderTicket,
        context = ctx;
      context.clearRect(0, 0, 900, 540);
      try {
        for (const a of draft.actions) {
          if (ticket !== renderTicket || destroyed) return;
          if (a.type === "stroke") drawStroke(context, a);
          if (a.type === "stamp") {
            const img = await stampImage(a.name, a.color);
            if (ticket !== renderTicket || destroyed) return;
            context.drawImage(img, a.x - a.size / 2, a.y - a.size / 2, a.size, a.size);
          }
        }
        if (live && ticket === renderTicket) drawStroke(context, live);
      } catch {
        say("One stamp could not load. Try another stamp.");
      }
    }
    // ---- Picture coloring pages (line art over a fill layer) ----
    function paperToArt(x, y) {
      const b = art.box;
      return [((x - b.x) / b.w) * art.w, ((y - b.y) / b.h) * art.h];
    }
    function regionPoint(a) {
      const m = /^p([0-9]+)_([0-9]+)$/.exec(a.region);
      return m ? [Number(m[1]), Number(m[2])] : null;
    }
    function fillInto(a) {
      const pt = regionPoint(a);
      if (!pt) return 0;
      const [x, y] = paperToArt(pt[0] + 0.5, pt[1] + 0.5);
      return ColorFill.flood(art.buf.data, art.w, art.h, x, y, a.color, art.mask);
    }
    function eraseOnArt(a) {
      const c = art.ctx,
        b = art.box;
      c.save();
      c.setTransform(art.w / b.w, 0, 0, art.h / b.h, (-b.x * art.w) / b.w, (-b.y * art.h) / b.h);
      drawStroke(c, { ...a, tool: "brush", color: "#ffffff" });
      c.restore();
    }
    function replayArt() {
      if (!art || !art.ready) return;
      const d = art.buf.data;
      d.fill(255);
      let fresh = true;
      for (const a of draft.actions) {
        if (a.type === "fill") {
          fillInto(a);
          fresh = false;
        } else if (a.type === "stroke" && a.tool === "eraser" && !fresh) {
          art.ctx.putImageData(art.buf, 0, 0);
          eraseOnArt(a);
          art.buf = art.ctx.getImageData(0, 0, art.w, art.h);
        }
      }
      art.ctx.putImageData(art.buf, 0, 0);
    }
    function applyToArt(a) {
      if (!art || !art.ready) return;
      if (a.type === "fill") {
        fillInto(a);
        art.ctx.putImageData(art.buf, 0, 0);
      } else if (a.type === "stroke" && a.tool === "eraser") {
        eraseOnArt(a);
        art.buf = art.ctx.getImageData(0, 0, art.w, art.h);
      }
    }
    function loadArt(page) {
      const loading = (art = { src: page.raster, ready: false, draftKey: page.draftKey });
      const img = new Image(),
        regionImg = new Image(),
        regionSrc = page.raster.replace("assets/coloring/", "assets/coloring/regions/").replace(/\?.*$/, "") + "?v=3";
      let pending = 2,
        regionOk = false;
      img.decoding = "async";
      regionImg.decoding = "async";
      const both = () => {
        if (--pending === 0) build2();
      };
      regionImg.onload = () => {
        regionOk = true;
        both();
      };
      regionImg.onerror = both;
      img.onload = both;
      const build2 = () => {
        if (art !== loading || destroyed) return;
        const scale = Math.min(1, 1536 / img.naturalWidth),
          w = Math.round(img.naturalWidth * scale),
          h = Math.round(img.naturalHeight * scale),
          fit = Math.min(900 / w, 540 / h),
          bw = w * fit,
          bh = h * fit;
        loading.w = w;
        loading.h = h;
        loading.box = { x: (900 - bw) / 2, y: (540 - bh) / 2, w: bw, h: bh };
        let mask = maskCache.get(page.raster);
        if (!mask) {
          const probe = document.createElement("canvas");
          probe.width = w;
          probe.height = h;
          const pc = probe.getContext("2d", { willReadFrequently: true });
          pc.fillStyle = "#fff";
          pc.fillRect(0, 0, w, h);
          pc.drawImage(img, 0, 0, w, h);
          const linePixels = pc.getImageData(0, 0, w, h).data;
          if (regionOk && regionImg.naturalWidth === img.naturalWidth && regionImg.naturalHeight === img.naturalHeight) {
            pc.imageSmoothingEnabled = false;
            pc.clearRect(0, 0, w, h);
            pc.drawImage(regionImg, 0, 0, w, h);
            mask = ColorFill.makeRegions(pc.getImageData(0, 0, w, h).data, linePixels, w, h);
          } else mask = ColorFill.makeMask(linePixels, w, h);
          maskCache.clear();
          maskCache.set(page.raster, mask);
        }
        loading.mask = mask;
        const canvasEl = document.createElement("canvas");
        canvasEl.width = w;
        canvasEl.height = h;
        canvasEl.className = "cr-fill-layer";
        loading.canvas = canvasEl;
        loading.ctx = canvasEl.getContext("2d", { willReadFrequently: true });
        loading.buf = loading.ctx.createImageData(w, h);
        const line = document.createElement("img");
        line.src = page.raster;
        line.alt = "";
        line.className = "cr-line-art";
        loading.line = line;
        for (const el of [canvasEl, line]) {
          const b = loading.box;
          el.style.left = b.x + "px";
          el.style.top = b.y + "px";
          el.style.width = b.w + "px";
          el.style.height = b.h + "px";
        }
        loading.ready = true;
        replayArt();
        mountArt();
      };
      img.onerror = () => {
        pending = -1;
        if (art === loading) say("This picture could not load. Check the connection and pick it again.");
      };
      img.src = page.raster;
      regionImg.src = regionSrc;
    }
    function mountArt() {
      if (!art || !art.ready || !under || !over) return;
      under.querySelector(".cr-art-loading")?.remove();
      if (art.canvas.parentNode !== under) under.append(art.canvas);
      if (art.line.parentNode !== over) over.replaceChildren(art.line);
      art.canvas.style.cursor = tool === "fill" ? "pointer" : "";
    }
    function refreshArt() {
      if (mode === "coloring") {
        const page = pages[pageIndex];
        if (page.raster) {
          if (!art || art.src !== page.raster || art.draftKey !== page.draftKey) {
            under.innerHTML = '<div class="cr-art-loading">Getting your picture ready…</div>';
            over.innerHTML = "";
            loadArt(page);
          } else mountArt();
        } else {
          art = null;
          const svg = coloringSVG(pages[pageIndex].sourceIndex, filled());
          under.innerHTML = svg;
          over.innerHTML = outline(svg);
        }
      }
      renderInk();
    }
    function redrawAll() {
      if (mode === "coloring" && art && pages[pageIndex].raster) {
        replayArt();
        renderInk();
      } else refreshArt();
    }
    function commit(a) {
      if (!draft.commit(a)) {
        say("This picture is full. Start a fresh one to keep creating.");
        return false;
      }
      persist();
      if (mode === "coloring" && art && pages[pageIndex].raster) {
        applyToArt(draft.actions[draft.actions.length - 1]);
        renderInk();
      } else refreshArt();
      updateHistory();
      return true;
    }
    function updateHistory() {
      const undo = root.querySelector('[data-history="undo"]'),
        redo = root.querySelector('[data-history="redo"]');
      if (undo) undo.disabled = !draft.past.length;
      if (redo) redo.disabled = !draft.future.length;
    }
    function finishStroke() {
      if (!live) return;
      const action = live;
      live = null;
      pointerId = null;
      commit(action);
    }
    function coords(e) {
      const r = canvas.getBoundingClientRect();
      return [
        Math.round(Math.max(0, Math.min(900, ((e.clientX - r.left) / r.width) * 900)) * 10) / 10,
        Math.round(Math.max(0, Math.min(540, ((e.clientY - r.top) / r.height) * 540)) * 10) / 10,
      ];
    }
    function down(e) {
      if (paused || destroyed || e.button > 0 || tool === "fill") return;
      e.preventDefault();
      keyboardVisible = false;
      root.querySelector(".cr-key-cursor")?.remove();
      finishStroke();
      pointerId = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
      const [x, y] = coords(e);
      if (tool === "stamp") {
        commit({ type: "stamp", name: stamp, color, size: Math.max(40, curSize() * 3), x, y });
        pointerId = null;
        return;
      }
      live = { type: "stroke", tool, color, size: curSize(), points: [[x, y]] };
      if (tool === "eraser" && art && art.ready && mode === "coloring") eraseOnArt(live);
      renderInk();
    }
    function move(e) {
      if (!live || pointerId !== e.pointerId || paused) return;
      const point = coords(e),
        last = live.points[live.points.length - 1];
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 1.7 || live.points.length >= 2400) return;
      live.points.push(point);
      if (live.tool === "eraser" && art && art.ready && mode === "coloring")
        eraseOnArt({ ...live, points: [last, point] });
      renderInk();
    }
    function up(e) {
      if (pointerId === e.pointerId) finishStroke();
    }
    function choosePage(i) {
      finishStroke();
      saveNow();
      pageIndex = i;
      draft = draftFor(pages[i].draftKey);
      clearPrompt = false;
      build();
    }
    function fillAt(px, py) {
      const b = art.box;
      if (px < b.x || py < b.y || px > b.x + b.w || py > b.y + b.h) return say("Tap inside the picture to color it.");
      const [ax, ay] = paperToArt(px, py),
        spot = ColorFill.snap(art.mask, ax, ay);
      if (!spot) return say("Tap inside a white space to color it.");
      if (ColorFill.colorAt(art.buf.data, art.w, spot[0], spot[1]) === color.toLowerCase()) return;
      const x = Math.max(0, Math.min(899, Math.floor(px))),
        y = Math.max(0, Math.min(539, Math.floor(py)));
      commit({ type: "fill", region: "p" + x + "_" + y, color });
    }
    function build() {
      if (destroyed) return;
      finishStroke();
      renderTicket++;
      fitWatch?.disconnect();
      fitWatch = null;
      clearTimeout(toastTimer);
      mountRoot();
      root.replaceChildren();
      if (phone) return buildPhone();
      const head = el("header", "cr-head");
      const title = el("div", "cr-title", head);
      el("div", "cr-kicker", title, "PLAYCLUB · MAKE SOMETHING WONDERFUL");
      el("h1", "", title, mode === "coloring" ? "Your coloring book" : "Your painting studio");
      el(
        "p",
        "",
        title,
        mode === "coloring"
          ? "Tap a space to color it, or add your own brushwork."
          : "A blank page, a big imagination, and every color you need.",
      );
      const nav = el("nav", "cr-nav", head);
      btn(
        "Play & Create",
        "cr-btn",
        () => {
          finishStroke();
          saveNow();
          options.onBack();
        },
        nav,
      );
      btn(
        "Playclub home",
        "cr-btn",
        () => {
          finishStroke();
          saveNow();
          options.onHome();
        },
        nav,
      );
      const tools = el("aside", "cr-tools");
      el("h2", "", tools, "1. Pick a color");
      const swatches = el("div", "cr-swatches", tools);
      palette.slice(0, 18).forEach((v) => {
        const b = btn(
          "",
          "cr-swatch" + (color === v ? " active" : ""),
          () => {
            finishStroke();
            color = v;
            build();
          },
          swatches,
          "Color " + v,
        );
        b.style.background = v;
        b.setAttribute("aria-pressed", String(color === v));
      });
      const colorRow = el("div", "cr-selected-row", tools);
      const chip = el("span", "cr-selected-chip", colorRow);
      chip.style.background = color;
      el("span", "cr-selected-label", colorRow, "Your color");
      const more = btn(
        "More colors",
        "cr-more-colors",
        () => {
          finishStroke();
          colorsOpen = true;
          build();
        },
        colorRow,
      );
      more.setAttribute("aria-expanded", String(colorsOpen));
      el("h2", "", tools, "2. Choose a tool");
      const kinds = el("div", "cr-tool-grid", tools);
      const available =
        mode === "coloring"
          ? [
              ["fill", "Fill"],
              ["brush", "Brush"],
              ["eraser", "Eraser"],
              ["stamp", "Stamps"],
            ]
          : [
              ["brush", "Brush"],
              ["rainbow", "Rainbow"],
              ["eraser", "Eraser"],
              ["stamp", "Stamps"],
            ];
      available.forEach(([id, title]) =>
        btn(
          title,
          "cr-tool" + (tool === id ? " active" : ""),
          () => {
            finishStroke();
            tool = id;
            build();
          },
          kinds,
        ).setAttribute("aria-pressed", String(tool === id)),
      );
      if (tool !== "fill") {
        const sizeRow = el("label", "cr-size", tools, "Size");
        const slider = el("input", "", sizeRow);
        slider.type = "range";
        slider.min = 6;
        slider.max = 36;
        slider.value = size;
        slider.setAttribute("aria-label", "Brush size");
        slider.oninput = () => {
          size = Number(slider.value);
        };
      }
      if (tool === "stamp") {
        const stamps = el("div", "cr-stamps", tools);
        for (const name of STAMPS) {
          const b = btn(
            "",
            "cr-stamp" + (stamp === name ? " active" : ""),
            () => {
              stamp = name;
              build();
            },
            stamps,
            name + " stamp",
          );
          b.innerHTML = stampSVG(name, color);
        }
      }
      const history = el("div", "cr-history", tools);
      btn(
        "Undo",
        "cr-btn",
        () => {
          finishStroke();
          draft.undo();
          persist();
          redrawAll();
          updateHistory();
        },
        history,
      ).dataset.history = "undo";
      btn(
        "Redo",
        "cr-btn",
        () => {
          finishStroke();
          draft.redo();
          persist();
          redrawAll();
          updateHistory();
        },
        history,
      ).dataset.history = "redo";
      if (clearPrompt) {
        el("p", "cr-clear-question", tools, "Start this picture fresh?");
        const row = el("div", "cr-history", tools);
        btn(
          "Keep art",
          "cr-btn",
          () => {
            clearPrompt = false;
            build();
          },
          row,
        );
        btn(
          "Clear page",
          "cr-btn",
          () => {
            finishStroke();
            draft.clear();
            persist();
            clearPrompt = false;
            build();
            redrawAll();
          },
          row,
        );
      } else
        btn(
          "Clear picture",
          "cr-btn cr-clear",
          () => {
            finishStroke();
            clearPrompt = true;
            build();
          },
          tools,
        );
      status = el("div", "cr-save-status", tools, "Your art saves on this device.");
      status.setAttribute("role", "status");
      makePaper(root);
      const bottom = el("div", "cr-studio-bottom");
      if (mode === "coloring") {
        const group = Math.floor(pageIndex / 6),
          start = group * 6;
        const prev = btn(
          "‹",
          "cr-page cr-page-nav",
          () => choosePage(Math.max(0, start - 6)),
          bottom,
          "Previous coloring pages",
        );
        prev.disabled = group === 0;
        pages.slice(start, start + 6).forEach((p, j) => {
          const i = start + j;
          btn(p.title, "cr-page" + (pageIndex === i ? " active" : ""), () => choosePage(i), bottom);
        });
        const next = btn("›", "cr-page cr-page-nav", () => choosePage(start + 6), bottom, "Next coloring pages");
        next.disabled = start + 6 >= pages.length;
      } else
        el(
          "div",
          "cr-paint-tip",
          bottom,
          "Try the rainbow brush, stamp a little fish, or draw a world that only you can imagine.",
        );
      refreshArt();
      updateHistory();
      if (keyboardVisible) showCursor();
      if (colorsOpen) colorPanel();
      if (paused) pauseVeil();
    }
    // ---- Phone layout: colors | picture | tools, everything big and few ----
    function fitPaper(pic, paper, hint) {
      const r = pic.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const s = Math.min(r.width / 922, r.height / 562),
        x = (r.width - 922 * s) / 2,
        y = portrait ? 0 : (r.height - 562 * s) / 2;
      paper.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")";
      if (hint) hint.style.top = y + 562 * s + 14 + "px";
    }
    function buildPhone() {
      colorsOpen = false;
      const colors = el("div", "cr-p-colors");
      colors.setAttribute("role", "group");
      colors.setAttribute("aria-label", "Colors");
      palette.slice(0, 18).forEach((v) => {
        const b = btn(
          "",
          "cr-swatch" + (color === v ? " active" : ""),
          () => {
            finishStroke();
            color = v;
            build();
          },
          colors,
          "Color " + v,
        );
        b.style.background = v;
        b.setAttribute("aria-pressed", String(color === v));
      });
      const main = el("div", "cr-p-main"),
        bar = el("div", "cr-p-bar", main);
      btn(
        "",
        "cr-p-btn cr-p-home",
        () => {
          finishStroke();
          saveNow();
          options.onHome();
        },
        bar,
        "Go home",
      ).innerHTML = toolIcon("home") + '<span class="cr-p-lbl">Home</span>';
      const name = el("div", "cr-p-title", bar);
      if (mode === "coloring") {
        const prev = btn("", "cr-p-btn cr-p-arrow", () => choosePage(pageIndex - 1), bar, "Previous picture");
        prev.innerHTML = toolIcon("prev");
        prev.dataset.page = "prev";
        prev.disabled = pageIndex === 0;
        bar.insertBefore(prev, name);
        el("strong", "", name, pages[pageIndex].title);
        el("span", "", name, "Picture " + (pageIndex + 1) + " of " + pages.length);
        const next = btn("", "cr-p-btn cr-p-arrow", () => choosePage(pageIndex + 1), bar, "Next picture");
        next.innerHTML = toolIcon("next");
        next.dataset.page = "next";
        next.disabled = pageIndex >= pages.length - 1;
      } else {
        el("strong", "", name, "Paint Studio");
        el("span", "", name, "Draw anything you can imagine");
      }
      const pic = el("div", "cr-p-pic", main),
        paper = makePaper(pic);
      status = el("div", "cr-save-status cr-p-toast", pic, "");
      status.setAttribute("role", "status");
      const hint = portrait ? el("div", "cr-p-turn", pic, "Turn your phone sideways for a bigger picture") : null;
      const tools = el("div", "cr-p-tools"),
        available =
          mode === "coloring"
            ? [
                ["fill", "Fill"],
                ["brush", "Brush"],
                ["eraser", "Eraser"],
                ["stamp", "Stamps"],
              ]
            : [
                ["brush", "Brush"],
                ["rainbow", "Rainbow"],
                ["eraser", "Eraser"],
                ["stamp", "Stamps"],
              ];
      for (const [id, title] of available) {
        const b = btn(
          "",
          "cr-p-btn cr-tool" + (tool === id ? " active" : ""),
          () => {
            finishStroke();
            // Tapping Stamps again picks the next stamp shape.
            if (id === "stamp" && tool === "stamp") stamp = STAMPS[(STAMPS.indexOf(stamp) + 1) % STAMPS.length];
            tool = id;
            build();
          },
          tools,
          id === "stamp" && tool === "stamp" ? "Stamps: " + stamp + ". Tap again for a new shape" : title,
        );
        b.innerHTML =
          '<span class="cr-p-ico">' +
          (id === "stamp" ? stampSVG(stamp, color) : toolIcon(id, color)) +
          '</span><span class="cr-p-lbl">' +
          title +
          "</span>";
        b.setAttribute("aria-pressed", String(tool === id));
      }
      const undo = btn(
        "",
        "cr-p-btn cr-p-hist",
        () => {
          finishStroke();
          draft.undo();
          persist();
          redrawAll();
          updateHistory();
        },
        tools,
        "Undo",
      );
      undo.innerHTML = toolIcon("undo") + '<span class="cr-p-lbl">Undo</span>';
      undo.dataset.history = "undo";
      const redo = btn(
        "",
        "cr-p-btn cr-p-hist",
        () => {
          finishStroke();
          draft.redo();
          persist();
          redrawAll();
          updateHistory();
        },
        tools,
        "Redo",
      );
      redo.innerHTML = toolIcon("redo") + '<span class="cr-p-lbl">Redo</span>';
      redo.dataset.history = "redo";
      btn(
        "",
        "cr-p-btn cr-clear",
        () => {
          finishStroke();
          clearPrompt = true;
          build();
        },
        tools,
        "Clear picture",
      ).innerHTML = toolIcon("trash") + '<span class="cr-p-lbl">Clear</span>';
      if (clearPrompt) {
        const veil = el("div", "cr-p-ask"),
          panel = el("div", "cr-dialog", veil);
        panel.setAttribute("role", "dialog");
        el("h2", "", panel, "Start this picture fresh?");
        el("p", "", panel, "Everything on this picture will be wiped away.");
        const row = el("div", "cr-p-ask-row", panel);
        btn(
          "Keep art",
          "cr-btn cr-primary",
          () => {
            clearPrompt = false;
            build();
          },
          row,
        );
        btn(
          "Clear page",
          "cr-btn",
          () => {
            finishStroke();
            draft.clear();
            persist();
            clearPrompt = false;
            build();
            redrawAll();
          },
          row,
        );
      }
      fitPaper(pic, paper, hint);
      if (window.ResizeObserver) {
        fitWatch = new ResizeObserver(() => fitPaper(pic, paper, hint));
        fitWatch.observe(pic);
      }
      refreshArt();
      updateHistory();
      if (keyboardVisible) showCursor();
      if (paused) pauseVeil();
    }
    // Switch layouts when the window is resized or the phone is turned.
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (destroyed) return;
        const nextPhone = phoneLayout(),
          nextPortrait = window.innerHeight > window.innerWidth;
        if (nextPhone !== phone || (nextPhone && nextPortrait !== portrait)) {
          phone = nextPhone;
          portrait = nextPortrait;
          build();
        }
      }, 120);
    }
    // The picture: fill layer + drawing canvas + line art. Shared by the laptop and phone layouts.
    function makePaper(parent) {
      const paper = el("div", "cr-paper", parent);
      under = el("div", "cr-under", paper);
      canvas = el("canvas", "cr-ink", paper);
      canvas.width = 900;
      canvas.height = 540;
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", mode === "coloring" ? "Drawing layer over coloring page" : "Painting canvas");
      canvas.style.pointerEvents = tool === "fill" ? "none" : "auto";
      ctx = canvas.getContext("2d");
      over = el("div", "cr-outline", paper);
      over.setAttribute("aria-hidden", "true");
      under.onclick = (e) => {
        if (paused || tool !== "fill") return;
        const target = e.target.closest?.("[data-region]");
        if (target) commit({ type: "fill", region: target.dataset.region, color });
        else if (pages[pageIndex].raster && art && art.ready && Number.isFinite(e.clientX)) {
          const r = under.getBoundingClientRect();
          fillAt(((e.clientX - r.left) / r.width) * 900, ((e.clientY - r.top) / r.height) * 540);
        }
      };
      under.onkeydown = (e) => {
        if ((e.key === "Enter" || e.key === " ") && tool === "fill") {
          e.preventDefault();
          under.onclick(e);
        }
      };
      canvas.addEventListener("keydown", paintKey);
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);
      canvas.addEventListener("lostpointercapture", () => finishStroke());
      return paper;
    }
    function colorPanel() {
      const veil = el("div", "cr-colors-veil"),
        panel = el("section", "cr-colors-panel", veil);
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", "More colors");
      const top = el("div", "cr-colors-head", panel);
      el("h2", "", top, "Choose any color");
      btn(
        "Done",
        "cr-btn",
        () => {
          colorsOpen = false;
          build();
        },
        top,
      );
      el("p", "", panel, "Pick a shade or make your own.");
      const all = el("div", "cr-all-swatches", panel);
      palette.forEach((v) => {
        const b = btn(
          "",
          "cr-swatch" + (color === v ? " active" : ""),
          () => {
            color = v;
            colorsOpen = false;
            build();
          },
          all,
          "Color " + v,
        );
        b.style.background = v;
        b.setAttribute("aria-pressed", String(color === v));
      });
      const custom = el("label", "cr-custom-color", panel, "Make your own color");
      const picker = el("input", "", custom);
      picker.type = "color";
      picker.value = color;
      picker.setAttribute("aria-label", "Choose any color");
      picker.oninput = () => {
        color = picker.value;
      };
      picker.onchange = () => {
        color = picker.value;
        colorsOpen = false;
        build();
      };
    }
    function showCursor() {
      let mark = root.querySelector(".cr-key-cursor");
      if (!mark) mark = el("div", "cr-key-cursor", root.querySelector(".cr-paper"));
      mark.style.left = 10 + cursor[0] + "px";
      mark.style.top = 10 + cursor[1] + "px";
      mark.style.width = curSize() + "px";
      mark.style.height = curSize() + "px";
    }
    function paintKey(e) {
      if (paused || (tool === "fill" && !pages[pageIndex]?.raster)) return;
      const vector = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
      if (vector) {
        e.preventDefault();
        const before = [...cursor];
        cursor = [Math.max(0, Math.min(900, cursor[0] + vector[0])), Math.max(0, Math.min(540, cursor[1] + vector[1]))];
        keyboardVisible = true;
        if (e.shiftKey && tool !== "stamp" && tool !== "fill")
          commit({ type: "stroke", tool, color, size: curSize(), points: [before, [...cursor]] });
        showCursor();
      }
      if (e.key === " ") {
        e.preventDefault();
        keyboardVisible = true;
        if (tool === "fill") {
          if (art && art.ready) fillAt(cursor[0], cursor[1]);
        }
        else if (tool === "stamp")
          commit({ type: "stamp", name: stamp, color, size: Math.max(40, curSize() * 3), x: cursor[0], y: cursor[1] });
        else commit({ type: "stroke", tool, color, size: curSize(), points: [[...cursor]] });
        showCursor();
      }
    }
    function pause() {
      if (destroyed || paused) return;
      finishStroke();
      paused = true;
      pauseVeil();
    }
    function pauseVeil() {
      const veil = el("div", "cr-pause"),
        panel = el("div", "cr-dialog", veil);
      el("h2", "", panel, "Your art is right here.");
      const b = el("button", "cr-btn cr-primary", panel, "Keep creating");
      b.type = "button";
      b.onclick = () => {
        paused = false;
        veil.remove();
      };
    }
    function keydown(e) {
      if (destroyed) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (colorsOpen && !paused) {
          colorsOpen = false;
          build();
          return;
        }
        if (paused) {
          paused = false;
          root.querySelector(".cr-pause")?.remove();
        } else pause();
      }
      if (paused) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        finishStroke();
        if (e.shiftKey) draft.redo();
        else draft.undo();
        persist();
        redrawAll();
        updateHistory();
      }
    }
    window.addEventListener("keydown", keydown);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    build();
    return {
      pause,
      destroy() {
        finishStroke();
        saveNow();
        destroyed = true;
        renderTicket++;
        window.removeEventListener("keydown", keydown);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("orientationchange", onResize);
        clearTimeout(resizeTimer);
        clearTimeout(toastTimer);
        fitWatch?.disconnect();
        fitWatch = null;
        root.remove();
      },
      getStatus: () => (paused ? "paused" : "studio"),
    };
  };
})();
