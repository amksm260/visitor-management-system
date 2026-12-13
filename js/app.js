// =========================================================
// CS306 Visitor Management System — Shared JavaScript
// =========================================================

const STORAGE_KEY = "gatepass_visitors";

/**
 * Safely reads saved visitors from localStorage.
 */
function getVisitors() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    return [];
  }
}

/**
 * Updates the active visitors pill count in the header across all pages.
 */
function updateHeaderCount() {
  const countEl = document.getElementById("navActiveCount");
  if (!countEl) return;

  const visitors = getVisitors();
  const activeCount = visitors.filter((v) => v.status === "Checked In").length;
  countEl.textContent = `${activeCount} in`;
}

/**
 * Injects the shared SVG refraction filter (#container-glass) once for Liquid Glass UI.
 */
function injectLiquidGlassFilter() {
  if (document.getElementById("container-glass")) return;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;";
  svg.innerHTML = `
    <defs>
      <filter id="container-glass" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.05 0.05" numOctaves="1" seed="1" result="turbulence" />
        <feGaussianBlur in="turbulence" stdDeviation="2" result="blurredNoise" />
        <feDisplacementMap in="SourceGraphic" in2="blurredNoise" scale="70" xChannelSelector="R" yChannelSelector="B" result="displaced" />
        <feGaussianBlur in="displaced" stdDeviation="4" result="finalBlur" />
        <feComposite in="finalBlur" in2="finalBlur" operator="over" />
      </filter>
    </defs>
  `;
  document.body.appendChild(svg);
}

/**
 * Populates live Home page summary counters if present.
 */
function updateHomeStats() {
  const totalEl = document.getElementById("statTotal");
  const activeEl = document.getElementById("statActive");
  const outEl = document.getElementById("statOut");
  if (!totalEl || !activeEl || !outEl) return;

  const visitors = getVisitors();
  const active = visitors.filter((v) => v.status === "Checked In").length;
  const out = visitors.filter((v) => v.status === "Checked Out").length;

  totalEl.textContent = String(visitors.length);
  activeEl.textContent = String(active);
  outEl.textContent = String(out);
}

function createHaloTrack() {
  const track = document.createElement("span");
  track.className = "halo-track";
  track.setAttribute("aria-hidden", "true");
  track.innerHTML =
    '<span class="halo-glow-band"><span class="halo-blob-a"></span><span class="halo-blob-b"></span></span>';
  return track;
}

/**
 * Adds the drifting Halo gradient rim ONLY around the top AMI logo pill.
 */
function initHaloBorders() {
  const brand = document.querySelector(".brand");
  if (!brand || brand.parentElement?.classList.contains("halo-shell")) return;

  const shell = document.createElement("span");
  shell.className = "halo-shell halo-brand-shell";
  brand.parentNode.insertBefore(shell, brand);
  shell.appendChild(createHaloTrack());
  shell.appendChild(brand);
}

/**
 * Interactive cursor-tracking lens-blur glow on the top AMI brand pill.
 */
function initLogoLensBlur() {
  const brand = document.querySelector(".brand");
  if (!brand) return;

  brand.addEventListener("pointermove", (e) => {
    const rect = brand.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    brand.style.setProperty("--lx", `${x.toFixed(1)}%`);
    brand.style.setProperty("--ly", `${y.toFixed(1)}%`);
  });

  brand.addEventListener("pointerleave", () => {
    brand.style.setProperty("--lx", "50%");
    brand.style.setProperty("--ly", "50%");
  });
}

/**
 * Glyph-scramble reveal on the top AMI's logo text right after page load,
 * plus typewriter + red cursor effect on hover.
 */
function initLogoScramble() {
  const brand = document.querySelector(".brand");
  const label = brand?.querySelector("span");
  if (!brand || !label) return;

  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  if (reduce) return;

  const finalText = label.textContent.trim();
  const glyphs = "!○≠/■●█‡{:[※<";
  let scrambling = false;
  let hoverTimer = 0;
  let hovered = false;

  const setTyped = (text, showCursor) => {
    label.textContent = text;
    if (showCursor) {
      const cursor = document.createElement("i");
      cursor.className = "brand-cursor";
      cursor.setAttribute("aria-hidden", "true");
      label.appendChild(cursor);
    }
  };

  const runScramble = () => {
    scrambling = true;
    const startWidth = Math.ceil(label.getBoundingClientRect().width);
    if (startWidth > 0) {
      label.style.width = `${startWidth}px`;
      label.style.overflow = "hidden";
    }

    const totalFrames = 16;
    let frame = 0;

    const timer = setInterval(() => {
      frame++;
      const locked = Math.floor((frame / totalFrames) * finalText.length);
      let out = "";

      for (let i = 0; i < finalText.length; i++) {
        if (i < locked || finalText[i] === " ") {
          out += finalText[i];
        } else {
          out += glyphs[Math.floor(Math.random() * glyphs.length)];
        }
      }

      label.textContent = out;

      if (frame >= totalFrames) {
        clearInterval(timer);
        label.textContent = finalText;
        label.style.width = "";
        label.style.overflow = "";
        scrambling = false;
      }
    }, 48);
  };

  const runTypewriterCycle = () => {
    if (!hovered || scrambling) return;
    let len = finalText.length;
    let phase = "delete";

    const step = () => {
      if (!hovered || scrambling) return;

      if (phase === "delete") {
        if (len > 0) {
          len--;
          setTyped(finalText.slice(0, len), true);
          hoverTimer = setTimeout(step, 55);
        } else {
          phase = "pauseEmpty";
          setTyped("", true);
          hoverTimer = setTimeout(step, 180);
        }
      } else if (phase === "pauseEmpty") {
        phase = "type";
        hoverTimer = setTimeout(step, 40);
      } else if (phase === "type") {
        if (len < finalText.length) {
          len++;
          setTyped(finalText.slice(0, len), true);
          hoverTimer = setTimeout(step, 85);
        } else {
          phase = "delete";
          setTyped(finalText, true);
          hoverTimer = setTimeout(step, 1400);
        }
      }
    };

    setTyped(finalText, true);
    hoverTimer = setTimeout(step, 120);
  };

  brand.addEventListener("pointerenter", () => {
    hovered = true;
    if (scrambling) return;
    const baseWidth = Math.ceil(label.getBoundingClientRect().width) + 4;
    label.style.width = `${baseWidth}px`;
    clearTimeout(hoverTimer);
    runTypewriterCycle();
  });

  brand.addEventListener("pointerleave", () => {
    hovered = false;
    clearTimeout(hoverTimer);
    if (!scrambling) {
      label.textContent = finalText;
      label.style.width = "";
    }
  });

  if (document.readyState === "complete") {
    setTimeout(runScramble, 120);
  } else {
    window.addEventListener("load", () => setTimeout(runScramble, 120), { once: true });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  injectLiquidGlassFilter();
  initHaloBorders();
  initLogoLensBlur();
  initLogoScramble();
  updateHeaderCount();
  updateHomeStats();

  // Initialize animated Grainient WebGL2 background if present
  const grainientEl = document.getElementById("grainientBg");
  if (grainientEl && typeof window.initGrainient === "function") {
    window.grainientInstance = window.initGrainient(grainientEl, {
      colors: ["#d1ad6c", "#e4c995", "#f0e8e0", "#c29c5c", "#ab9ac4"],
      angle: 150,
      flow: 0.8,
      silk: 0.4,
      grainAmount: 0.08
    });
  }

  // Initialize walking visitors crowd right above the footer surface
  const crowdCanvas = document.getElementById("crowdCanvas");
  if (crowdCanvas && typeof window.initCrowdCanvas === "function") {
    window.initCrowdCanvas(crowdCanvas);
  }

  // Play the plush synth sound on Home page action buttons (excluding slide arrows/dashes)
  if (document.body.classList.contains("has-hero")) {
    const btnSelector =
      "button:not(.slider-arrow):not(.slider-dash), .btn, .chip-cta, .chip-status";
    let playedOnDown = false;

    document.addEventListener("pointerdown", (e) => {
      const target = e.target.closest(btnSelector);
      if (!target || typeof window.playPlushSound !== "function") return;
      playedOnDown = true;
      window.playPlushSound();
    });

    document.addEventListener("click", (e) => {
      const target = e.target.closest(btnSelector);
      if (!target || typeof window.playPlushSound !== "function") return;

      if (!playedOnDown) {
        window.playPlushSound();
      }
      playedOnDown = false;

      // Give link buttons 120ms so the plush sound finishes before navigating away
      if (
        target.tagName === "A" &&
        target.getAttribute("href") &&
        !target.target &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey
      ) {
        e.preventDefault();
        const href = target.href;
        setTimeout(() => {
          window.location.href = href;
        }, 120);
      }
    });
  }

  // Add subtle scrolled state to the floating header
  const header = document.querySelector(".site-header");
  if (header) {
    const onScroll = () => {
      header.classList.toggle("scrolled", window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }
});
