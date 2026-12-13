// =========================================================
// Crowd Canvas — Walking Visitors Above Footer
// Smooth, pre-scaled sprite rendering + offscreen pause
// =========================================================

(function () {
  const PEEPS_SHEET_URL =
    "https://s3-us-west-2.amazonaws.com/s.cdpn.io/175711/open-peeps-sheet.png";

  /**
   * Generates a crisp fallback sprite sheet on an offscreen canvas
   * in case the external sprite sheet fails to load offline.
   */
  function createFallbackSheet(rows, cols) {
    const cellW = 120;
    const cellH = 180;
    const sheet = document.createElement("canvas");
    sheet.width = cellW * rows;
    sheet.height = cellH * cols;
    const sctx = sheet.getContext("2d");
    if (!sctx) return sheet;

    const coats = ["#1c1a1f", "#ab9ac4", "#94bdb4", "#d1ad6c", "#d396a7", "#fbf7f2"];
    for (let r = 0; r < cols; r++) {
      for (let c = 0; c < rows; c++) {
        const x = c * cellW + cellW / 2;
        const y = r * cellH;
        const coat = coats[(c + r) % coats.length];

        sctx.save();
        sctx.lineCap = "round";
        sctx.lineJoin = "round";
        sctx.strokeStyle = "#1c1a1f";
        sctx.lineWidth = 4;

        sctx.beginPath();
        sctx.moveTo(x - 8, y + 118);
        sctx.lineTo(x - 16, y + 168);
        sctx.moveTo(x + 8, y + 118);
        sctx.lineTo(x + 18, y + 168);
        sctx.stroke();

        sctx.fillStyle = coat;
        sctx.beginPath();
        sctx.roundRect(x - 18, y + 66, 36, 56, 12);
        sctx.fill();
        sctx.stroke();

        sctx.fillStyle = "#f0e8e0";
        sctx.beginPath();
        sctx.arc(x, y + 44, 16, 0, Math.PI * 2);
        sctx.fill();
        sctx.stroke();

        sctx.restore();
      }
    }
    return sheet;
  }

  window.initCrowdCanvas = function initCrowdCanvas(canvas, options = {}) {
    if (!canvas) return null;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return null;

    const rows = options.rows || 15;
    const cols = options.cols || 7;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const hasGsap = typeof window.gsap !== "undefined";

    const stage = { width: 0, height: 0, dpr: 1 };
    const allPeeps = [];
    const availablePeeps = [];
    const crowd = [];
    let rafId = 0;
    let activeSource = null;
    let sourceWidth = 0;
    let sourceHeight = 0;
    let scaledSheet = null;
    let destroyed = false;
    let inView = true;

    const randomRange = (min, max) => min + Math.random() * (max - min);
    const randomIndex = (arr) => (randomRange(0, arr.length) | 0);
    const removeFromArray = (arr, i) => arr.splice(i, 1)[0];
    const removeItemFromArray = (arr, item) => {
      const idx = arr.indexOf(item);
      if (idx !== -1) removeFromArray(arr, idx);
    };
    const removeRandomFromArray = (arr) => removeFromArray(arr, randomIndex(arr));

    function resetPeep(peep) {
      const direction = Math.random() > 0.5 ? 1 : -1;
      const depthCurve = hasGsap
        ? window.gsap.parseEase("power2.in")(Math.random())
        : Math.random() * Math.random();

      const offsetY = 10 - 22 * depthCurve;
      const startY = stage.height - peep.drawHeight + offsetY;
      let startX;
      let endX;

      if (direction === 1) {
        startX = -peep.drawWidth;
        endX = stage.width;
        peep.scaleX = 1;
      } else {
        startX = stage.width + peep.drawWidth;
        endX = 0;
        peep.scaleX = -1;
      }

      peep.x = startX;
      peep.y = startY;
      peep.anchorY = startY;

      return { startX, startY, endX };
    }

    function normalWalk(peep, props) {
      const { startX, startY, endX } = props;
      const xDuration = 10;
      const yDuration = 0.28;
      const bobHeight = stage.width < 640 ? 5 : 7;

      if (hasGsap) {
        const tl = window.gsap.timeline();
        tl.timeScale(randomRange(0.55, 1.35));
        tl.to(peep, { duration: xDuration, x: endX, ease: "none" }, 0);
        tl.to(
          peep,
          {
            duration: yDuration,
            repeat: Math.floor(xDuration / yDuration),
            yoyo: true,
            ease: "sine.inOut",
            y: startY - bobHeight
          },
          0
        );
        return tl;
      }

      const speed = randomRange(0.55, 1.3);
      peep._fb = {
        startX,
        startY,
        endX,
        bobHeight,
        duration: xDuration / speed,
        elapsed: 0
      };
      return null;
    }

    function buildPeeps(totalW, totalH, scale) {
      allPeeps.length = 0;
      const rectWidth = totalW / rows;
      const rectHeight = totalH / cols;
      const total = rows * cols;
      const drawW = rectWidth * scale;
      const drawH = rectHeight * scale;

      for (let i = 0; i < total; i++) {
        const col = i % rows;
        const row = (i / rows) | 0;
        allPeeps.push({
          sx: col * drawW * stage.dpr,
          sy: row * drawH * stage.dpr,
          sw: drawW * stage.dpr,
          sh: drawH * stage.dpr,
          drawWidth: drawW,
          drawHeight: drawH,
          x: 0,
          y: 0,
          anchorY: 0,
          scaleX: 1,
          walk: null,
          _fb: null
        });
      }
    }

    function buildScaledSheet(source, totalW, totalH, scale) {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.round(totalW * scale * stage.dpr));
      off.height = Math.max(1, Math.round(totalH * scale * stage.dpr));
      const octx = off.getContext("2d");
      if (!octx) return source;
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "medium";
      octx.drawImage(source, 0, 0, off.width, off.height);
      return off;
    }

    function addPeepToCrowd(randomProgress = false) {
      if (!availablePeeps.length) return null;
      const peep = removeRandomFromArray(availablePeeps);
      const props = resetPeep(peep);

      if (hasGsap) {
        const walk = normalWalk(peep, props);
        walk.eventCallback("onComplete", () => {
          removeItemFromArray(crowd, peep);
          availablePeeps.push(peep);
          addPeepToCrowd(false);
        });
        if (randomProgress) walk.progress(Math.random());
        peep.walk = walk;
      } else {
        normalWalk(peep, props);
        if (randomProgress && peep._fb) {
          peep._fb.elapsed = Math.random() * peep._fb.duration;
        }
      }

      crowd.push(peep);
      crowd.sort((a, b) => a.anchorY - b.anchorY);
      return peep;
    }

    function initCrowd() {
      const targetCount =
        stage.width < 640 ? 12 : stage.width < 1024 ? 22 : Math.min(allPeeps.length, 36);
      let count = 0;
      while (availablePeeps.length && count < targetCount) {
        addPeepToCrowd(true);
        count++;
      }
    }

    let lastTime = performance.now();
    function render(now) {
      if (destroyed || !inView || document.hidden || !scaledSheet) return;
      const tNow = typeof now === "number" ? now : performance.now();
      const dt = Math.min(0.05, (tNow - lastTime) / 1000);
      lastTime = tNow;

      if (!hasGsap && !reduce) {
        crowd.forEach((peep) => {
          const fb = peep._fb;
          if (!fb) return;
          fb.elapsed += dt;
          if (fb.elapsed >= fb.duration) {
            const props = resetPeep(peep);
            normalWalk(peep, props);
            return;
          }
          const t = fb.elapsed / fb.duration;
          peep.x = fb.startX + (fb.endX - fb.startX) * t;
          peep.y = fb.startY - (0.5 - 0.5 * Math.cos(fb.elapsed * Math.PI * 7)) * fb.bobHeight;
        });
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const sheet = scaledSheet;
      const dpr = stage.dpr;

      for (let i = 0; i < crowd.length; i++) {
        const p = crowd[i];
        ctx.save();
        ctx.translate(p.x * dpr, p.y * dpr);
        if (p.scaleX < 0) ctx.scale(-1, 1);
        ctx.drawImage(sheet, p.sx, p.sy, p.sw, p.sh, 0, 0, p.sw, p.sh);
        ctx.restore();
      }

      if (!hasGsap && !reduce) {
        rafId = requestAnimationFrame(render);
      }
    }

    function startLoop() {
      if (destroyed || reduce || !inView || document.hidden) return;
      lastTime = performance.now();
      if (hasGsap) {
        crowd.forEach((p) => p.walk?.resume());
        window.gsap.ticker.add(render);
      } else if (!rafId) {
        rafId = requestAnimationFrame(render);
      }
    }

    function stopLoop() {
      if (hasGsap) {
        window.gsap.ticker.remove(render);
        crowd.forEach((p) => p.walk?.pause());
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function resize(force = false) {
      if (destroyed || !activeSource) return;
      const nextWidth = canvas.clientWidth || window.innerWidth;
      const nextHeight = canvas.clientHeight || 190;

      // Ignore mobile browser URL-bar height micro-resizes so scrolling never resets the crowd
      if (!force && Math.abs(nextWidth - stage.width) < 4 && Math.abs(nextHeight - stage.height) < 20) {
        return;
      }

      stage.width = nextWidth;
      stage.height = nextHeight;
      stage.dpr = nextWidth < 640 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);

      canvas.width = Math.max(1, Math.round(stage.width * stage.dpr));
      canvas.height = Math.max(1, Math.round(stage.height * stage.dpr));

      const rawCellH = sourceHeight / cols;
      const scale = Math.min(0.75, (stage.height * 0.88) / rawCellH);

      scaledSheet = buildScaledSheet(activeSource, sourceWidth, sourceHeight, scale);
      buildPeeps(sourceWidth, sourceHeight, scale);

      if (hasGsap) {
        crowd.forEach((peep) => peep.walk?.kill());
      }
      crowd.length = 0;
      availablePeeps.length = 0;
      availablePeeps.push(...allPeeps);

      initCrowd();

      if (reduce) {
        if (hasGsap) crowd.forEach((peep) => peep.walk?.pause());
        inView = true;
        render();
      } else if (inView) {
        startLoop();
      }
    }

    function startWithSource(source, totalW, totalH) {
      if (destroyed) return;
      activeSource = source;
      sourceWidth = totalW;
      sourceHeight = totalH;
      resize(true);
    }

    // Pause crowd ticks when scrolled offscreen so the Hero & Grainient get 100% GPU
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (visible === inView) return;
        inView = visible;
        if (inView) startLoop();
        else stopLoop();
      },
      { rootMargin: "180px 0px" }
    );
    observer.observe(canvas);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopLoop();
      else if (inView) startLoop();
    });

    const img = new Image();
    img.onload = () => startWithSource(img, img.naturalWidth, img.naturalHeight);
    img.onerror = () => {
      const fallback = createFallbackSheet(10, 3);
      startWithSource(fallback, fallback.width, fallback.height);
    };
    img.src = options.src || PEEPS_SHEET_URL;

    const onResize = () => resize(false);
    window.addEventListener("resize", onResize);

    return {
      destroy() {
        destroyed = true;
        observer.disconnect();
        window.removeEventListener("resize", onResize);
        stopLoop();
      }
    };
  };
})();
