(function () {
  'use strict';

  /* ==========================================
     3D SCULPTURE BACKGROUND (sculpture.js)
     ==========================================
     "Soft dimensional objects - fluid sculpture".

     This is a decorative layer behind the Welcome content:
     - It never receives pointer events (see .hero__canvas in CSS).
     - If WebGL or this module fails, the aubergine CSS background remains.
     - prefers-reduced-motion gets a single still frame.
     - Small / touch screens get fewer forms and a lower pixel ratio.

     The scene is built from shared geometries and materials to keep
     draw calls and memory low. Rendering pauses when the section is
     off-screen or the tab is hidden.
  */

  const canvas = document.getElementById('hero-canvas');
  const hero = document.getElementById('home');

  if (canvas && hero) {
    try {
      init(canvas, hero);
    } catch (error) {
      // WebGL unavailable or context creation failed: CSS background stays.
      canvas.remove();
    }
  }

  function init(canvas, hero) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSmall = window.matchMedia('(max-width: 720px)').matches ||
      window.matchMedia('(pointer: coarse)').matches;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSmall,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall ? 1 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x38243d, 0.045);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 0, 10);

    /* ----------------------------------------
       REFLECTIONS: a tiny gradient canvas is
       enough for soft frosted-glass highlights.
       ---------------------------------------- */
    function createEnvironment() {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d');
      const gradient = ctx.createLinearGradient(0, 0, 0, 64);
      gradient.addColorStop(0, '#8999A1');
      gradient.addColorStop(0.4, '#49334E');
      gradient.addColorStop(0.75, '#38243D');
      gradient.addColorStop(1, '#B96F4B');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 64);

      const texture = new THREE.CanvasTexture(c);
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.colorSpace = THREE.SRGBColorSpace;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromEquirectangular(texture).texture;
      texture.dispose();
      pmrem.dispose();
      return env;
    }
    scene.environment = createEnvironment();

    /* ----------------------------------------
       LIGHTS
       ---------------------------------------- */
    scene.add(new THREE.HemisphereLight(0xcdbb9b, 0x38243d, 2.6));

    const keyLight = new THREE.DirectionalLight(0xf0e9e1, 3.0);
    keyLight.position.set(-5, 6, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xb96f4b, 2.4);
    rimLight.position.set(6, -3, 4);
    scene.add(rimLight);

    const coolLight = new THREE.DirectionalLight(0x8999a1, 1.4);
    coolLight.position.set(2, 4, -6);
    scene.add(coolLight);

    /* ----------------------------------------
       GEOMETRY HELPERS
       ---------------------------------------- */

    // A flat ribbon swept along a 3D curve, with twist and tapered width.
    function createRibbonGeometry(points, width, twist, segments = 160) {
      const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
      const frames = curve.computeFrenetFrames(segments, false);
      const positions = [];
      const uvs = [];
      const indices = [];
      const normal = new THREE.Vector3();
      const binormal = new THREE.Vector3();
      const point = new THREE.Vector3();

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        curve.getPointAt(t, point);
        normal.copy(frames.normals[i]);
        binormal.copy(frames.binormals[i]);

        // Taper to zero at the ends so the ribbon melts into the fog.
        const taper = Math.sin(t * Math.PI);
        const half = width * (0.25 + 0.75 * taper);
        const angle = twist * t;
        const dirX = normal.x * Math.cos(angle) + binormal.x * Math.sin(angle);
        const dirY = normal.y * Math.cos(angle) + binormal.y * Math.sin(angle);
        const dirZ = normal.z * Math.cos(angle) + binormal.z * Math.sin(angle);

        positions.push(point.x - dirX * half, point.y - dirY * half, point.z - dirZ * half);
        positions.push(point.x + dirX * half, point.y + dirY * half, point.z + dirZ * half);
        uvs.push(0, t, 1, t);

        if (i < segments) {
          const a = i * 2;
          indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      return geometry;
    }

    // An organic, softly dimpled form. Baked once (no per-frame geometry work).
    function createBlobGeometry(radius, detail, seed) {
      const geometry = new THREE.IcosahedronGeometry(radius, detail);
      const position = geometry.attributes.position;
      const v = new THREE.Vector3();

      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i);
        const n =
          Math.sin(v.x * 2.1 + seed) *
          Math.cos(v.y * 1.7 - seed * 0.8) *
          Math.sin(v.z * 2.4 + seed * 0.6);
        v.multiplyScalar(1 + n * 0.22);
        position.setXYZ(i, v.x, v.y, v.z);
      }

      geometry.computeVertexNormals();
      return geometry;
    }

    /* ----------------------------------------
       MATERIALS (shared, translucent, soft)
       ---------------------------------------- */
    const materials = {
      ribbonDusty: new THREE.MeshPhysicalMaterial({
        color: 0x8999a1, roughness: 0.3, metalness: 0.05, transparent: true, opacity: 0.44,
        depthWrite: false, side: THREE.DoubleSide, clearcoat: 0.7, clearcoatRoughness: 0.35,
        envMapIntensity: 1.1, iridescence: 0.2, iridescenceIOR: 1.25
      }),
      blobPlum: new THREE.MeshPhysicalMaterial({
        color: 0x49334e, roughness: 0.42, metalness: 0.03, transparent: true, opacity: 0.34,
        depthWrite: false, clearcoat: 0.45, clearcoatRoughness: 0.5, envMapIntensity: 1.0
      }),
      blobDusty: new THREE.MeshPhysicalMaterial({
        color: 0x8999a1, roughness: 0.38, metalness: 0.04, transparent: true, opacity: 0.32,
        depthWrite: false, clearcoat: 0.5, clearcoatRoughness: 0.45, envMapIntensity: 1.1,
        iridescence: 0.18, iridescenceIOR: 1.3
      }),
      ringCopper: new THREE.MeshPhysicalMaterial({
        color: 0xb96f4b, roughness: 0.3, metalness: 0.15, transparent: true, opacity: 0.5,
        depthWrite: false, clearcoat: 0.7, clearcoatRoughness: 0.3, envMapIntensity: 1.2
      })
    };

    /* ----------------------------------------
       FORMS
       Each form is small on purpose: the
       composition lives towards the edges so
       the text column stays calm.
       ---------------------------------------- */
    const ribbonMainPoints = [
      new THREE.Vector3(-2.1, -0.7, 0.4),
      new THREE.Vector3(-0.9, 0.8, -0.3),
      new THREE.Vector3(0.4, -0.5, 0.5),
      new THREE.Vector3(1.5, 0.9, -0.4),
      new THREE.Vector3(2.4, -0.1, 0.2)
    ];
    const geometries = {
      ribbonMain: createRibbonGeometry(ribbonMainPoints, 0.62, Math.PI * 2.4),
      blobA: createBlobGeometry(1, isSmall ? 3 : 4, 1.3),
      blobB: createBlobGeometry(1, isSmall ? 3 : 4, 4.1),
      blobC: createBlobGeometry(1, 3, 7.7),
      ring: new THREE.TorusGeometry(1, 0.3, isSmall ? 16 : 24, isSmall ? 64 : 96)
    };

    const forms = [];
    function addForm(geometry, material, options) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(options.position[0], options.position[1], options.position[2]);
      mesh.rotation.set(options.rotation[0], options.rotation[1], options.rotation[2]);
      mesh.scale.setScalar(options.scale);
      mesh.renderOrder = options.renderOrder || 0;
      scene.add(mesh);
      forms.push({
        mesh,
        baseX: options.position[0],
        baseY: options.position[1],
        baseScale: options.scale,
        floatAmp: options.floatAmp,
        floatSpeed: options.floatSpeed,
        breathe: options.breathe,
        breatheSpeed: options.breatheSpeed,
        spinX: options.spinX,
        spinZ: options.spinZ,
        parallax: options.parallax,
        phase: options.phase
      });
    }

    // Desktop composition. Only 3 forms on small screens to stay light.
    if (!isSmall) {
      addForm(geometries.ribbonMain, materials.ribbonDusty, {
        position: [2.9, -1.15, -0.6], rotation: [0.35, 0.2, -0.5], scale: 0.92,
        floatAmp: 0.24, floatSpeed: 0.28, breathe: 0.025, breatheSpeed: 0.22,
        spinX: 0.05, spinZ: 0.035, parallax: 0.5, phase: 0.4, renderOrder: 2
      });
      addForm(geometries.blobA, materials.blobPlum, {
        position: [5.0, 1.7, -3.6], rotation: [0.4, 0.9, 0.2], scale: 0.78,
        floatAmp: 0.3, floatSpeed: 0.18, breathe: 0.04, breatheSpeed: 0.2,
        spinX: 0.02, spinZ: 0.018, parallax: 0.18, phase: 1.2, renderOrder: 0
      });
      addForm(geometries.blobB, materials.blobDusty, {
        position: [1.9, 2.9, -1.8], rotation: [1.1, 0.3, 0.5], scale: 0.34,
        floatAmp: 0.22, floatSpeed: 0.34, breathe: 0.05, breatheSpeed: 0.3,
        spinX: -0.04, spinZ: 0.03, parallax: 0.75, phase: 3.4, renderOrder: 3
      });
      addForm(geometries.ring, materials.ringCopper, {
        position: [4.2, -3.0, 0.3], rotation: [1.2, 0.4, 0.3], scale: 0.36,
        floatAmp: 0.26, floatSpeed: 0.26, breathe: 0.04, breatheSpeed: 0.24,
        spinX: 0.06, spinZ: -0.04, parallax: 0.9, phase: 0.9, renderOrder: 4
      });
      addForm(geometries.blobC, materials.blobDusty, {
        position: [5.6, -0.7, -5.2], rotation: [0.2, 1.4, 0.8], scale: 0.6,
        floatAmp: 0.34, floatSpeed: 0.14, breathe: 0.03, breatheSpeed: 0.15,
        spinX: 0.015, spinZ: 0.012, parallax: 0.12, phase: 4.6, renderOrder: 0
      });
    } else {
      addForm(geometries.ribbonMain, materials.ribbonDusty, {
        position: [2.2, -1.6, -1], rotation: [0.35, 0.2, -0.5], scale: 0.78,
        floatAmp: 0.22, floatSpeed: 0.26, breathe: 0.02, breatheSpeed: 0.2,
        spinX: 0.04, spinZ: 0.03, parallax: 0, phase: 0.4, renderOrder: 2
      });
      addForm(geometries.blobA, materials.blobPlum, {
        position: [4.2, 1.9, -3.4], rotation: [0.4, 0.9, 0.2], scale: 0.7,
        floatAmp: 0.26, floatSpeed: 0.17, breathe: 0.03, breatheSpeed: 0.18,
        spinX: 0.02, spinZ: 0.015, parallax: 0, phase: 1.2, renderOrder: 0
      });
      addForm(geometries.ring, materials.ringCopper, {
        position: [3.4, -3.2, 0], rotation: [1.2, 0.4, 0.3], scale: 0.3,
        floatAmp: 0.22, floatSpeed: 0.24, breathe: 0.03, breatheSpeed: 0.22,
        spinX: 0.05, spinZ: -0.03, parallax: 0, phase: 0.9, renderOrder: 4
      });
    }

    /* ----------------------------------------
       SIZING
       ---------------------------------------- */
    function resize() {
      const width = hero.clientWidth || window.innerWidth;
      const height = hero.clientHeight || window.innerHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    resize();

    /* ----------------------------------------
       MOTION
       ---------------------------------------- */
    const clock = new THREE.Clock();
    let elapsed = 0;
    let frame = null;
    let running = false;
    let visible = true;
    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;

    function animate() {
      frame = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05); // clamp after tab switches
      elapsed += dt;

      // Layered parallax: nearer forms respond a little more.
      const ease = Math.min(1, dt * 2.2);
      pointerX += (targetX - pointerX) * ease;
      pointerY += (targetY - pointerY) * ease;

      for (const form of forms) {
        const mesh = form.mesh;
        const wave = elapsed * form.floatSpeed + form.phase;
        mesh.position.x = form.baseX + pointerX * form.parallax;
        mesh.position.y = form.baseY + Math.sin(wave) * form.floatAmp + pointerY * form.parallax * 0.55;
        mesh.rotation.x += form.spinX * dt;
        mesh.rotation.z += form.spinZ * dt;

        // Gentle non-uniform breathing instead of heavy vertex morphing.
        const b = Math.sin(elapsed * form.breatheSpeed + form.phase) * form.breathe;
        mesh.scale.set(
          form.baseScale * (1 + b),
          form.baseScale * (1 - b * 0.8),
          form.baseScale * (1 + b * 0.6)
        );
      }

      // Very slow light drift keeps reflections alive.
      keyLight.position.x = -5 + Math.sin(elapsed * 0.18) * 0.7;
      rimLight.intensity = 1.9 + Math.sin(elapsed * 0.3) * 0.25;

      renderer.render(scene, camera);
    }

    function start() {
      if (running || reduceMotion) return;
      running = true;
      clock.getDelta(); // discard the pause gap
      frame = window.requestAnimationFrame(animate);
    }
    function stop() {
      running = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = null;
    }

    /* ----------------------------------------
       POINTER PARALLAX (desktop, subtle)
       ---------------------------------------- */
    if (!isSmall && !reduceMotion &&
        window.matchMedia('(pointer: fine)').matches) {
      hero.addEventListener('pointermove', (event) => {
        const rect = hero.getBoundingClientRect();
        targetX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        targetY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      }, { passive: true });

      hero.addEventListener('pointerleave', () => {
        targetX = 0;
        targetY = 0;
      });
    }

    /* ----------------------------------------
       VISIBILITY + LIFECYCLE
       ---------------------------------------- */
    if (reduceMotion) {
      renderer.render(scene, camera);
    } else {
      const observer = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible && !document.hidden) start();
        else stop();
      }, { threshold: 0.02 });
      observer.observe(hero);

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else if (visible) start();
      });
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
        if (reduceMotion) renderer.render(scene, camera);
      }, 150);
    });

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      stop();
    });

    function dispose() {
      stop();
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const list = Array.isArray(object.material) ? object.material : [object.material];
          list.forEach((material) => material.dispose());
        }
      });
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
    }

    window.addEventListener('pagehide', (event) => {
      if (!event.persisted) dispose();
    });
  }
})();
