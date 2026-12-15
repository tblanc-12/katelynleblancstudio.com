/*
 * site.js for katelynleblancstudio.com
 *
 * Written new 2026-12-14. Plain JavaScript, no libraries, nothing from
 * Squarespace. Four small jobs, each measured on the captured site
 * (capture/2026-12-10/behaviors/):
 *
 *   1. fade-in     blocks and header items fade in over 1.5 s the first time
 *                  they scroll into view (fadein.json).
 *   2. slideshow   Home: a new slide every 2000 ms with a 400 ms fade
 *                  (slideshow.json), arrows to go back and forward.
 *   3. menu        the phone menu: a full white overlay with the three links,
 *                  the burger turns into an X (menu.json).
 *   4. form        Contact: send the six fields to Web3Forms and show the
 *                  thank-you panel. A placeholder key never leaves the page.
 *
 * The page is complete without any of this: css only hides things inside
 * html.js, which the head sets before first paint.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- settings
  var SLIDE_MS = 2000;          // overridden by data-ms on the slideshow
  var FADE_IN_THRESHOLD = 0.05; // how much of a block must show before it fades in
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------- 1. fade-in
  function initFade() {
    var items = document.querySelectorAll('.fx');
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: FADE_IN_THRESHOLD });
    items.forEach(function (el) { io.observe(el); });
  }

  // ------------------------------------------------------------ 2. slideshow
  function initSlideshow(root) {
    var slides = Array.prototype.slice.call(root.querySelectorAll('[data-slide]'));
    if (slides.length < 2) return;
    var ms = parseInt(root.getAttribute('data-ms'), 10) || SLIDE_MS;
    var current = 0, timer = null;

    function show(i) {
      current = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) {
        var on = n === current;
        s.classList.toggle('is-active', on);
        s.setAttribute('aria-hidden', on ? 'false' : 'true');
      });
    }
    function start() {
      if (reduceMotion) return;
      stop();
      timer = window.setInterval(function () { show(current + 1); }, ms);
    }
    function stop() { if (timer) { window.clearInterval(timer); timer = null; } }

    var prev = root.querySelector('[data-prev]'), next = root.querySelector('[data-next]');
    if (prev) prev.addEventListener('click', function () { show(current - 1); start(); });
    if (next) next.addEventListener('click', function () { show(current + 1); start(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    start();
  }

  // ---------------------------------------------------------------- 3. menu
  function initMenu() {
    var btn = document.querySelector('[data-burger]');
    var menu = document.querySelector('[data-menu]');
    if (!btn || !menu) return;
    function set(open) {
      document.body.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close Menu' : 'Open Menu');
    }
    btn.addEventListener('click', function () { set(!document.body.classList.contains('menu-open')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    window.addEventListener('resize', function () { if (window.innerWidth >= 768) set(false); });
  }

  // ---------------------------------------------------------------- 4. form
  function initForm(form) {
    var wrap = form.closest('[data-cform-wrap]');
    var thanks = wrap.querySelector('[data-cform-thanks]');
    var errorBox = form.querySelector('[data-cform-error]');
    var select = form.querySelector('select');
    var checks = form.querySelector('[data-checks]');
    var placeholderKey = form.getAttribute('data-key-placeholder') === 'yes';

    if (select) select.addEventListener('change', function () { select.classList.toggle('has-value', !!select.value); });

    // "How did you find us?" is a required group: at least one box.
    function checkGroup() {
      if (!checks || !checks.hasAttribute('data-required')) return true;
      var boxes = checks.querySelectorAll('input[type=checkbox]');
      var any = Array.prototype.some.call(boxes, function (b) { return b.checked; });
      boxes[0].setCustomValidity(any ? '' : 'Choose at least one.');
      return any;
    }
    if (checks) checks.addEventListener('change', checkGroup);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorBox.hidden = true;
      checkGroup();
      if (!form.reportValidity()) return;
      if (form.elements.botcheck && form.elements.botcheck.checked) return;   // a bot filled the trap

      var data = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.name === 'botcheck' || el.type === 'submit' || el.type === 'button') return;
        if (el.type === 'checkbox') {
          if (el.checked) data[el.name] = data[el.name] ? data[el.name] + ', ' + el.value : el.value;
        } else {
          data[el.name] = el.value;
        }
      });
      // Web3Forms names the reply-to field "email" and the sender "name".
      data.email = data.email_address; delete data.email_address;
      data.name = [data.fname, data.lname].filter(Boolean).join(' ');

      function done() {
        form.hidden = true;
        thanks.hidden = false;
        if (placeholderKey) thanks.querySelector('[data-preview-note]').hidden = false;
        thanks.focus();
      }
      if (placeholderKey) { console.warn('Form key is a placeholder: nothing was sent.'); done(); return; }

      var submit = form.querySelector('button[type=submit]');
      submit.disabled = true;
      fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.success) { done(); return; }
        throw new Error((j && j.message) || 'The form service said no.');
      }).catch(function () {
        submit.disabled = false;
        errorBox.textContent = 'Sorry, that did not send. Please email katelynleblancstudio@gmail.com instead.';
        errorBox.hidden = false;
      });
    });
  }

  // ============================================================ LIGHTBOX (grid galleries)
  // Behavior measured on /families (behaviors/lightbox.json): a click on a tile opens the
  // photo over a black overlay; a click on the photo or the overlay closes it; so do the X and
  // Escape; the arrow keys and the side arrows go to the previous and next photo (wrapping);
  // measured at both widths, with the X top right. Not in the capture and added by judgement:
  // focus moves to the X on open and back to the tile on close, Tab stays inside the overlay,
  // the page behind does not scroll, a horizontal swipe changes photo on a phone, and the next
  // photo is fetched ahead. The big image is the 1600 px JPEG, or the 2400 px one when the screen
  // needs more than 1600 px (the export has no 2400 for a source narrower than that), and it
  // is shown no larger than its own file.
  var lbBox = null;
  var SVG_X = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg>';
  var SVG_L = '<svg viewBox="0 0 12 22" aria-hidden="true"><path d="M10 1.5L2 11l8 9.5"/></svg>';
  var SVG_R = '<svg viewBox="0 0 12 22" aria-hidden="true"><path d="M2 1.5L10 11 2 20.5"/></svg>';

  function lbBuild() {
    var el = document.createElement('div');
    el.className = 'lb';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Gallery');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<div class="lb-bg" data-lb-close></div>' +
      '<div class="lb-stage" data-lb-close><img class="lb-img" alt=""></div>' +
      '<button class="lb-btn lb-close" type="button" aria-label="Close" data-lb-close>' + SVG_X + '</button>' +
      '<button class="lb-btn lb-prev" type="button" aria-label="Previous Item">' + SVG_L + '</button>' +
      '<button class="lb-btn lb-next" type="button" aria-label="Next Item">' + SVG_R + '</button>';
    document.body.appendChild(el);
    return {
      el: el,
      img: el.querySelector('.lb-img'),
      close: el.querySelector('.lb-close'),
      prev: el.querySelector('.lb-prev'),
      next: el.querySelector('.lb-next'),
      items: [], index: 0, opener: null, open: false
    };
  }

  function lbSources(link) {
    try { return JSON.parse(link.getAttribute('data-lb')) || []; } catch (e) { return []; }
  }

  // Smallest file that still covers the photo's box on this screen; the largest if none does.
  function lbPick(list, ratio) {
    if (!list.length) return null;
    var pad = window.innerWidth * 0.04, padV = window.innerHeight * 0.04;
    var dpr = window.devicePixelRatio || 1;
    var bw = (window.innerWidth - pad) * dpr, bh = (window.innerHeight - padV) * dpr;
    var chosen = list[list.length - 1];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      // width the photo would have on screen if fitted to the box, in device pixels
      var fitW = Math.min(bw, bh * (s.w / s.h));
      if (s.w >= fitW) { chosen = s; break; }
    }
    return chosen;
  }

  function lbShow(i) {
    var b = lbBox, n = b.items.length;
    b.index = (i + n) % n;
    var link = b.items[b.index];
    var src = lbPick(lbSources(link), 0) || { u: link.getAttribute('href') };
    var thumb = link.querySelector('img');
    b.img.classList.add('is-loading');
    b.img.alt = thumb ? thumb.getAttribute('alt') || '' : '';
    var loader = new Image();
    var shown = b.index;
    loader.onload = loader.onerror = function () {
      if (shown !== b.index) return;           // the viewer moved on while this one loaded
      b.img.src = src.u;
      b.img.classList.remove('is-loading');
    };
    loader.src = src.u;
    // fetch the neighbours ahead so the arrows feel instant
    [1, -1].forEach(function (d) {
      var nl = b.items[(b.index + d + n) % n];
      var s2 = lbPick(lbSources(nl), 0);
      if (s2) (new Image()).src = s2.u;
    });
  }

  function lbOpen(items, i, opener) {
    if (!lbBox) lbBox = lbBuild();
    var b = lbBox;
    b.items = items; b.opener = opener; b.open = true;
    b.el.classList.toggle('lb-single', items.length < 2);
    var gap = window.innerWidth - document.documentElement.clientWidth;   // keep the page from jumping
    if (gap > 0) document.documentElement.style.paddingRight = gap + 'px';
    document.documentElement.classList.add('lb-open');
    b.el.classList.add('is-open');
    b.el.setAttribute('aria-hidden', 'false');
    lbShow(i);
    b.close.focus({ preventScroll: true });
  }

  function lbClose() {
    var b = lbBox;
    if (!b || !b.open) return;
    b.open = false;
    b.el.classList.remove('is-open');
    b.el.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('lb-open');
    document.documentElement.style.paddingRight = '';
    if (b.opener) b.opener.focus({ preventScroll: true });
  }

  function initLightbox(gallery) {
    var links = Array.prototype.slice.call(gallery.querySelectorAll('.gal-item'));
    links.forEach(function (link, i) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        lbOpen(links, i, link);
      });
    });
    if (document.documentElement.getAttribute('data-lb-ready')) return;   // one set of handlers for the page
    document.documentElement.setAttribute('data-lb-ready', '1');

    document.addEventListener('click', function (e) {
      var b = lbBox;
      if (!b || !b.open) return;
      if (e.target.closest('.lb-prev')) { lbShow(b.index - 1); return; }
      if (e.target.closest('.lb-next')) { lbShow(b.index + 1); return; }
      if (e.target.closest('[data-lb-close]') || e.target.closest('.lb-img')) lbClose();
    });
    document.addEventListener('keydown', function (e) {
      var b = lbBox;
      if (!b || !b.open) return;
      if (e.key === 'Escape') { e.preventDefault(); lbClose(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); lbShow(b.index + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); lbShow(b.index - 1); }
      else if (e.key === 'Tab') {                       // keep focus inside the overlay
        var btns = [b.close];
        if (b.items.length > 1 && getComputedStyle(b.prev).display !== 'none') btns.push(b.prev, b.next);
        var at = btns.indexOf(document.activeElement);
        var to = e.shiftKey ? (at <= 0 ? btns.length - 1 : at - 1) : (at === btns.length - 1 ? 0 : at + 1);
        e.preventDefault();
        btns[to].focus();
      }
    });
    var x0 = null, y0 = null;                           // swipe on a phone
    document.addEventListener('touchstart', function (e) {
      if (!lbBox || !lbBox.open || e.touches.length !== 1) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (x0 === null || !lbBox || !lbBox.open) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        lbShow(lbBox.index + (dx < 0 ? 1 : -1));
        lbBox.swiped = Date.now();
      }
    }, { passive: true });
  }

  // ------------------------------------------------- About: Instagram slider
  // One slide per click, the strip slides 500 ms and stops at both ends (the motion and
  // the stops are inferred: the capture only holds the resting state). A swipe moves one slide.
  function initIgs(root) {
    var track = root.querySelector('[data-igs-track]');
    var slides = Array.prototype.slice.call(track.children);
    var prev = root.querySelector('[data-igs-prev]'), next = root.querySelector('[data-igs-next]');
    var i = 0;
    function maxOffset() { return Math.max(0, track.scrollWidth - root.clientWidth); }
    function lastIndex() {          // first slide whose left edge reaches the furthest offset
      var m = maxOffset(), n = 0;
      while (n < slides.length - 1 && slides[n].offsetLeft < m) n++;
      return n;
    }
    function go(n) {
      i = Math.max(0, Math.min(n, lastIndex()));
      track.style.transform = 'translateX(' + (-Math.min(slides[i].offsetLeft, maxOffset())) + 'px)';
      prev.setAttribute('aria-disabled', i === 0 ? 'true' : 'false');
      next.setAttribute('aria-disabled', i >= lastIndex() ? 'true' : 'false');
    }
    prev.addEventListener('click', function (e) { e.preventDefault(); go(i - 1); });
    next.addEventListener('click', function (e) { e.preventDefault(); go(i + 1); });
    window.addEventListener('resize', function () { go(i); });
    var sx = null;
    root.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
    }, { passive: true });
    go(0);
  }

  // ------------------------------------------------- Join Mailing List: Mailchimp form
  // While the form address in graph/cta.json is a placeholder nothing leaves the page.
  function initNl(form) {
    var wrap = form.closest('[data-nl-wrap]');
    var thanks = wrap.querySelector('[data-nl-thanks]');
    var placeholder = form.getAttribute('data-placeholder') === 'yes';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var trap = form.querySelector('.hp input');
      if (trap && trap.value) return;                       // a bot filled the trap
      function done() {
        form.hidden = true; thanks.hidden = false;
        if (placeholder) thanks.querySelector('[data-preview-note]').hidden = false;
        thanks.focus();
      }
      if (placeholder) { console.warn('Mailchimp address is a placeholder: nothing was sent.'); done(); return; }
      fetch(form.action, { method: 'POST', mode: 'no-cors', body: new FormData(form) }).then(done, done);
    });
  }

  // ------------------------------------------------------------------- go
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-gallery][data-lightbox]').forEach(initLightbox);
    initFade();
    initMenu();
    document.querySelectorAll('[data-slideshow]').forEach(initSlideshow);
    document.querySelectorAll('[data-cform]').forEach(initForm);
    document.querySelectorAll('[data-igs]').forEach(initIgs);
    document.querySelectorAll('[data-nl]').forEach(initNl);
  });
})();
