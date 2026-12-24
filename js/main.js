/* ==========================================
   JAVASCRIPT (main.js)
   ==========================================
   This file controls small interactive behaviors:
   1. Copper Orbit cursor (precise pointers only)
   2. Mobile navigation menu (toggle, close on link/outside/Escape)
   3. View navigation (button-only SPA with Soft Blur Dissolve)
   4. Scroll reveals (IntersectionObserver)
   5. Portrait fallback
   6. Loading curtain

   Decisions:
   - We use plain JavaScript (no libraries).
   - We keep functions small and named clearly so it's easy to learn from.
   - We respect prefers-reduced-motion for all non-essential motion.
*/

(function () {
  'use strict';

  /* ------------------------------------------
     HELPERS
     ------------------------------------------ */

  // Returns true if the user prefers reduced motion (set in their device/browser settings).
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Small helper to select one element.
  const $ = (selector, context = document) => context.querySelector(selector);

  // Small helper to select multiple elements as an array.
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));

  /* ------------------------------------------
     1. COPPER ORBIT CURSOR
     ------------------------------------------ */
  function setupCursor() {
    const cursor = $('#cursor');
    if (!cursor) return;

    // Only precise pointers (mouse/trackpad) get the custom cursor,
    // and it is disabled entirely when the visitor prefers reduced motion.
    if (!window.matchMedia('(pointer: fine)').matches || prefersReducedMotion) return;

    const root = document.documentElement;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let visible = false;
    let frame = null;

    // Smooth follow: ease the ring toward the pointer on each frame.
    function render() {
      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;
      cursor.style.transform = 'translate3d(' + currentX + 'px, ' + currentY + 'px, 0)';

      if (Math.abs(targetX - currentX) > 0.1 || Math.abs(targetY - currentY) > 0.1) {
        frame = window.requestAnimationFrame(render);
      } else {
        frame = null;
      }
    }

    document.addEventListener('mousemove', (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        // Start exactly at the pointer the first time, then ease.
        visible = true;
        currentX = targetX;
        currentY = targetY;
        root.classList.add('has-custom-cursor');
      }
      if (!frame) frame = window.requestAnimationFrame(render);
    }, { passive: true });

    // Never leave a stuck ring when the pointer leaves the window.
    root.addEventListener('mouseleave', () => {
      visible = false;
      root.classList.remove('has-custom-cursor');
    });

    // Grow over interactive elements; label project imagery with "View".
    const HOVER = 'a, button, [data-cursor="hover"], .explore-card, .nav__item, summary, label';
    const VIEW = '[data-cursor="view"], .project__media';
    document.addEventListener('mouseover', (event) => {
      const el = event.target;
      if (!(el instanceof Element)) return;
      const view = !!el.closest(VIEW);
      cursor.classList.toggle('is-view', view);
      cursor.classList.toggle('is-hover', view || !!el.closest(HOVER));
    }, { passive: true });
  }

  /* ------------------------------------------
     2. MOBILE NAVIGATION
     ------------------------------------------ */
  function setupMobileNav() {
    const toggle = $('#nav-toggle');
    const menu = $('#nav-menu');
    const header = $('#site-header');
    if (!toggle || !menu || !header) return;

    function setMenu(open) {
      toggle.classList.toggle('is-open', open);
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }

    toggle.addEventListener('click', () => {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Close menu when a nav link is clicked.
    $$('.nav__link', menu).forEach((link) => {
      link.addEventListener('click', () => setMenu(false));
    });

    // Close menu when clicking outside the header.
    document.addEventListener('click', (event) => {
      if (!header.contains(event.target) && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
      }
    });

    // Close menu with Escape.
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        toggle.focus();
      }
    });

    // Reset menu state when resizing to desktop.
    window.addEventListener('resize', () => {
      if (window.innerWidth > 820) setMenu(false);
    });
  }

  /* ------------------------------------------
     3. VIEW NAVIGATION (button-only SPA)
     ------------------------------------------ */
  // Assigned by setupViews so the loading curtain can return to Welcome.
  let showView = function () {};

  function setupViews() {
    const viewport = $('#smooth-h-viewport');
    const track = $('#smooth-h-track');
    const sections = track ? $$('#smooth-h-track > section') : [];
    const props = $('.hero__props');
    const sunlight = $('.hero__sunlight');
    const tiltCards = $$('#postcard, .flip-card, .project-card').map((el) => ({
      el,
      isFan: el.classList.contains('flip-card')
    }));
    const header = $('#site-header');
    if (!track || !sections.length) return;

    // Smooth horizontal spreads are a JS enhancement: without JavaScript
    // the site still reads as a normal scrolling document.
    document.documentElement.classList.add('js-app');

    const byId = (id) => sections.find((section) => section.dataset.view === id) || null;
    const isDesktop = () => window.innerWidth >= 900;
    const chapters = {
      home: ['Chapter 01', 'Welcome'],
      about: ['Chapter 02', 'About Me'],
      learning: ['Chapter 03', 'Learning'],
      projects: ['Chapter 04', 'Projects'],
      connect: ['Chapter 05', 'Connect']
    };
    const iris = $('#chapter-curtain');
    const irisLabel = $('#chapter-label');
    const irisTitle = $('#chapter-title');
    const scrollProgress = $('#reading-progress-fill');
    let current = sections[0];
    let irisLock = false;

    /* ---- Measured geometry + lerp-driven horizontal scroll ---- */
    let currentX = 0;
    let targetX = 0;
    const ease = 0.09; // lower = silkier/floatier, higher = snappier
    let panelWidth = 0;
    let panelStops = [];
    let maxScroll = 0;

    function measure() {
      if (!isDesktop()) {
        track.style.transform = '';
        panelWidth = 0;
        panelStops = [];
        maxScroll = 0;
        return;
      }
      // Strict clamp from the real track width; panel stops come from the
      // actual 100vw sections so zoom levels stay aligned.
      panelWidth = Math.round(sections[0].getBoundingClientRect().width || window.innerWidth);
      maxScroll = Math.max(0, track.scrollWidth - window.innerWidth);
      panelStops = sections.map((section) =>
        Math.max(0, Math.min(maxScroll, Math.round(section.offsetLeft - track.offsetLeft)))
      );
      if (panelStops.length) panelStops[panelStops.length - 1] = maxScroll;
    }

    function clampTarget(x) {
      return Math.max(0, Math.min(maxScroll, x));
    }
    function nearestStop(x) {
      let best = 0;
      let dist = Infinity;
      panelStops.forEach((stop, index) => {
        const d = Math.abs(stop - x);
        if (d < dist) { dist = d; best = index; }
      });
      return best;
    }
    function stopFor(view) {
      const index = Math.max(0, sections.indexOf(view));
      return clampTarget(panelStops[index] !== undefined ? panelStops[index] : index * panelWidth);
    }

    function setActive(view, updateHistory) {
      if (!view) return;
      current = view;
      sections.forEach((item) => item.classList.toggle('is-active', item === view));
      if (header) header.classList.toggle('is-scrolled', view.dataset.view !== 'home');
      $$('.nav__link').forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('href') === '#' + view.dataset.view);
      });
      if (updateHistory) window.history.pushState(null, '', '#' + view.dataset.view);
    }

    function scrollToView(view, smooth = true) {
      if (!view) return;
      if (isDesktop()) {
        targetX = stopFor(view);
        if (!smooth || prefersReducedMotion) {
          currentX = targetX;
          track.style.transform = 'translate3d(' + (-currentX) + 'px, 0, 0)';
        }
      } else {
        const offset = header ? header.offsetHeight : 0;
        const top = view.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, top), behavior: smooth && !prefersReducedMotion ? 'smooth' : 'auto' });
      }
    }

    function goToChapter(index) {
      const clamped = Math.max(0, Math.min(sections.length - 1, index));
      scrollToView(sections[clamped]);
    }

    function playIris(view) {
      irisLock = true;
      const chapter = chapters[view.dataset.view] || chapters.home;
      if (irisLabel) irisLabel.textContent = chapter[0];
      if (irisTitle) irisTitle.textContent = chapter[1];

      iris.classList.remove('is-leaving');
      iris.classList.add('is-entering');

      // Glide to the exact chapter while the ink opens, then sync state + history.
      scrollToView(view, true);
      window.setTimeout(() => setActive(view, true), 420);
      window.setTimeout(() => {
        iris.classList.remove('is-entering');
        iris.classList.add('is-leaving');
      }, 620);
      window.setTimeout(() => {
        iris.classList.remove('is-leaving');
        irisLock = false;
      }, 1280);
    }

    function updateProgress() {
      if (!scrollProgress) return;
      let pct = 0;
      if (isDesktop()) {
        pct = maxScroll > 0 ? (currentX / maxScroll) * 100 : 0;
      } else {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      }
      scrollProgress.style.width = Math.min(100, Math.max(0, pct)).toFixed(2) + '%';
    }

    function updateActiveFromScroll() {
      const probe = (header ? header.offsetHeight : 0) + window.innerHeight * 0.25;
      let closest = sections[0];
      let best = Infinity;
      sections.forEach((section) => {
        const distance = Math.abs(section.getBoundingClientRect().top - probe);
        if (distance < best) { best = distance; closest = section; }
      });
      if (closest !== current) setActive(closest, false);
    }

    showView = (id, updateHistory = true) => {
      const view = byId(id);
      if (!view) return;
      scrollToView(view, true);
      setActive(view, updateHistory);
    };

    /* ---- Wheel -> silky horizontal inertia + gentle chapter settle ---- */
    let snapTimer = null;
    let snapArmed = false;
    window.addEventListener('wheel', (event) => {
      if (!isDesktop()) return;
      if (event.target.closest('#site-header, #curtain, .chapter-curtain, .case-drawer')) return;
      // Let any horizontally scrollable case-study rail handle its own swipes.
      let rail = event.target;
      while (rail && rail !== viewport && rail !== document.body) {
        const style = getComputedStyle(rail);
        if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && rail.scrollWidth > rail.clientWidth + 4) return;
        rail = rail.parentElement;
      }
      const sec = event.target.closest('section');
      // Allow internal vertical scroll only if a section itself overflows vertically.
      if (sec && sec.scrollHeight > sec.clientHeight + 4) {
        const atTop = sec.scrollTop <= 0 && event.deltaY < 0;
        const atBottom = sec.scrollTop + sec.clientHeight >= sec.scrollHeight - 2 && event.deltaY > 0;
        if (!atTop && !atBottom) return;
      }
      event.preventDefault();
      targetX = clampTarget(targetX + event.deltaY * 1.1 + event.deltaX);
      snapArmed = Math.abs(targetX - (panelStops[nearestStop(targetX)] || 0)) < panelWidth * 0.28;
      window.clearTimeout(snapTimer);
      snapTimer = window.setTimeout(() => {
        if (snapArmed && isDesktop()) targetX = clampTarget(panelStops[nearestStop(targetX)] || 0);
      }, 220);
    }, { passive: false });

    /* ---- Touch / trackpad swipe on wide screens ---- */
    let swipeStart = null;
    viewport.addEventListener('pointerdown', (event) => {
      if (!isDesktop() || event.pointerType === 'mouse') return;
      if (event.target.closest('.case-drawer, .hero__postcard')) return;
      swipeStart = { x: event.clientX, y: event.clientY };
    });
    viewport.addEventListener('pointerup', (event) => {
      if (!swipeStart || !isDesktop()) return;
      const dx = event.clientX - swipeStart.x;
      const dy = event.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        targetX = clampTarget(targetX - dx * 1.4);
      }
    });
    viewport.addEventListener('pointercancel', () => { swipeStart = null; });

    /* ---- Keyboard Left/Right glide ---- */
    window.addEventListener('keydown', (event) => {
      if (!isDesktop() || event.target.closest('input, textarea, select, .case-drawer')) return;
      const step = (delta) => {
        event.preventDefault();
        goToChapter(nearestStop(targetX) + delta);
      };
      if (event.key === 'ArrowRight' || event.key === 'PageDown') step(1);
      else if (event.key === 'ArrowLeft' || event.key === 'PageUp') step(-1);
      else if (event.key === 'Home') { event.preventDefault(); scrollToView(sections[0]); }
      else if (event.key === 'End') { event.preventDefault(); scrollToView(sections[sections.length - 1]); }
    });

    /* ---- Responsive recalculation: resize, zoom, orientation, fonts, images ---- */
    let measureRaf = 0;
    function recalc() {
      if (measureRaf) return;
      measureRaf = window.requestAnimationFrame(() => {
        measureRaf = 0;
        const activeIndex = Math.max(0, sections.indexOf(current));
        const before = panelWidth + ':' + maxScroll;
        measure();
        const changed = before !== (panelWidth + ':' + maxScroll);
        if (isDesktop()) {
          if (changed) currentX = targetX = clampTarget(panelStops[activeIndex] || 0);
          else { currentX = clampTarget(currentX); targetX = clampTarget(targetX); }
          track.style.transform = 'translate3d(' + (-currentX) + 'px, 0, 0)';
        } else {
          currentX = targetX = 0;
          track.style.transform = '';
          updateActiveFromScroll();
        }
        updateProgress();
      });
    }
    window.addEventListener('scroll', () => { if (!isDesktop()) updateActiveFromScroll(); }, { passive: true });
    window.addEventListener('resize', recalc);
    window.addEventListener('orientationchange', recalc);
    window.addEventListener('load', recalc);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', recalc);
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(recalc);
      ro.observe(viewport);
      ro.observe(track);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(recalc);

    /* ---- Scrapbook chapter motion (transform + opacity only) ---- */
    $$('#smooth-h-track .about-portrait, #smooth-h-track .flip-cards, #smooth-h-track .project-card')
      .forEach((el) => el.classList.add('chapter-scale'));
    ['#about .about-editorial__name', '#learning .lab__head', '#projects .projects__head', '#connect .connect__heading']
      .forEach((selector) => {
        const el = $(selector);
        if (el) { el.classList.remove('reveal', 'is-visible'); el.classList.add('chapter-lift'); }
      });

    /* ---- Single unified requestAnimationFrame lerp loop ---- */
    function raf() {
      if (isDesktop()) {
        currentX += (targetX - currentX) * ease;
        if (Math.abs(targetX - currentX) < 1.2) currentX = targetX;
        currentX = clampTarget(currentX); // never pull past either edge
        track.style.transform = 'translate3d(' + (-currentX) + 'px, 0, 0)';

        const index = nearestStop(currentX);
        if (sections[index] && sections[index] !== current) setActive(sections[index], false);

        // Restrained parallax drift on the welcome stickers and dappled light.
        const drift = !prefersReducedMotion && currentX < panelWidth ? -currentX * 0.055 : 0;
        if (props) props.style.transform = drift ? 'translate3d(' + drift.toFixed(1) + 'px, 0, 0)' : '';
        if (sunlight) sunlight.style.transform = drift ? 'translate3d(' + (drift * 0.35).toFixed(1) + 'px, 0, 0)' : '';

        // Subtle 3D tilt/depth driven by each card's distance from viewport center.
        if (!prefersReducedMotion && tiltCards.length) {
          const centerX = panelWidth / 2;
          const offsets = tiltCards.map(({ el }) => {
            const rect = el.getBoundingClientRect();
            return (rect.left + rect.width / 2 - centerX) / (panelWidth || window.innerWidth);
          });
          tiltCards.forEach(({ el, isFan }, index) => {
            const d = Math.max(-1, Math.min(1, offsets[index]));
            const y = (Math.abs(d) * 14).toFixed(1);
            const z = (-Math.abs(d) * 28).toFixed(1);
            const deg = (d * -6).toFixed(2);
            if (isFan) {
              // Individual transform properties preserve the existing 3D Card Fan transform.
              el.style.translate = '0 ' + y + 'px ' + z + 'px';
              el.style.rotate = 'y ' + deg + 'deg';
            } else {
              el.style.transform = 'translate3d(0, ' + y + 'px, ' + z + 'px) rotateY(' + deg + 'deg)';
            }
          });
        }
      } else {
        track.style.transform = '';
        if (props) props.style.transform = '';
        if (sunlight) sunlight.style.transform = '';
        tiltCards.forEach(({ el, isFan }) => {
          if (isFan) { el.style.translate = ''; el.style.rotate = ''; }
          else el.style.transform = '';
        });
      }
      updateProgress();
      window.requestAnimationFrame(raf);
    }
    raf();

    // Circular blush page-turn stickers glide to the next chapter.
    $$('.page-turn').forEach((button) => {
      button.addEventListener('click', () => goToChapter(Number(button.dataset.next) || 0));
    });

    // Every in-page link (nav, footer, CTA, next-page sticker, skip link) glides to its chapter.
    $$('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (event) => {
        const href = link.getAttribute('href');
        if (!href || href === '#') return;
        const target = document.querySelector(href);
        const view = target && target.closest ? target.closest('#smooth-h-track > section') : null;
        if (!view) return;

        event.preventDefault();
        if (view === current || irisLock) return; // ignore rapid clicks
        if (prefersReducedMotion || !iris) {
          showView(view.dataset.view);
          return;
        }
        playIris(view);
      });
    });

    // Browser back/forward stays in sync with the chapters.
    window.addEventListener('popstate', () => {
      showView(window.location.hash.replace('#', '') || 'home', false);
    });

    const initialId = window.location.hash.replace('#', '');
    const initial = (initialId && byId(initialId)) || byId('home') || sections[0];
    if (!window.location.hash) window.history.replaceState(null, '', '#' + initial.dataset.view);
    measure();
    setActive(initial, false);
    if (initialId) {
      currentX = targetX = stopFor(initial);
      track.style.transform = isDesktop() ? 'translate3d(' + (-currentX) + 'px, 0, 0)' : '';
    }
    updateProgress();
  }

  /* ------------------------------------------
     4. SCROLL REVEALS
     ------------------------------------------ */
  function setupScrollReveals() {
    // Add the reveal class to key content blocks from JS.
    // This way, if JavaScript is disabled, content remains fully visible.
    const revealTargets = $$(
      '.about-portrait, .about-editorial .eyebrow, ' +
      '.about-editorial__intro, .about-scraps, .about-beyond, ' +
      '.lab-intro, .lab-block__head, .foundation-item, .explore-row, .approach, .lab-closing, ' +
      '.section__header--split, .interest, .toolkit__group, .project, .exploring__item, .contact__layout, .lab__note, .beyond__note'
    );

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealTargets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    revealTargets.forEach((el) => el.classList.add('reveal'));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target); // reveal only once
        }
      });
    }, {
      root: null,
      rootMargin: '0px 0px -8% 0px',
      threshold: 0.12
    });

    revealTargets.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------
     8. PORTRAIT FALLBACK
     ------------------------------------------ */
  function setupPortraitFallback() {
    const img = $('.about-portrait__frame img');
    if (!img) return;

    const frame = img.closest('.about-portrait__frame');
    const markMissing = () => {
      if (frame) frame.classList.add('is-missing');
    };

    // The file may not have been added yet; keep the frame looking intentional.
    if (img.complete && img.naturalWidth === 0) markMissing();
    img.addEventListener('error', markMissing, { once: true });
  }

  /* ------------------------------------------
     9. LOADING CURTAIN
     ------------------------------------------ */
  function setupCurtain() {
    const curtain = $('#curtain');
    const counter = $('#curtain-counter');
    const bar = $('#curtain-bar');
    const enterBtn = $('#curtain-enter');
    const replay = $('#replay-intro');
    const hero = $('#welcome');
    if (!curtain || !counter || !enterBtn) return;

    const DURATION = 2000;
    let frame = null;
    let ready = false;

    function setCount(value) {
      counter.textContent = String(value).padStart(2, '0') + '%';
    }

    function begin() {
      ready = false;
      if (frame) window.cancelAnimationFrame(frame);

      curtain.hidden = false;
      curtain.classList.remove('is-ready', 'is-leaving');
      enterBtn.classList.remove('is-leaving');
      enterBtn.setAttribute('aria-hidden', 'true');
      enterBtn.setAttribute('tabindex', '-1');
      document.body.classList.add('is-locked');
      if (bar) bar.style.width = '0%';
      if (hero) hero.classList.remove('is-revealed');

      const startTime = performance.now();
      function tick(now) {
        const t = Math.min((now - startTime) / DURATION, 1);
        const eased = 1 - Math.pow(1 - t, 2);
        setCount(Math.round(eased * 100));
        if (bar) bar.style.width = (eased * 100).toFixed(1) + '%';

        if (t < 1) {
          frame = window.requestAnimationFrame(tick);
        } else {
          setCount(100);
          ready = true;
          frame = null;
          curtain.classList.add('is-ready');
          enterBtn.removeAttribute('aria-hidden');
          enterBtn.removeAttribute('tabindex');
          enterBtn.focus({ preventScroll: true });
        }
      }
      frame = window.requestAnimationFrame(tick);
    }

    function enter() {
      if (!ready) return;
      ready = false;

      curtain.classList.add('is-leaving');
      enterBtn.classList.add('is-leaving');
      if (hero) hero.classList.add('is-revealed');

      window.setTimeout(() => {
        curtain.hidden = true;
        document.body.classList.remove('is-locked');
        const activeView = $('.view.is-active');
        if (activeView) activeView.focus({ preventScroll: true });
      }, 1000);
    }

    enterBtn.addEventListener('click', enter);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !curtain.hidden && ready) enter();
    });

    // Magnetic ENTER + gently parallaxing cover stickers.
    curtain.addEventListener('pointermove', (event) => {
      const px = (event.clientX / window.innerWidth - 0.5) * 2;
      const py = (event.clientY / window.innerHeight - 0.5) * 2;
      curtain.style.setProperty('--px', px.toFixed(2));
      curtain.style.setProperty('--py', py.toFixed(2));

      if (!ready) return;
      const rect = enterBtn.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / 160));
      const dy = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / 160));
      enterBtn.style.setProperty('--mx', (dx * 8).toFixed(1) + 'px');
      enterBtn.style.setProperty('--my', (dy * 8).toFixed(1) + 'px');
    }, { passive: true });
    curtain.addEventListener('pointerleave', () => {
      enterBtn.style.setProperty('--mx', '0px');
      enterBtn.style.setProperty('--my', '0px');
    });
    if (replay) {
      replay.addEventListener('click', () => {
        // Close the mobile menu first if it is open, then replay.
        const toggle = $('#nav-toggle');
        if (toggle && toggle.getAttribute('aria-expanded') === 'true') toggle.click();
        showView('home'); // replay the intro from the Welcome view
        begin();
      });
    }

    begin();
  }

  /* ------------------------------------------
     10. FLIP CARDS
     ------------------------------------------ */
  function setupFlipCards() {
    $$('.flip-card').forEach((card) => {
      card.addEventListener('click', () => {
        const flipped = card.classList.toggle('is-flipped');
        card.setAttribute('aria-expanded', String(flipped));
      });
    });
  }

  /* ------------------------------------------
     11. COPY EMAIL
     ------------------------------------------ */
  function setupCopyEmail() {
    const button = $('#copy-email');
    const toast = $('#connect-toast');
    if (!button) return;

    const email = button.dataset.email || '';
    let timer = null;

    async function copy() {
      let copied = false;
      try {
        await navigator.clipboard.writeText(email);
        copied = true;
      } catch (error) {
        // Older browsers / blocked clipboard: fall back to a temporary field.
        const field = document.createElement('textarea');
        field.value = email;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        try { copied = document.execCommand('copy'); } catch (err) { copied = false; }
        field.remove();
      }

      if (!copied || !toast) return;
      toast.textContent = 'Copied!';
      toast.classList.add('is-visible');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => toast.classList.remove('is-visible'), 2000);
    }

    button.addEventListener('click', copy);
  }

  /* ------------------------------------------
     12. CASE STUDY DRAWERS
     ------------------------------------------ */
  function setupCaseDrawers() {
    const drawers = $$('.case-drawer');
    const triggers = $$('[data-case]');
    if (!drawers.length || !triggers.length) return;

    let lastTrigger = null;

    function open(drawer, trigger) {
      if (!drawer) return;
      lastTrigger = trigger || null;
      drawer.classList.add('is-open');
      drawer.removeAttribute('aria-hidden');
      const close = drawer.querySelector('.case-drawer__close');
      if (close) close.focus({ preventScroll: true });
    }

    function close(drawer) {
      if (!drawer) return;
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      if (lastTrigger) lastTrigger.focus({ preventScroll: true });
      lastTrigger = null;
    }

    triggers.forEach((trigger) => {
      trigger.addEventListener('click', () => {
        open(document.getElementById('case-' + trigger.dataset.case), trigger);
      });
    });

    drawers.forEach((drawer) => {
      drawer.addEventListener('click', (event) => {
        if (event.target.closest('[data-close]')) close(drawer);
      });
    });

    // Escape closes; Tab stays inside the open drawer.
    document.addEventListener('keydown', (event) => {
      const drawer = document.querySelector('.case-drawer.is-open');
      if (!drawer) return;

      if (event.key === 'Escape') { close(drawer); return; }
      if (event.key !== 'Tab') return;

      const focusables = Array.from(drawer.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])'))
        .filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  /* ------------------------------------------
     10. MOOD THEME (persisted)
     ------------------------------------------ */
  function setupTheme() {
    const buttons = $$('[data-set-theme]');
    if (!buttons.length) return;

    const valid = ['day', 'midnight', 'pressed'];
    let stored = null;
    try { stored = window.localStorage.getItem('navya-theme'); } catch (error) { stored = null; }
    const initial = valid.includes(stored) ? stored : 'day';

    function apply(theme) {
      document.body.setAttribute('data-theme', theme);
      buttons.forEach((button) => {
        const active = button.dataset.setTheme === theme;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      document.dispatchEvent(new CustomEvent('diarythemechange', { detail: { theme } }));
    }

    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const theme = button.dataset.setTheme;
        apply(theme);
        try { window.localStorage.setItem('navya-theme', theme); } catch (error) { /* storage blocked */ }
      });
    });

    apply(initial);
  }

  /* ------------------------------------------
     11. HERO LETTERS (sine wave)
     ------------------------------------------ */
  function setupHeroLetters() {
    const title = $('#hero-heading');
    if (!title || prefersReducedMotion) return;

    let index = 0;
    function wrap(node) {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const fragment = document.createDocumentFragment();
          for (const character of child.textContent) {
            if (character === ' ') {
              fragment.appendChild(document.createTextNode(' '));
              continue;
            }
            const letter = document.createElement('span');
            letter.className = 'hero__letter';
            letter.style.setProperty('--i', index++);
            letter.textContent = character;
            fragment.appendChild(letter);
          }
          child.replaceWith(fragment);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          // The period stays on the baseline instead of riding the wave.
          if (child.classList.contains('hero__title-dot')) return;
          child.classList.add('hero__letter');
          child.style.setProperty('--i', index++);
        }
      });
    }

    $$('.hero__title-line', title).forEach(wrap);
  }

  /* ------------------------------------------
     13. PROJECT MINI-DEMOS
     ------------------------------------------ */
  function setupProjectDemos() {
    // Min Heap priority queue: lower number = more urgent, root first.
    const heapList = $('[data-heap-list]');
    if (heapList) {
      let patients = [
        { name: 'Patient A', severity: 'Critical', priority: 1 },
        { name: 'Patient B', severity: 'Moderate', priority: 3 },
        { name: 'Patient C', severity: 'Mild', priority: 5 }
      ];
      let counter = 0;
      const count = $('[data-heap-count]');

      function renderHeap() {
        const ordered = patients.slice().sort((a, b) => a.priority - b.priority);
        heapList.innerHTML = ordered.map((patient, index) =>
          '<li class="mini-demo__row">' +
            '<span class="mini-demo__rank">' + String(index + 1).padStart(2, '0') + '</span>' +
            '<span class="mini-demo__name">' + patient.name + '</span>' +
            '<span class="mini-demo__severity mini-demo__severity--' + patient.severity.toLowerCase() + '">' + patient.severity + '</span>' +
          '</li>').join('');
        if (count) count.textContent = patients.length + ' patients';
      }

      $$('[data-heap-add]').forEach((button) => {
        button.addEventListener('click', () => {
          const critical = button.dataset.heapAdd === 'critical';
          counter += 1;
          patients.push({
            name: 'Patient ' + String.fromCharCode(65 + (counter % 26)),
            severity: critical ? 'Critical' : 'Mild',
            priority: critical ? 1 : 5
          });
          // Keep it small: the least urgent entries leave the heap.
          patients = patients.sort((a, b) => a.priority - b.priority).slice(0, 5);
          renderHeap();
        });
      });
      renderHeap();
    }

    // Claim scanner: sweep, then stamp.
    const scan = $('[data-scan]');
    const scanButton = $('[data-scan-btn]');
    if (scan && scanButton) {
      let timer = null;
      scanButton.addEventListener('click', () => {
        scan.classList.remove('is-scanning', 'is-verified');
        void scan.offsetWidth;
        scan.classList.add('is-scanning');
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          scan.classList.remove('is-scanning');
          scan.classList.add('is-verified');
        }, 1300);
      });
    }
  }

  /* ------------------------------------------
     14. WELCOME POSTCARD + DESK PROPS
     ------------------------------------------ */
  function setupPostcard() {
    const postcard = $('#postcard');
    if (!postcard) return;

    const front = postcard.querySelector('.hero__face--front');
    const back = postcard.querySelector('.hero__face--back');
    const buttons = $$('[data-flip]', postcard);
    if (back) back.inert = true;

    function setFlipped(flipped) {
      postcard.classList.toggle('is-flipped', flipped);
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(flipped)));
      if (front) front.inert = flipped;
      if (back) back.inert = !flipped;
    }

    postcard.addEventListener('click', (event) => {
      if (event.target.closest('a')) return; // table-of-contents links keep navigating
      setFlipped(!postcard.classList.contains('is-flipped'));
    });
  }

  function setupDeskProps() {
    const props = $('.hero__props');
    const hero = $('#welcome');
    if (!props || !hero || prefersReducedMotion || !window.matchMedia('(pointer: fine)').matches) return;

    hero.addEventListener('pointermove', (event) => {
      const rect = hero.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      props.style.setProperty('--px', px.toFixed(3));
      props.style.setProperty('--py', py.toFixed(3));
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      props.style.setProperty('--px', '0');
      props.style.setProperty('--py', '0');
    });
  }

  /* ------------------------------------------
     INITIALIZE ALL FEATURES
     ------------------------------------------ */
  function init() {
    setupCursor();
    setupMobileNav();
    setupViews();
    setupScrollReveals();
    setupPortraitFallback();
    setupCurtain();
    setupFlipCards();
    setupCopyEmail();
    setupCaseDrawers();
    setupTheme();
    setupHeroLetters();
    setupProjectDemos();
    setupPostcard();
    setupDeskProps();
  }

  // Run when the DOM is ready.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();


