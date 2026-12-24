/* ==========================================
   WELCOME CANVAS (welcome-canvas.js)
   ==========================================
   One decorative canvas behind the Welcome copy:
   1. Three parallax layers of drifting dust motes.
   2. A warm spotlight with hairline crosshairs and live coordinates.
   3. Constellation lines between motes lit by the spotlight.

   It never receives pointer events, pauses off-screen, stays static
   under prefers-reduced-motion, and keeps only the drifting dust on
   touch devices (where there is no hover pointer).
*/
(function () {
  'use strict';

  const canvas = document.getElementById('hero-canvas');
  const hero = document.getElementById('welcome');
  if (!canvas || !hero) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  const SPOTLIGHT = 220;
  const palette = { cream: '#f3ece4', accent: '#d97a54' };

  function readPalette() {
    const styles = getComputedStyle(document.documentElement);
    palette.cream = styles.getPropertyValue('--text-muted').trim() || palette.cream;
    palette.accent = styles.getPropertyValue('--accent-marigold').trim() || palette.accent;
  }

  let width = 0;
  let height = 0;
  let motes = [];
  let running = false;
  let visible = true;
  let frame = null;
  let lastTime = 0;

  const pointer = { x: 0, y: 0, sx: 0, sy: 0, active: false };

  function createMotes() {
    const layers = [
      { count: 34, rMin: 0.5, rMax: 1.0, alpha: 0.4, parallax: 9, dir: 1 },
      { count: 22, rMin: 0.8, rMax: 1.6, alpha: 0.5, parallax: 16, dir: -1 },
      { count: 12, rMin: 1.2, rMax: 2.1, alpha: 0.6, parallax: 26, dir: 1 }
    ];

    motes = [];
    layers.forEach((layer, index) => {
      for (let i = 0; i < layer.count; i++) {
        motes.push({
          x: Math.random(),
          y: Math.random(),
          vx: (Math.random() - 0.5) * 0.004,
          vy: -0.0015 - Math.random() * 0.0035,
          r: layer.rMin + Math.random() * (layer.rMax - layer.rMin),
          alpha: layer.alpha * (0.45 + Math.random() * 0.55),
          tint: Math.random() < 0.16 ? 'accent' : 'cream',
          parallax: layer.parallax,
          dir: layer.dir,
          phase: Math.random() * Math.PI * 2,
          kind: 'dot',
          glow: 0,
          px: 0,
          py: 0
        });
      }
    });

    // Mix in a handful of ultra-thin + marks and two crisp hollow rings.
    [7, 19, 31, 42, 55, 61].forEach((index) => {
      if (motes[index]) motes[index].kind = 'plus';
    });
    [57, 64].forEach((index) => {
      if (motes[index]) motes[index].kind = 'ring';
    });
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = hero.clientWidth;
    height = hero.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSpotlight() {
    if (!pointer.active || !finePointer) return;

    const glow = ctx.createRadialGradient(pointer.sx, pointer.sy, 0, pointer.sx, pointer.sy, 240);
    glow.addColorStop(0, palette.accent);
    glow.addColorStop(0.55, palette.cream);
    glow.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;

    // Hairline X/Y crosshairs.
    const cx = Math.round(pointer.sx) + 0.5;
    const cy = Math.round(pointer.sy) + 0.5;
    ctx.strokeStyle = palette.cream;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Live coordinates next to the pointer.
    ctx.font = '10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = palette.cream;
    ctx.globalAlpha = 0.55;
    const label = 'X ' + String(Math.round(pointer.sx)).padStart(4, '0') +
      '  Y ' + String(Math.round(pointer.sy)).padStart(4, '0');
    ctx.fillText(label, Math.min(pointer.sx + 16, width - 96), Math.max(pointer.sy - 14, 16));
    ctx.globalAlpha = 1;
  }

  function drawDust(time, dt) {
    const nx = pointer.active ? pointer.sx / width - 0.5 : 0;
    const ny = pointer.active ? pointer.sy / height - 0.5 : 0;
    const ease = reduceMotion ? 1 : 1 - Math.exp(-dt * 5);

    for (const mote of motes) {
      if (!reduceMotion) {
        mote.x += mote.vx * dt * 8;
        mote.y += mote.vy * dt * 8;
        if (mote.x < -0.03) mote.x = 1.03;
        if (mote.x > 1.03) mote.x = -0.03;
        if (mote.y < -0.03) mote.y = 1.03;
        if (mote.y > 1.03) mote.y = -0.03;
      }

      mote.px = mote.x * width + nx * mote.parallax * mote.dir +
        Math.sin(time * 0.0002 + mote.phase) * 4;
      mote.py = mote.y * height + ny * mote.parallax * mote.dir * 0.6;

      const dx = mote.px - pointer.sx;
      const dy = mote.py - pointer.sy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const target = pointer.active && dist < SPOTLIGHT ? 1 - dist / SPOTLIGHT : 0;
      mote.glow += (target - mote.glow) * ease;

      const alpha = Math.min(1, mote.alpha * (0.75 + mote.glow * 1.5));
      ctx.globalAlpha = alpha;

      if (mote.kind === 'ring') {
        // Crisp hollow terracotta ring, 1px stroke.
        ctx.beginPath();
        ctx.arc(mote.px, mote.py, mote.r * 3.2 + mote.glow * 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (mote.kind === 'plus') {
        // Ultra-thin + crosshair.
        const arm = 3 + mote.glow * 2;
        ctx.beginPath();
        ctx.moveTo(mote.px - arm, mote.py);
        ctx.lineTo(mote.px + arm, mote.py);
        ctx.moveTo(mote.px, mote.py - arm);
        ctx.lineTo(mote.px, mote.py + arm);
        ctx.strokeStyle = palette.cream;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(mote.px, mote.py, mote.r + mote.glow * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = palette[mote.tint];
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawConstellation() {
    if (!pointer.active) return;

    const lit = motes.filter((mote) => mote.glow > 0.12);
    ctx.lineWidth = 0.6;

    for (let i = 0; i < lit.length; i++) {
      const a = lit[i];
      const toCursor = Math.hypot(a.px - pointer.sx, a.py - pointer.sy);
      if (toCursor < SPOTLIGHT) {
        const alpha = 0.32 * a.glow * (1 - toCursor / SPOTLIGHT);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = palette.accent;
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(pointer.sx, pointer.sy);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      for (let j = i + 1; j < lit.length; j++) {
        const b = lit[j];
        const d = Math.hypot(a.px - b.px, a.py - b.py);
        if (d < 120) {
          const alpha = 0.28 * Math.min(a.glow, b.glow) * (1 - d / 120);
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = palette.accent;
          ctx.beginPath();
          ctx.moveTo(a.px, a.py);
          ctx.lineTo(b.px, b.py);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  function render(now) {
    const dt = Math.min((now - lastTime) / 1000 || 0, 0.05);
    lastTime = now;

    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 10));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 10));

    ctx.clearRect(0, 0, width, height);
    drawSpotlight();
    drawDust(now, dt);
    drawConstellation();

    if (running) frame = window.requestAnimationFrame(render);
  }

  function start() {
    if (running || reduceMotion) return;
    running = true;
    lastTime = performance.now();
    frame = window.requestAnimationFrame(render);
  }
  function stop() {
    running = false;
    if (frame) window.cancelAnimationFrame(frame);
    frame = null;
  }

  window.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    if (!pointer.active) {
      pointer.active = true;
      pointer.sx = pointer.x;
      pointer.sy = pointer.y;
    }
  }, { passive: true });
  hero.addEventListener('mouseleave', () => { pointer.active = false; });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 150);
  });

  readPalette();
  document.addEventListener('diarythemechange', readPalette);
  resize();
  createMotes();

  if (reduceMotion) {
    // A single still frame: drifting dust, no cursor effects.
    drawDust(0, 0);
    return;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (visible) start();
  });

  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && !document.hidden) start();
    else stop();
  }, { threshold: 0.02 });
  observer.observe(hero);
})();
