/* ==========================================================================
   Personal site — shared interactions
   Every module checks for its own elements, so one file serves all pages.
   ========================================================================== */
(() => {
  "use strict";

  const CONFIG = window.SITE_CONFIG || { links: {} };
  const LINKS = CONFIG.links || {};
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Toast ---------- */
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add("is-on"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2600);
  }

  /* ---------- Config-driven links ---------- */
  // A link with nothing to point at is hidden, never shown as "coming soon".
  const hide = (a) => { a.hidden = true; };

  $$("[data-link]").forEach((a) => {
    const url = LINKS[a.dataset.link];
    if (!url) return hide(a);
    a.href = url + (a.dataset.hash || "");
    if (/^https?:\/\//.test(url)) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    if (a.dataset.link === "resume") a.setAttribute("download", "");
  });

  $$("[data-email]").forEach((a) => {
    if (!CONFIG.email) return hide(a);
    a.href = "mailto:" + CONFIG.email;
    if (a.dataset.email === "text") a.textContent = CONFIG.email;
  });

  // If the résumé PDF hasn't been added yet, say so instead of a 404 page.
  if (LINKS.resume && location.protocol.startsWith("http")) {
    fetch(LINKS.resume, { method: "HEAD" })
      .then((r) => {
        if (!r.ok) $$('[data-link="resume"]').forEach(hide);
      })
      .catch(() => {});
  }

  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ---------- Navigation ---------- */
  const nav = $(".nav");
  if (nav) {
    const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const toggle = $(".nav__toggle");
    const close = () => {
      document.body.classList.remove("nav-open");
      toggle && toggle.setAttribute("aria-expanded", "false");
    };
    toggle && toggle.addEventListener("click", () => {
      const open = document.body.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    $$(".nav__links a").forEach((a) => a.addEventListener("click", close));
    document.addEventListener("keydown", (e) => e.key === "Escape" && close());

    // Highlight the link for the section in the middle of the screen (none over the hero)
    const links = $$('.nav__links a[href^="#"]');
    const ids = links.map((a) => a.getAttribute("href").slice(1));
    if ("IntersectionObserver" in window && ids.length) {
      const inView = new Set();
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => (en.isIntersecting ? inView.add(en.target.id) : inView.delete(en.target.id)));
          links.forEach((l, i) => l.classList.toggle("is-active", inView.has(ids[i])));
        },
        { rootMargin: "-45% 0px -50% 0px" }
      );
      ids.forEach((id) => {
        const s = document.getElementById(id);
        s && io.observe(s);
      });
    }
  }

  /* ---------- Page zones: background and accent follow the section you are reading ---------- */
  const zones = $$("[data-zone]").filter((el) => el !== document.body);
  if (zones.length && "IntersectionObserver" in window) {
    const zio = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) document.body.dataset.zone = en.target.dataset.zone;
      }),
      { rootMargin: "-50% 0px -50% 0px" }
    );
    zones.forEach((z) => zio.observe(z));
  }

  /* ---------- One-off "in view" flag (e.g. the letterbox bars on the films) ---------- */
  $$("[data-inview]").forEach((el) => {
    if (reduceMotion || !("IntersectionObserver" in window)) return el.classList.add("is-in");
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) { el.classList.add("is-in"); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(el);
  });

  /* ---------- Split headings into words ---------- */
  $$("[data-split]").forEach((el) => {
    let i = 0;
    const wrap = (node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(" "));
          const w = document.createElement("span");
          const inner = document.createElement("span");
          w.className = "w";
          inner.textContent = part;
          inner.style.setProperty("--i", i++);
          w.appendChild(inner);
          frag.appendChild(w);
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1 && node.tagName !== "BR") {
        Array.from(node.childNodes).forEach(wrap);
      }
    };
    Array.from(el.childNodes).forEach(wrap);
    el.classList.add("split");
  });

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$(".reveal, [data-split]").filter((el) => !el.closest("[data-hold]"));
  const revealObserver =
    !reduceMotion && "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => entries.forEach((en) => {
            if (!en.isIntersecting) return;
            en.target.classList.add("is-in");
            revealObserver.unobserve(en.target);
          }),
          { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
        )
      : null;
  revealEls.forEach((el) => (revealObserver ? revealObserver.observe(el) : el.classList.add("is-in")));

  function releaseHeld() {
    $$("[data-hold]").forEach((holder) => {
      holder.removeAttribute("data-hold");
      $$(".reveal, [data-split]", holder).forEach((el) => el.classList.add("is-in"));
    });
  }

  /* ---------- Landing intro (plays once per visit) ---------- */
  const intro = $("[data-intro]");
  if (intro) {
    let seen = false;
    try { seen = sessionStorage.getItem("introSeen") === "1"; } catch (_) {}
    const finish = () => {
      if (document.body.classList.contains("is-ready")) return;
      document.body.classList.add("is-ready");
      intro.classList.add("is-done");
      releaseHeld();
      setTimeout(() => intro.remove(), 1400);
      try { sessionStorage.setItem("introSeen", "1"); } catch (_) {}
    };
    if (seen || reduceMotion) {
      intro.remove();
      document.body.classList.add("is-ready", "no-intro");
      releaseHeld();
    } else {
      requestAnimationFrame(() => intro.classList.add("is-playing"));
      const t = setTimeout(finish, 3000);
      intro.addEventListener("click", () => { clearTimeout(t); finish(); });
      document.addEventListener("keydown", () => { clearTimeout(t); finish(); }, { once: true });
    }
  } else {
    document.body.classList.add("is-ready");
    releaseHeld();
  }

  /* ---------- Running timecode (rewinds when you scroll up) ---------- */
  const tcEls = $$("[data-timecode]");
  if (tcEls.length) {
    const reversible = document.body.hasAttribute("data-tc-rewind");
    let frames = 0, dir = 1, last = performance.now(), acc = 0, lastY = window.scrollY, settle, lastText = "";
    if (reversible) {
      window.addEventListener("scroll", () => {
        const y = window.scrollY;
        if (y < lastY - 1) dir = -1;
        else if (y > lastY + 1) dir = 1;
        lastY = y;
        clearTimeout(settle);
        settle = setTimeout(() => (dir = 1), 700);
      }, { passive: true });
    }
    const pad = (n) => String(n).padStart(2, "0");
    const render = () => {
      const f = Math.max(0, frames);
      const text = `${pad(Math.floor(f / 86400))}:${pad(Math.floor(f / 1440) % 60)}:${pad(Math.floor(f / 24) % 60)}:${pad(f % 24)}`;
      if (text === lastText) return;
      lastText = text;
      tcEls.forEach((el) => {
        el.textContent = text;
        el.classList.toggle("is-reverse", dir < 0);
      });
    };
    const tick = (now) => {
      acc += now - last;
      last = now;
      const step = 1000 / 24;
      while (acc >= step) {
        frames += dir < 0 ? -4 : 1;
        acc -= step;
      }
      if (frames < 0) frames = 0;
      render();
      requestAnimationFrame(tick);
    };
    if (reduceMotion) render();
    else requestAnimationFrame(tick);
  }

  /* ---------- Scroll-scrubbed text (words light up) ---------- */
  $$("[data-scrub]").forEach((el) => {
    const words = [];
    const wrap = (node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(" "));
          const s = document.createElement("span");
          s.className = "sw";
          s.textContent = part;
          words.push(s);
          frag.appendChild(s);
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1) {
        Array.from(node.childNodes).forEach(wrap);
      }
    };
    Array.from(el.childNodes).forEach(wrap);
    if (reduceMotion) return words.forEach((w) => w.classList.add("is-lit"));
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.2), 0, 1);
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("is-lit", i < n));
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  });

  /* ---------- Scroll progress for a section (timeline line) ---------- */
  $$("[data-progress]").forEach((el) => {
    const target = el.closest("[data-progress-scope]") || el.parentElement;
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = target.getBoundingClientRect();
      const vh = window.innerHeight;
      el.style.setProperty("--p", clamp((vh * 0.6 - r.top) / r.height, 0, 1).toFixed(4));
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  });

  /* ---------- Spotlight cards (glow follows the cursor) ---------- */
  $$("[data-spotlight]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  /* ---------- Terminal typing ---------- */
  $$("[data-terminal]").forEach((term) => {
    const lines = $$(".t-line", term).map((p) => ({ cmd: p.dataset.cmd, out: p.innerHTML }));
    const minH = term.offsetHeight;
    term.style.minHeight = minH + "px";
    term.innerHTML = "";
    const prompt = '<span class="t-prompt">~ $</span> ';
    const add = (cls, html) => {
      const d = document.createElement("div");
      d.className = cls;
      d.innerHTML = html;
      term.appendChild(d);
      return d;
    };
    const run = async () => {
      await wait(reduceMotion ? 0 : 500);
      for (const l of lines) {
        const row = add("t-row", prompt + '<span class="t-cmd"></span><span class="t-caret"></span>');
        const cmd = $(".t-cmd", row);
        for (const ch of l.cmd) {
          cmd.textContent += ch;
          if (!reduceMotion) await wait(34 + Math.random() * 55);
        }
        if (!reduceMotion) await wait(240);
        $(".t-caret", row).remove();
        add("t-out", l.out);
        if (!reduceMotion) await wait(380);
      }
      add("t-row", prompt + '<span class="t-caret"></span>');
    };
    if (!("IntersectionObserver" in window)) return run();
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) { io.disconnect(); run(); }
    }, { threshold: 0.3 });
    io.observe(term);
  });

  /* ---------- Canvas helper: size, DPR, pause offscreen ---------- */
  function animateCanvas(canvas, setup) {
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, visible = true, raf = 0;
    const state = {};
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      setup.resize && setup.resize(ctx, w, h, state);
    };
    const frame = (t) => {
      raf = 0;
      if (!visible) return;
      setup.draw(ctx, w, h, t, state);
      if (!reduceMotion) raf = requestAnimationFrame(frame);
    };
    resize();
    new ResizeObserver(() => { resize(); if (reduceMotion) setup.draw(ctx, w, h, 0, state); }).observe(canvas);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible && !raf) raf = requestAnimationFrame(frame);
      }).observe(canvas);
    }
    raf = requestAnimationFrame(frame);
    return state;
  }

  /* ---------- Signal grid (engineering) ---------- */
  $$("[data-grid-canvas]").forEach((canvas) => {
    const rgb = canvas.dataset.rgb || "122,176,255";
    const spacing = Number(canvas.dataset.spacing || 26);
    const mouse = { x: -9999, y: -9999 };
    const host = canvas.parentElement;
    host.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    host.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
    animateCanvas(canvas, {
      resize(ctx, w, h, s) { s.pulses = []; },
      draw(ctx, w, h, t, s) {
        ctx.clearRect(0, 0, w, h);
        const cols = Math.ceil(w / spacing) + 1;
        const rows = Math.ceil(h / spacing) + 1;
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) {
            const x = i * spacing, y = j * spacing;
            const wave = (Math.sin(x * 0.011 + t * 0.0006) + Math.sin(y * 0.016 - t * 0.0005)) * 0.25 + 0.5;
            const d = Math.hypot(x - mouse.x, y - mouse.y);
            const glow = Math.max(0, 1 - d / 170);
            const a = 0.05 + wave * 0.12 + glow * 0.75;
            const size = 1.2 + glow * 1.6;
            ctx.fillStyle = `rgba(${rgb},${a.toFixed(3)})`;
            ctx.fillRect(x - size / 2, y - size / 2, size, size);
          }
        }
        // Travelling signal pulses along the grid lines
        if (!reduceMotion && s.pulses.length < 7 && Math.random() < 0.035) {
          const horiz = Math.random() < 0.6;
          s.pulses.push({
            horiz,
            line: Math.floor(Math.random() * (horiz ? rows : cols)) * spacing,
            pos: -120,
            speed: 1.6 + Math.random() * 2.6,
            len: 80 + Math.random() * 140,
          });
        }
        s.pulses = s.pulses.filter((p) => p.pos < (p.horiz ? w : h) + p.len);
        s.pulses.forEach((p) => {
          p.pos += p.speed;
          const g = p.horiz
            ? ctx.createLinearGradient(p.pos - p.len, 0, p.pos, 0)
            : ctx.createLinearGradient(0, p.pos - p.len, 0, p.pos);
          g.addColorStop(0, `rgba(${rgb},0)`);
          g.addColorStop(1, `rgba(${rgb},.55)`);
          ctx.strokeStyle = g;
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (p.horiz) { ctx.moveTo(p.pos - p.len, p.line); ctx.lineTo(p.pos, p.line); }
          else { ctx.moveTo(p.line, p.pos - p.len); ctx.lineTo(p.line, p.pos); }
          ctx.stroke();
          ctx.fillStyle = `rgba(${rgb},.9)`;
          if (p.horiz) ctx.fillRect(p.pos - 1.5, p.line - 1.5, 3, 3);
          else ctx.fillRect(p.line - 1.5, p.pos - 1.5, 3, 3);
        });
      },
    });
  });

  /* ---------- Projector beam + floating dust (film) ---------- */
  $$("[data-dust]").forEach((canvas) => {
    const rgb = canvas.dataset.rgb || "255,214,160";
    const bx = Number(canvas.dataset.beamX || 0.15);
    const angle = (Number(canvas.dataset.beamAngle || 62) * Math.PI) / 180;
    const spread = (Number(canvas.dataset.beamSpread || 15) * Math.PI) / 180;
    const strength = Number(canvas.dataset.beamStrength || 1);
    animateCanvas(canvas, {
      resize(ctx, w, h, s) {
        s.ox = w * bx;
        s.oy = -h * 0.12;
        s.dx = Math.cos(angle);
        s.dy = Math.sin(angle);
        const count = Math.min(170, Math.round((w * h) / 8500));
        s.p = Array.from({ length: count }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.4 + Math.random() * 1.6,
          vx: (Math.random() - 0.5) * 0.18,
          vy: (Math.random() - 0.5) * 0.12 - 0.04,
          a: 0.25 + Math.random() * 0.75,
          ph: Math.random() * Math.PI * 2,
        }));
        // Pre-render the soft beam once
        const off = document.createElement("canvas");
        off.width = Math.max(1, Math.round(w));
        off.height = Math.max(1, Math.round(h));
        const o = off.getContext("2d");
        const far = Math.hypot(w, h) * 1.4;
        const a1 = angle - spread, a2 = angle + spread;
        const grad = o.createLinearGradient(s.ox, s.oy, s.ox + s.dx * far * 0.75, s.oy + s.dy * far * 0.75);
        grad.addColorStop(0, `rgba(${rgb},${0.24 * strength})`);
        grad.addColorStop(0.45, `rgba(${rgb},${0.08 * strength})`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        o.filter = "blur(24px)";
        o.fillStyle = grad;
        o.beginPath();
        o.moveTo(s.ox, s.oy);
        o.lineTo(s.ox + Math.cos(a1) * far, s.oy + Math.sin(a1) * far);
        o.lineTo(s.ox + Math.cos(a2) * far, s.oy + Math.sin(a2) * far);
        o.closePath();
        o.fill();
        s.beam = off;
        s.flicker = 1;
      },
      draw(ctx, w, h, t, s) {
        ctx.clearRect(0, 0, w, h);
        if (Math.random() < 0.08) s.flicker = 0.82 + Math.random() * 0.18;
        ctx.globalAlpha = s.flicker;
        ctx.drawImage(s.beam, 0, 0, w, h);
        ctx.globalAlpha = 1;
        const tanS = Math.tan(spread);
        s.p.forEach((p) => {
          p.x += p.vx + Math.sin(t * 0.0003 + p.ph) * 0.05;
          p.y += p.vy;
          if (p.x < -5) p.x = w + 5;
          if (p.x > w + 5) p.x = -5;
          if (p.y < -5) p.y = h + 5;
          if (p.y > h + 5) p.y = -5;
          const vx = p.x - s.ox, vy = p.y - s.oy;
          const along = vx * s.dx + vy * s.dy;
          const perp = Math.abs(vx * s.dy - vy * s.dx);
          const inBeam = along > 0 ? Math.max(0, 1 - perp / (along * tanS + 1)) : 0;
          const tw = 0.6 + Math.sin(t * 0.002 + p.ph) * 0.4;
          const alpha = p.a * tw * (0.12 + inBeam * 0.95);
          ctx.fillStyle = `rgba(${rgb},${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 + inBeam * 0.6), 0, Math.PI * 2);
          ctx.fill();
        });
      },
    });
  });

  /* ---------- Illustrative market pulse (Caliper Quant) ---------- */
  $$("[data-market-chart]").forEach((canvas) => {
    const rgb = canvas.dataset.rgb || "134,239,172";
    const N = 90;
    let v = 50;
    const next = () => {
      v += (Math.random() - 0.48) * 5 + (50 - v) * 0.02;
      return clamp(v, 8, 92);
    };
    const data = Array.from({ length: N }, next);
    let lastPush = 0, offset = 0, lo = null, hi = null;
    const STEP_MS = 140;
    animateCanvas(canvas, {
      draw(ctx, w, h, t) {
        if (!lastPush) lastPush = t;
        while (t - lastPush > STEP_MS) {
          data.push(next());
          data.shift();
          lastPush += STEP_MS;
        }
        offset = reduceMotion ? 0 : (t - lastPush) / STEP_MS;
        ctx.clearRect(0, 0, w, h);
        const padY = h * 0.14;
        const dx = w / (N - 3);
        const X = (i) => (i - offset) * dx;
        // Auto-scale to the visible range, eased so the chart breathes instead of jumping
        const tLo = Math.min(...data) - 3, tHi = Math.max(...data) + 3;
        lo = lo === null ? tLo : lo + (tLo - lo) * 0.05;
        hi = hi === null ? tHi : hi + (tHi - hi) * 0.05;
        const Y = (val) => h - padY - ((val - lo) / Math.max(1, hi - lo)) * (h - padY * 2);

        // horizontal guides
        ctx.strokeStyle = "rgba(255,255,255,.06)";
        ctx.lineWidth = 1;
        for (let g = 1; g < 5; g++) {
          const y = (h / 5) * g;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }

        // area
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, `rgba(${rgb},.28)`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        ctx.beginPath();
        data.forEach((val, i) => (i ? ctx.lineTo(X(i), Y(val)) : ctx.moveTo(X(i), Y(val))));
        ctx.lineTo(X(N - 1), h);
        ctx.lineTo(X(0), h);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // moving average
        ctx.beginPath();
        data.forEach((_, i) => {
          const from = Math.max(0, i - 10);
          const slice = data.slice(from, i + 1);
          const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
          i ? ctx.lineTo(X(i), Y(avg)) : ctx.moveTo(X(i), Y(avg));
        });
        ctx.strokeStyle = "rgba(255,255,255,.35)";
        ctx.setLineDash([3, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // price line
        ctx.beginPath();
        data.forEach((val, i) => (i ? ctx.lineTo(X(i), Y(val)) : ctx.moveTo(X(i), Y(val))));
        ctx.strokeStyle = `rgba(${rgb},.95)`;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // live head
        const hx = X(N - 1), hy = Y(data[N - 1]);
        const pulse = (Math.sin(t * 0.006) + 1) / 2;
        ctx.fillStyle = `rgba(${rgb},${0.18 + pulse * 0.2})`;
        ctx.beginPath(); ctx.arc(hx, hy, 6 + pulse * 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgb(${rgb})`;
        ctx.beginPath(); ctx.arc(hx, hy, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(${rgb},.35)`;
        ctx.setLineDash([2, 4]);
        ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(w, hy); ctx.stroke();
        ctx.setLineDash([]);
      },
    });
  });

  /* ---------- YouTube player (loads only when clicked) ---------- */
  $$("[data-youtube]").forEach((frame) => {
    const id = CONFIG.youtubeFeaturedVideoId;
    if (id) {
      // Poster, title and runtime before it plays
      frame.classList.add("player--poster");
      const still = CONFIG.youtubeFeaturedStill ? `maxres${CONFIG.youtubeFeaturedStill}` : "maxresdefault";
      frame.style.backgroundImage = `url("https://i.ytimg.com/vi/${encodeURIComponent(id)}/${still}.jpg")`;
      const label = $("[data-featured-label]", frame);
      const tc = $("[data-featured-tc]", frame);
      if (label && CONFIG.youtubeFeaturedTitle) label.innerHTML = `Featured film &nbsp;·&nbsp; ${CONFIG.youtubeFeaturedTitle}`;
      if (tc && CONFIG.youtubeFeaturedRuntime) tc.textContent = `00:00 / ${CONFIG.youtubeFeaturedRuntime}`;
      if (CONFIG.youtubeFeaturedTitle) frame.setAttribute("aria-label", `Play ${CONFIG.youtubeFeaturedTitle}`);
    }
    frame.addEventListener("click", () => {
      if (id) {
        const iframe = document.createElement("iframe");
        iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
        iframe.title = "Featured film";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        frame.innerHTML = "";
        frame.appendChild(iframe);
        frame.classList.add("is-playing");
      } else if (LINKS.youtube) {
        window.open(LINKS.youtube, "_blank", "noopener");
      } else {
        toast("First film drops soon on YouTube");
      }
    });
  });
})();
