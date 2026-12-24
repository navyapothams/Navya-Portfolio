/* ==========================================
   LEARNING PAGE INTERACTIONS (learning.js)
   ==========================================
   1. Floating 3D charm (Three.js): spin by dragging, colours follow the mood.
   2. Mouse-follow 3D tilt + glare on the flip cards.
   3. "Flip All Cards" toggle.
*/
(function () {
  'use strict';

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------
     1. FLOATING 3D GEM
     ------------------------------------------ */
  function setupGem() {
    const canvas = $('#gem-canvas');
    const host = $('#learning');
    if (!canvas || !host || typeof THREE === 'undefined') return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch (error) {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(120, 120, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 20);
    camera.position.set(0, 0, 5.4);

    const group = new THREE.Group();
    scene.add(group);

    const coreMaterial = new THREE.MeshStandardMaterial({
      color: 0x7a1e52, flatShading: true, metalness: 0.35, roughness: 0.3,
      emissive: 0x7a1e52, emissiveIntensity: 0.12
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 0), coreMaterial);
    group.add(core);

    const ringMaterial = new THREE.MeshStandardMaterial({
      color: 0xe8a838, metalness: 0.55, roughness: 0.28,
      emissive: 0xe8a838, emissiveIntensity: 0.08
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.055, 12, 72), ringMaterial);
    ring.rotation.set(Math.PI / 2.3, 0.3, 0);
    group.add(ring);

    scene.add(new THREE.HemisphereLight(0xf3ece4, 0x2d1a2e, 1.8));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 4, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xd97a54, 1.8);
    rim.position.set(-4, -2, 3);
    scene.add(rim);

    function applyColors() {
      const styles = getComputedStyle(host);
      const coreColor = styles.getPropertyValue('--gem-core').trim() || '#7A1E52';
      const ringColor = styles.getPropertyValue('--gem-ring').trim() || '#E8A838';
      const glowColor = styles.getPropertyValue('--gem-glow').trim() || '#DCE6D5';

      coreMaterial.color.set(coreColor);
      coreMaterial.emissive.set(coreColor);
      ringMaterial.color.set(ringColor);
      ringMaterial.emissive.set(glowColor);
    }
    applyColors();
    document.addEventListener('diarythemechange', applyColors);

    let rotX = 0.35;
    let rotY = 0.4;
    let velX = 0;
    let velY = 0.006;
    const idleSpin = 0.006;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let frame = null;
    let last = performance.now();

    function render() {
      group.rotation.set(rotX, rotY, 0);
      group.position.y = Math.sin(performance.now() * 0.0012) * 0.1;
      renderer.render(scene, camera);
    }

    function animate(now) {
      frame = window.requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (!dragging) {
        velY += (idleSpin - velY) * Math.min(1, dt * 2);
        velX *= Math.max(0, 1 - dt * 2);
        rotY += velY * dt * 60;
        rotX += velX * dt * 60;
        rotX += (0.35 - rotX) * dt * 0.4;
      }

      group.rotation.set(rotX, rotY, 0);
      group.position.y = Math.sin(now * 0.0012) * 0.1;
      renderer.render(scene, camera);
    }

    canvas.addEventListener('pointerdown', (event) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* cancelled pointer */ }
      event.preventDefault();
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      rotY += dx * 0.012;
      rotX += dy * 0.012;
      velY = dx * 0.004;
      velX = dy * 0.004;
      if (reduceMotion) render();
    });
    ['pointerup', 'pointercancel'].forEach((type) => {
      canvas.addEventListener(type, (event) => {
        dragging = false;
        try { canvas.releasePointerCapture(event.pointerId); } catch (error) { /* already released */ }
      });
    });

    if (reduceMotion) {
      render();
      return;
    }

    frame = window.requestAnimationFrame(animate);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (frame) window.cancelAnimationFrame(frame);
        frame = null;
      } else if (!frame) {
        last = performance.now();
        frame = window.requestAnimationFrame(animate);
      }
    });
  }

  /* ------------------------------------------
     2. MOUSE-FOLLOW TILT + GLARE
     ------------------------------------------ */
  function setupTilt() {
    if (reduceMotion || !window.matchMedia('(pointer: fine)').matches) return;

    $$('.flip-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        card.style.setProperty('--ry', ((px - 0.5) * 10).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - py) * 10).toFixed(2) + 'deg');
        card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--rx', '0deg');
      });
    });
  }

  /* ------------------------------------------
     3. FLIP ALL
     ------------------------------------------ */
  function setupFlipAll() {
    const button = $('#flip-all');
    if (!button) return;
    const label = $('.lab-flip-all__label', button);
    const cards = $$('.flip-card');

    function sync() {
      const allFlipped = cards.length > 0 && cards.every((card) => card.classList.contains('is-flipped'));
      button.setAttribute('aria-pressed', String(allFlipped));
      if (label) label.textContent = allFlipped ? 'Reset Cards' : 'Flip All Cards';
    }

    button.addEventListener('click', () => {
      const shouldFlip = !cards.every((card) => card.classList.contains('is-flipped'));
      cards.forEach((card) => {
        if (card.classList.contains('is-flipped') !== shouldFlip) card.click();
      });
      sync();
    });
    cards.forEach((card) => card.addEventListener('click', sync));
  }

  setupGem();
  setupTilt();
  setupFlipAll();
})();
