/* ============================================================================
 * A LIGA — Motion & Vector Stage Engine
 * Integrates Two.js (procedural pitch geometry & championship halo),
 * Anime.js v5 (spring choreography & staggered reveals), and
 * Ola (real-time scoreboard numeric interpolation).
 * Follows affectUI & Remotion principles: one focal motion per zone,
 * GPU transform/opacity only, instant snap under prefers-reduced-motion.
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__aligaMotion) return;

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function hasAnime() {
    return !!(window.anime && typeof window.anime.animate === 'function');
  }

  function hasTwo() {
    return typeof window.Two === 'function';
  }

  function hasOla() {
    return typeof window.Ola === 'function';
  }

  /* ---------- 1. Two.js Procedural Pitch & Championship Filigree ---------- */
  var introTwoInstance = null;

  function mountIntroPitchVector() {
    if (reducedMotion() || !hasTwo()) return;
    var intro = document.querySelector('[data-career-phase="intro"]');
    if (!intro || intro.dataset.aligaTwoMounted === '1') return;
    intro.dataset.aligaTwoMounted = '1';

    var host = document.createElement('div');
    host.className = 'aliga-two-pitch-layer';
    host.setAttribute('aria-hidden', 'true');
    intro.insertBefore(host, intro.firstChild);

    try {
      var w = Math.max(640, intro.clientWidth || window.innerWidth || 1024);
      var h = Math.max(420, intro.clientHeight || 580);
      var two = new window.Two({
        type: window.Two.Types.svg,
        width: w,
        height: h,
        autostart: true
      }).appendTo(host);
      introTwoInstance = two;

      var goldStroke = 'rgba(211, 168, 55, 0.24)';
      var emeraldStroke = 'rgba(5, 158, 91, 0.26)';
      var chalkStroke = 'rgba(245, 246, 238, 0.12)';

      // Tactical outer touchline frame & half-field meridian
      var padX = Math.round(w * 0.04);
      var padY = Math.round(h * 0.06);
      var field = two.makeRoundedRectangle(w / 2, h / 2, w - padX * 2, h - padY * 2, 18);
      field.noFill();
      field.stroke = chalkStroke;
      field.linewidth = 1.25;

      // Center circle & inner brass tactical ring aligned right toward hero showcase
      var cx = w >= 900 ? Math.round(w * 0.72) : Math.round(w * 0.5);
      var cy = w >= 900 ? Math.round(h * 0.48) : Math.round(h * 0.42);
      var rMain = w >= 900 ? 156 : 112;

      var ringOuter = two.makeCircle(cx, cy, rMain);
      ringOuter.noFill();
      ringOuter.stroke = goldStroke;
      ringOuter.linewidth = 1.4;
      ringOuter.ending = 0;

      var ringInner = two.makeCircle(cx, cy, Math.round(rMain * 0.72));
      ringInner.noFill();
      ringInner.stroke = emeraldStroke;
      ringInner.linewidth = 1.25;
      ringInner.dashes = [8, 8];

      var diagArc = two.makeArcSegment(cx, cy, rMain + 18, rMain + 19, -Math.PI * 0.85, -Math.PI * 0.15, 28);
      diagArc.noFill();
      diagArc.stroke = 'rgba(242, 207, 102, 0.36)';
      diagArc.linewidth = 1.6;

      var progress = 0;
      two.bind('update', function (_fc, delta) {
        if (!host.isConnected) {
          try { two.dispose(); } catch (_) {}
          return;
        }
        var dt = Math.min(40, delta || 16);
        if (progress < 1) {
          progress = Math.min(1, progress + dt / 1100);
          ringOuter.ending = 1 - Math.pow(1 - progress, 3);
        }
        ringInner.rotation += dt * 0.00018;
        diagArc.rotation -= dt * 0.00024;
      });
    } catch (_) {}
  }

  function mountLegendaryHalo(container) {
    if (!container || reducedMotion() || !hasTwo() || container.dataset.aligaHaloDone === '1') return;
    container.dataset.aligaHaloDone = '1';
    try {
      var size = 180;
      var two = new window.Two({
        type: window.Two.Types.svg,
        width: size,
        height: size,
        autostart: true
      }).appendTo(container);

      var group = two.makeGroup();
      group.translation.set(size / 2, size / 2);

      for (var i = 0; i < 16; i++) {
        var ang = (i / 16) * Math.PI * 2;
        var r1 = i % 2 === 0 ? 40 : 48;
        var r2 = i % 2 === 0 ? 82 : 70;
        var ray = two.makeLine(
          Math.cos(ang) * r1, Math.sin(ang) * r1,
          Math.cos(ang) * r2, Math.sin(ang) * r2
        );
        ray.stroke = i % 2 === 0 ? 'rgba(242, 207, 102, 0.52)' : 'rgba(5, 158, 91, 0.45)';
        ray.linewidth = i % 2 === 0 ? 2 : 1.4;
        ray.cap = 'round';
        group.add(ray);
      }

      var haloCircle = two.makeCircle(0, 0, 56);
      haloCircle.noFill();
      haloCircle.stroke = 'rgba(211, 168, 55, 0.44)';
      haloCircle.linewidth = 1.5;
      haloCircle.dashes = [6, 6];
      group.add(haloCircle);

      two.bind('update', function (_fc, delta) {
        if (!container.isConnected) {
          try { two.dispose(); } catch (_) {}
          return;
        }
        var dt = Math.min(40, delta || 16);
        group.rotation += dt * 0.00045;
      });
    } catch (_) {}
  }

  /* ---------- 2. Anime.js v5 Choreography & Micro-Springs ---------- */
  function animateIntroEntrance() {
    if (reducedMotion() || !hasAnime()) return;
    var intro = document.querySelector('[data-career-phase="intro"]');
    if (!intro || intro.dataset.aligaAnimeIntro === '1') return;
    intro.dataset.aligaAnimeIntro = '1';

    try {
      var leftEls = intro.querySelectorAll('.lg\\:col-span-7 p.uppercase, .lg\\:col-span-7 h1, .lg\\:col-span-7 p:not(.uppercase), .lg\\:col-span-7 [role="radiogroup"] button, .lg\\:col-span-7 .flex.flex-col.justify-center.gap-3.pt-2');
      if (leftEls && leftEls.length) {
        window.anime.animate(leftEls, {
          opacity: [0.01, 1],
          translateY: [14, 0],
          delay: window.anime.stagger(55, { start: 40 }),
          duration: 520,
          ease: 'outExpo'
        });
      }
      var heroBox = intro.querySelector('.lg\\:col-span-5 > div');
      if (heroBox) {
        window.anime.animate(heroBox, {
          opacity: [0.01, 1],
          scale: [0.94, 1],
          duration: 620,
          delay: 120,
          ease: 'outExpo'
        });
      }
    } catch (_) {}
  }

  function animateOfferAndDecisionCards() {
    if (reducedMotion() || !hasAnime()) return;
    var career = document.querySelector('[data-career-phase="career"]');
    if (!career) return;

    try {
      // Stagger interactive choice cards / club offers only once per mount
      var btns = career.querySelectorAll('section button:not([data-aliga-card-anim])');
      var list = [];
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        if (!b.closest('.aliga-gazeta') && b.offsetHeight >= 36) {
          b.dataset.aligaCardAnim = '1';
          list.push(b);
        }
      }
      if (list.length > 0 && list.length <= 8) {
        window.anime.animate(list, {
          opacity: [0, 1],
          translateY: [12, 0],
          scale: [0.97, 1],
          delay: window.anime.stagger(55),
          duration: 380,
          ease: 'outExpo'
        });
      }
    } catch (_) {}
  }

  function animateListRows(selector) {
    if (reducedMotion() || !hasAnime()) return;
    try {
      var rows = document.querySelectorAll(selector + ':not([data-aliga-row-anim])');
      if (!rows.length) return;
      var batch = [];
      for (var i = 0; i < rows.length; i++) {
        rows[i].dataset.aligaRowAnim = '1';
        if (i < 16) batch.push(rows[i]);
      }
      if (batch.length) {
        window.anime.animate(batch, {
          opacity: [0, 1],
          translateX: [-10, 0],
          delay: window.anime.stagger(32),
          duration: 340,
          ease: 'outExpo'
        });
      }
    } catch (_) {}
  }

  function pulseElement(el) {
    if (!el || reducedMotion() || !hasAnime()) return;
    try {
      window.anime.animate(el, {
        scale: [0.96, 1.03, 1],
        duration: 340,
        ease: 'outBack(1.8)'
      });
    } catch (_) {}
  }

  /* ---------- 3. Ola Real-Time Scoreboard Odometer ---------- */
  var statTrackers = new WeakMap();

  function trackStatNode(el, prefix, suffix) {
    if (!el || reducedMotion() || !hasOla()) return;
    var raw = String(el.textContent || '').trim();
    var m = raw.match(/^([^0-9-]*)(-?\d+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    var targetVal = Number(m[2]);
    if (!Number.isFinite(targetVal)) return;

    var prev = statTrackers.get(el);
    if (!prev) {
      statTrackers.set(el, { lastTarget: targetVal, current: targetVal });
      return;
    }
    if (prev.lastTarget === targetVal) return;

    var fromVal = prev.current;
    prev.lastTarget = targetVal;
    var pre = prefix != null ? prefix : m[1];
    var suf = suffix != null ? suffix : m[3];
    var isInt = m[2].indexOf('.') < 0;

    try {
      var ola = window.Ola({ val: fromVal }, 420);
      ola.val = targetVal;
      var start = performance.now();
      function step(now) {
        if (!el.isConnected) return;
        // Stop cleanly if React overwrote with non-numeric label
        var p = Math.min(1, (now - start) / 440);
        var cur = Number(ola.val);
        prev.current = cur;
        var formatted = isInt ? String(Math.round(cur)) : cur.toFixed(1);
        el.textContent = pre + formatted + suf;
        if (p < 1 && Math.abs(cur - targetVal) > 0.05) {
          window.requestAnimationFrame(step);
        } else {
          prev.current = targetVal;
          el.textContent = pre + m[2] + suf;
        }
      }
      // Also bump parent stat badge subtly
      pulseElement(el.closest('[class*="rounded-"]') || el.parentElement);
      window.requestAnimationFrame(step);
    } catch (_) {}
  }

  function scanAnimatedStats() {
    var career = document.querySelector('[data-career-phase="career"]');
    if (!career) return;
    var ovrSpan = career.querySelector('div[class*="from-"] > span:nth-child(2)');
    if (ovrSpan) trackStatNode(ovrSpan, '', '');
  }

  /* ---------- Interactive Tactile Press Delegation ---------- */
  document.addEventListener('click', function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest('[data-career-phase="intro"] [role="radio"], [data-career-phase="identity"] .from-emerald-950 button') : null;
    if (btn) pulseElement(btn);
  }, { passive: true });

  /* ---------- Main Lifecycle Sync ---------- */
  function sync() {
    mountIntroPitchVector();
    animateIntroEntrance();
    animateOfferAndDecisionCards();
    animateListRows('.cr-row');
    animateListRows('.aliga-mission-item');
    var legHalo = document.querySelector('.aliga-legend-halo');
    if (legHalo) mountLegendaryHalo(legHalo);
    scanAnimatedStats();
  }

  var scheduled = false;
  function scheduleSync() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(function () {
      scheduled = false;
      sync();
    });
  }

  if (document.body) {
    var mo = new MutationObserver(scheduleSync);
    mo.observe(document.body, { childList: true, subtree: true });
    sync();
  } else {
    document.addEventListener('DOMContentLoaded', sync);
  }

  window.addEventListener('aliga:state', function () {
    setTimeout(sync, 40);
  });

  function animateModal(backdropEl) {
    if (!backdropEl || reducedMotion() || !hasAnime()) return;
    var box = backdropEl.querySelector('.aliga-modal-box, .cr-modal, .aliga-legend-card, .aliga-auth-box');
    if (!box) return;
    try {
      window.anime.animate(box, {
        opacity: [0, 1],
        scale: [0.94, 1],
        translateY: [10, 0],
        duration: 360,
        ease: 'outExpo'
      });
    } catch (_) {}
  }

  window.__aligaMotion = {
    sync: sync,
    pulse: pulseElement,
    mountLegendaryHalo: mountLegendaryHalo,
    animateListRows: animateListRows,
    animateModal: animateModal
  };
})();
