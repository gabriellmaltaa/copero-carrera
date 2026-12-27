/* ============================================================================
 * A LIGA — Engine de Efeitos de Conquista (Confete 60fps + Broadcast Banner + Web Audio)
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__aligaFX) return;

  var LS_MUTED = 'aliga:sfx:muted:v1';
  var muted = false;
  try { muted = localStorage.getItem(LS_MUTED) === '1'; } catch (_) {}

  var audioCtx = null;
  var canvas = null;
  var ctx = null;
  var particles = [];
  var rafId = 0;
  var stackEl = null;

  var COLORS = ['#EAB308', '#FACC15', '#F5F6F4', '#16A34A', '#CA8A04', '#FFFFFF'];

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function getAudio() {
    if (muted) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playTone(ac, freq, start, dur, gainVal, type) {
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gainVal, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  function playSound(kind) {
    var ac = getAudio();
    if (!ac) return;
    var t = ac.currentTime + 0.01;
    try {
      if (kind === 'kick') {
        // Punchy leather football kick thump + air whoosh
        var kOsc = ac.createOscillator();
        var kGain = ac.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(175, t);
        kOsc.frequency.exponentialRampToValueAtTime(44, t + 0.13);
        kGain.gain.setValueAtTime(0.0001, t);
        kGain.gain.exponentialRampToValueAtTime(0.24, t + 0.012);
        kGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        kOsc.connect(kGain);
        kGain.connect(ac.destination);
        kOsc.start(t);
        kOsc.stop(t + 0.18);
        playTone(ac, 320, t + 0.02, 0.11, 0.055, 'triangle');
        return;
      }
      if (kind === 'whistle') {
        // Referee kick-off whistle
        var osc = ac.createOscillator();
        var lfo = ac.createOscillator();
        var lfoGain = ac.createGain();
        var g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2650, t);
        osc.frequency.linearRampToValueAtTime(2820, t + 0.14);
        osc.frequency.linearRampToValueAtTime(2680, t + 0.34);
        lfo.frequency.setValueAtTime(34, t);
        lfoGain.gain.setValueAtTime(85, t);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
        g.gain.setValueAtTime(0.085, t + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t);
        lfo.start(t);
        osc.stop(t + 0.4);
        lfo.stop(t + 0.4);
        return;
      }
      if (kind === 'epic') {
        // Grand stadium fanfare (C5 - E5 - G5 - C6 brassy triad + shimmer)
        playTone(ac, 523.25, t, 0.22, 0.11, 'sawtooth');
        playTone(ac, 659.25, t + 0.11, 0.22, 0.11, 'sawtooth');
        playTone(ac, 783.99, t + 0.22, 0.26, 0.12, 'sawtooth');
        playTone(ac, 1046.5, t + 0.34, 0.65, 0.14, 'triangle');
        playTone(ac, 523.25, t + 0.34, 0.65, 0.08, 'triangle');
        playTone(ac, 783.99, t + 0.34, 0.65, 0.08, 'triangle');
        return;
      }
      if (kind === 'trophy') {
        // Crisp celebratory chime arpeggio
        playTone(ac, 587.33, t, 0.16, 0.1, 'triangle');
        playTone(ac, 739.99, t + 0.09, 0.18, 0.1, 'triangle');
        playTone(ac, 880.0, t + 0.18, 0.42, 0.12, 'triangle');
        return;
      }
      // pitch / milestone chime
      playTone(ac, 523.25, t, 0.14, 0.08, 'triangle');
      playTone(ac, 659.25, t + 0.08, 0.24, 0.09, 'triangle');
    } catch (_) {}
  }

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return;
    canvas = document.createElement('canvas');
    canvas.id = 'aliga-fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resizeCanvas();
  }

  function resizeCanvas() {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas, { passive: true });

  function launchConfetti(intensity) {
    if (prefersReducedMotion()) return;
    ensureCanvas();
    var w = window.innerWidth;
    var h = window.innerHeight;
    var count = intensity === 'epic' ? 115 : (intensity === 'medium' ? 68 : 40);

    for (var i = 0; i < count; i++) {
      var fromLeft = i % 2 === 0;
      var spreadAngle = fromLeft
        ? (-Math.PI / 2.6) + (Math.random() - 0.5) * 0.85
        : (-Math.PI + Math.PI / 2.6) + (Math.random() - 0.5) * 0.85;
      var speed = (intensity === 'epic' ? 11 : 8.5) + Math.random() * 8.5;
      particles.push({
        x: fromLeft ? w * (0.08 + Math.random() * 0.18) : w * (0.74 + Math.random() * 0.18),
        y: h * (0.72 + Math.random() * 0.18),
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed - 2.5,
        size: 5 + Math.random() * 6,
        ratio: 0.45 + Math.random() * 0.45,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        life: 0,
        maxLife: 95 + Math.floor(Math.random() * 55)
      });
    }

    if (!rafId) tickConfetti();
  }

  function tickConfetti() {
    if (!ctx || !canvas) { rafId = 0; return; }
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life++;
      p.vx *= 0.985;
      p.vy += 0.32;
      p.vy *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;

      if (p.life > p.maxLife || p.y > h + 40) {
        particles.splice(i, 1);
        continue;
      }

      var alpha = p.life > p.maxLife - 24 ? (p.maxLife - p.life) / 24 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -(p.size * p.ratio) / 2, p.size, p.size * p.ratio);
      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = window.requestAnimationFrame(tickConfetti);
    } else {
      ctx.clearRect(0, 0, w, h);
      rafId = 0;
    }
  }

  function flashScreen() {
    if (prefersReducedMotion()) return;
    var el = document.createElement('div');
    el.className = 'aliga-fx-flash';
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 700);
  }

  function ensureStack() {
    if (stackEl && stackEl.isConnected) return stackEl;
    stackEl = document.createElement('div');
    stackEl.id = 'aliga-fx-stack';
    stackEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(stackEl);
    return stackEl;
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showBanner(opts) {
    var stack = ensureStack();
    while (stack.children.length >= 3) {
      stack.removeChild(stack.firstElementChild);
    }
    var card = document.createElement('div');
    var tierClass = opts.tier === 'epic' ? ' tier-epic' : (opts.tier === 'pitch' ? ' tier-pitch' : '');
    card.className = 'aliga-fx-banner' + tierClass;
    card.innerHTML =
      '<div class="aliga-fx-icon" aria-hidden="true">' + escapeHtml(opts.icon || '🏆') + '</div>' +
      '<div class="aliga-fx-body">' +
        '<p class="aliga-fx-kicker">' + escapeHtml(opts.kicker || 'Conquista A Liga') + '</p>' +
        '<p class="aliga-fx-title">' + escapeHtml(opts.title || 'Nova Conquista') + '</p>' +
        (opts.sub ? '<p class="aliga-fx-sub">' + escapeHtml(opts.sub) + '</p>' : '') +
      '</div>';

    var dismiss = function () {
      if (card.classList.contains('is-leaving')) return;
      card.classList.add('is-leaving');
      setTimeout(function () { if (card.parentNode) card.parentNode.removeChild(card); }, 260);
    };
    card.addEventListener('click', dismiss);
    stack.appendChild(card);
    setTimeout(dismiss, opts.duration || (opts.tier === 'epic' ? 5200 : 4000));
  }

  function celebrate(opts) {
    opts = opts || {};
    if (opts.confetti !== false) {
      launchConfetti(opts.tier === 'epic' ? 'epic' : (opts.confetti || 'medium'));
    }
    if (opts.tier === 'epic') {
      flashScreen();
      if (navigator.vibrate) {
        try { navigator.vibrate([45, 35, 90]); } catch (_) {}
      }
    } else if (navigator.vibrate) {
      try { navigator.vibrate(35); } catch (_) {}
    }
    if (opts.sound !== false) {
      playSound(opts.sound || (opts.tier === 'epic' ? 'epic' : 'trophy'));
    }
    if (opts.title) {
      showBanner(opts);
    }
  }

  function toggleSound() {
    muted = !muted;
    try { localStorage.setItem(LS_MUTED, muted ? '1' : '0'); } catch (_) {}
    if (!muted) playSound('pitch');
    window.dispatchEvent(new CustomEvent('aliga:sfx-change', { detail: { muted: muted } }));
    return muted;
  }

  // Unlock Web Audio silently on first user interaction
  var unlock = function () {
    if (!muted) getAudio();
    document.removeEventListener('pointerdown', unlock);
    document.removeEventListener('keydown', unlock);
  };
  document.addEventListener('pointerdown', unlock, { passive: true });
  document.addEventListener('keydown', unlock, { passive: true });

  window.__aligaFX = {
    celebrate: celebrate,
    confetti: launchConfetti,
    play: playSound,
    toggleSound: toggleSound,
    isMuted: function () { return muted; }
  };
})();
