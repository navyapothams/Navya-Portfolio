/* ==========================================
   ABOUT PAGE INTERACTIONS (about.js)
   ==========================================
   1. Mood toggle (day / midnight / pressed flower)
   2. Portrait flip to the diary note
   3. Draggable SVG stickers (mouse + touch)
*/
(function () {
  'use strict';

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));

  /* ------------------------------------------
     1. FRIENDLY TOAST
     ------------------------------------------ */
  function setupToast() {
    const trigger = $('[data-toast]');
    const toast = $('#diary-toast');
    if (!trigger || !toast) return;

    let timer = null;
    trigger.addEventListener('click', () => {
      toast.textContent = trigger.dataset.toast;
      toast.classList.add('is-visible');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
    });
  }

  /* ------------------------------------------
     2. PORTRAIT FLIP
     ------------------------------------------ */
  function setupPortraitFlip() {
    const flip = $('#portrait-flip');
    if (!flip) return;

    flip.addEventListener('click', () => {
      const flipped = flip.classList.toggle('is-flipped');
      flip.setAttribute('aria-pressed', String(flipped));
    });
  }

  /* ------------------------------------------
     3. DRAGGABLE STICKERS
     ------------------------------------------ */
  function setupStickers() {
    const about = $('#about');
    const stickers = $$('.sticker');
    if (!about || !stickers.length) return;

    let active = null;
    let offsetX = 0;
    let offsetY = 0;
    let topZ = 3;

    stickers.forEach((sticker) => {
      sticker.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;

        const rect = sticker.getBoundingClientRect();
        offsetX = event.clientX - rect.left;
        offsetY = event.clientY - rect.top;
        active = sticker;

        try { sticker.setPointerCapture(event.pointerId); } catch (error) { /* synthetic or cancelled pointer */ }
        sticker.classList.add('is-dragging');
        sticker.style.zIndex = String(++topZ);
        event.preventDefault();
      });

      sticker.addEventListener('pointermove', (event) => {
        if (active !== sticker) return;

        const bounds = about.getBoundingClientRect();
        const size = sticker.getBoundingClientRect();
        const x = Math.max(4, Math.min(
          event.clientX - bounds.left - offsetX,
          bounds.width - size.width - 4
        ));
        const y = Math.max(4, Math.min(
          event.clientY - bounds.top - offsetY,
          bounds.height - size.height - 4
        ));

        sticker.style.left = x + 'px';
        sticker.style.top = y + 'px';
      });

      function finish(event) {
        if (active !== sticker) return;
        active = null;
        sticker.classList.remove('is-dragging');
        try { sticker.releasePointerCapture(event.pointerId); } catch (error) { /* already released */ }
      }

      sticker.addEventListener('pointerup', finish);
      sticker.addEventListener('pointercancel', finish);
    });
  }

  setupPortraitFlip();
  setupStickers();
  setupToast();
})();
