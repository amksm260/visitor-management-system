// =========================================================
// Nocturne-Inspired 3-Slide Hero Switcher
// Auto-advances every 4 seconds or on user slide/arrow/dash
// =========================================================

(function () {
  const SLIDE_PALETTES = [
    ["#d1ad6c", "#e4c995", "#f0e8e0", "#c29c5c", "#ab9ac4"], // 01: Warm Gold
    ["#ab9ac4", "#c5b6da", "#f0e8e0", "#8e7ba8", "#d396a7"], // 02: Cool Lilac
    ["#94bdb4", "#b8dad2", "#f0e8e0", "#6f9c92", "#d1ad6c"]  // 03: Fresh Mint
  ];

  const AUTO_INTERVAL_MS = 4000;

  // Motion constants adapted from Nocturne slider physics
  const K = 1900;
  const P = 2.35;
  const A = 214;
  const T0 = 0.24;
  const TAU = 0.18;
  const CAP = 780;
  const END_SEC = 1.25;
  const V0 = 620;
  const KS = 0.06;
  const GHOST_COUNT = 7;

  document.addEventListener("DOMContentLoaded", () => {
    const hero = document.getElementById("heroSlider");
    if (!hero) return;

    const slides = Array.from(hero.querySelectorAll(".hero-slide"));
    const dashes = Array.from(hero.querySelectorAll(".slider-dash"));
    const prevBtn = document.getElementById("heroPrev");
    const nextBtn = document.getElementById("heroNext");
    const hintEl = document.getElementById("heroStepHint");
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    if (!slides.length) return;

    let current = 0;
    let rafId = 0;
    let switching = false;
    let autoTimer = 0;
    let touchStartX = 0;
    let touchStartY = 0;
    let ghosts = [];

    function updateDashes(index) {
      dashes.forEach((dash, i) => {
        const active = i === index;
        dash.classList.toggle("active", active);
        dash.setAttribute("aria-selected", String(active));
      });
      if (hintEl) {
        hintEl.textContent = `0${index + 1} / 0${slides.length}`;
      }
    }

    function clearGhosts() {
      ghosts.forEach((el) => el.remove());
      ghosts = [];
    }

    function makeGhosts(copyEl) {
      const count = window.innerWidth <= 820 ? 2 : GHOST_COUNT;
      const list = [];
      for (let i = 0; i < count; i++) {
        const clone = copyEl.cloneNode(true);
        clone.classList.add("ghost-copy");
        clone.setAttribute("aria-hidden", "true");
        clone.inert = true;
        clone.style.opacity = "0.001";
        copyEl.parentElement.appendChild(clone);
        list.push(clone);
      }
      return list;
    }

    function finishSwitch(fromIdx, toIdx) {
      cancelAnimationFrame(rafId);
      clearGhosts();
      slides.forEach((slide, i) => {
        slide.classList.toggle("is-active", i === toIdx);
        slide.style.opacity = "";
        slide.style.zIndex = "";
        slide.style.visibility = i === toIdx ? "visible" : "hidden";
        const copy = slide.querySelector(".slide-copy");
        if (copy) {
          copy.style.transform = "";
          copy.style.opacity = "";
        }
      });
      switching = false;
      current = toIdx;
      updateDashes(toIdx);
    }

    function restartTimer() {
      clearInterval(autoTimer);
      if (reduce || document.hidden) return;
      autoTimer = setInterval(() => {
        goTo(current + 1, 1, false);
      }, AUTO_INTERVAL_MS);
    }

    function goTo(nextIndex, direction, userTriggered = true) {
      const target = (nextIndex + slides.length) % slides.length;
      if (target === current && !switching) return;

      if (userTriggered) {
        restartTimer();
      }

      const dir = direction || (target > current ? 1 : -1);
      const fromIdx = current;
      const fromSlide = slides[fromIdx];
      const toSlide = slides[target];

      // Morph WebGL2 Grainient background to the new slide's color shade
      if (window.grainientInstance?.setColors) {
        window.grainientInstance.setColors(SLIDE_PALETTES[target]);
      }

      if (reduce) {
        finishSwitch(fromIdx, target);
        return;
      }

      if (switching) {
        finishSwitch(fromIdx, current);
      }

      switching = true;
      current = target;
      updateDashes(target);

      slides.forEach((s, i) => {
        if (i !== fromIdx && i !== target) {
          s.classList.remove("is-active");
          s.style.visibility = "hidden";
        }
      });

      fromSlide.style.visibility = "visible";
      fromSlide.style.zIndex = "1";
      fromSlide.style.opacity = "1";

      toSlide.style.visibility = "visible";
      toSlide.style.zIndex = "2";
      toSlide.style.opacity = "0.001";

      const oldCopy = fromSlide.querySelector(".slide-copy");
      const newCopy = toSlide.querySelector(".slide-copy");
      const oldGhosts = oldCopy ? makeGhosts(oldCopy) : [];
      const newGhosts = newCopy ? makeGhosts(newCopy) : [];
      ghosts = [...oldGhosts, ...newGhosts];

      const start = performance.now();

      function tick(now) {
        const t = Math.min(END_SEC, (now - start) / 1000);

        const f = Math.min(1, Math.max(0, (t - 0.12) / 0.52));
        const smooth = f * f * (3 - 2 * f);
        toSlide.style.opacity = String(Math.max(0.001, smooth));
        fromSlide.style.opacity = String(Math.max(0, 1 - smooth));

        if (oldCopy) {
          const outX = dir * (-K * Math.pow(t, P));
          const outSpeed = K * P * Math.pow(Math.max(t, 0.001), P - 1);
          const L = Math.min(160, Math.max(0, outSpeed - V0) * KS);
          oldCopy.style.transform = `translate3d(${outX}px, 0, 0)`;

          oldGhosts.forEach((g, idx) => {
            if (L < 2) {
              g.style.opacity = "0.001";
              g.style.transform = `translate3d(${outX}px, 0, 0)`;
            } else {
              const offset = ((idx / (oldGhosts.length - 1)) - 0.5) * L * -dir;
              g.style.transform = `translate3d(${outX + offset}px, 0, 0)`;
              g.style.opacity = String((1 - 0.72 * Math.min(1, L / 24)) * 0.22);
            }
          });
        }

        if (newCopy) {
          const rawIn = A * Math.exp(-(t - T0) / TAU);
          const ix = Math.min(CAP, rawIn);
          const inX = dir * ix;
          const inSpeed = ix >= CAP ? 0 : ix / TAU;
          const L = Math.min(160, Math.max(0, inSpeed - V0) * KS);
          newCopy.style.transform = `translate3d(${inX}px, 0, 0)`;

          newGhosts.forEach((g, idx) => {
            if (L < 2) {
              g.style.opacity = "0.001";
              g.style.transform = `translate3d(${inX}px, 0, 0)`;
            } else {
              const offset = ((idx / (newGhosts.length - 1)) - 0.5) * L * dir;
              g.style.transform = `translate3d(${inX + offset}px, 0, 0)`;
              g.style.opacity = String((1 - 0.72 * Math.min(1, L / 24)) * 0.24);
            }
          });
        }

        if (t < END_SEC) {
          rafId = requestAnimationFrame(tick);
        } else {
          finishSwitch(fromIdx, target);
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    // Side Arrow Clicks (no sound, wrap around)
    prevBtn?.addEventListener("click", () => goTo(current - 1, -1, true));
    nextBtn?.addEventListener("click", () => goTo(current + 1, 1, true));

    // Dash Clicks
    dashes.forEach((dash, index) => {
      dash.addEventListener("click", () => {
        if (index === current) return;
        goTo(index, index > current ? 1 : -1, true);
      });
    });

    // Keyboard Arrows while Hero is in view
    window.addEventListener("keydown", (e) => {
      if (window.scrollY > window.innerHeight * 0.5) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(current + 1, 1, true);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(current - 1, -1, true);
      }
    });

    // Touch Swipe support on mobile inside hero
    hero.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    hero.addEventListener(
      "touchend",
      (e) => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
          goTo(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1, true);
        }
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearInterval(autoTimer);
      else restartTimer();
    });

    updateDashes(0);
    restartTimer();
  });
})();
