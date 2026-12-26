/* ============================================================================
 * A LIGA — Modo Roleta para Eventos de % Chance
 * Abre uma roleta esportiva central em Canvas proporcional à % real da carta,
 * gira com física de desaceleração + cliques sonoros, cai exatamente no
 * resultado sorteado pelo motor do jogo e desaparece automaticamente.
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__aligaRoulette) return;

  var LS_ROULETTE = 'aliga:roulette:enabled:v1';
  var enabled = true;
  try {
    var stored = localStorage.getItem(LS_ROULETTE);
    if (stored === '0') enabled = false;
  } catch (_) {}

  var spinning = false;
  var overlayEl = null;
  var audioCtx = null;

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isMuted() {
    return !!(window.__aligaFX && typeof window.__aligaFX.isMuted === 'function' && window.__aligaFX.isMuted());
  }

  function getAudio() {
    if (isMuted()) return null;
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

  function playTick(speedRatio) {
    var ac = getAudio();
    if (!ac) return;
    try {
      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920 + speedRatio * 340, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.025);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    } catch (_) {}
  }

  function playFailThud() {
    var ac = getAudio();
    if (!ac) return;
    try {
      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.34);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } catch (_) {}
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function drawWheel(canvas, angleRad, posFraction, posProb, negProb, landedOutcome) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssSize = 276;
    if (canvas.width !== cssSize * dpr) {
      canvas.width = cssSize * dpr;
      canvas.height = cssSize * dpr;
    }
    var c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssSize, cssSize);

    var cx = cssSize / 2;
    var cy = cssSize / 2;
    var outerR = cssSize / 2 - 10;
    var rimR = outerR - 8;

    var posSweep = Math.PI * 2 * posFraction;
    var negSweep = Math.PI * 2 - posSweep;

    c.save();
    c.translate(cx, cy);
    c.rotate(angleRad);

    // Positive (Success) Slice: starts at 0 -> posSweep
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rimR, 0, posSweep, false);
    c.closePath();
    c.fillStyle = landedOutcome === 'positive' ? '#22C55E' : '#15803D';
    c.fill();

    // Negative (Fail) Slice: starts at posSweep -> 2*PI
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rimR, posSweep, Math.PI * 2, false);
    c.closePath();
    c.fillStyle = landedOutcome === 'negative' ? '#EF4444' : '#B91C1C';
    c.fill();

    // Subtle radial athletic shading
    var shade = c.createRadialGradient(0, 0, 18, 0, 0, rimR);
    shade.addColorStop(0, 'rgba(0,0,0,0.32)');
    shade.addColorStop(0.68, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.28)');
    c.beginPath();
    c.arc(0, 0, rimR, 0, Math.PI * 2);
    c.fillStyle = shade;
    c.fill();

    // Crisp gold divider lines between slices
    c.strokeStyle = '#EAB308';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(rimR, 0);
    c.moveTo(0, 0);
    c.lineTo(Math.cos(posSweep) * rimR, Math.sin(posSweep) * rimR);
    c.stroke();

    // Labels centered inside each slice
    function drawSliceText(midAngle, pctText, subText) {
      c.save();
      c.rotate(midAngle);
      c.translate(rimR * 0.58, 0);
      c.rotate(Math.PI / 2);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#FFFFFF';
      c.font = '800 24px "Barlow Condensed", system-ui, sans-serif';
      c.fillText(pctText, 0, -8);
      c.font = '800 12px "Barlow Condensed", system-ui, sans-serif';
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillText(subText, 0, 11);
      c.restore();
    }

    if (posSweep > 0.45) drawSliceText(posSweep / 2, posProb + '%', 'SUCESSO');
    if (negSweep > 0.45) drawSliceText(posSweep + negSweep / 2, negProb + '%', 'FALHA');

    // Outer 3D forged metallic bezel & 24 brass pegs
    var bezelGrad = c.createLinearGradient(-outerR, -outerR, outerR, outerR);
    bezelGrad.addColorStop(0, '#3a4962');
    bezelGrad.addColorStop(0.45, '#17202e');
    bezelGrad.addColorStop(1, '#090d14');
    c.beginPath();
    c.arc(0, 0, outerR, 0, Math.PI * 2);
    c.lineWidth = 10;
    c.strokeStyle = bezelGrad;
    c.stroke();

    c.beginPath();
    c.arc(0, 0, outerR - 4.5, 0, Math.PI * 2);
    c.lineWidth = 2.5;
    c.strokeStyle = '#F5BE2C';
    c.stroke();

    var pegCount = 24;
    for (var i = 0; i < pegCount; i++) {
      var pa = (i / pegCount) * Math.PI * 2;
      var px = Math.cos(pa) * (outerR - 4.5);
      var py = Math.sin(pa) * (outerR - 4.5);
      c.beginPath();
      c.arc(px, py, 2.9, 0, Math.PI * 2);
      c.fillStyle = i % 2 === 0 ? '#FDE047' : '#F4F7FB';
      c.fill();
    }

    // Center 3D Raised Brass & Carbon Hub
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.6)';
    c.shadowBlur = 10;
    c.shadowOffsetY = 4;
    var hubGrad = c.createRadialGradient(-8, -8, 4, 0, 0, 30);
    hubGrad.addColorStop(0, '#293548');
    hubGrad.addColorStop(0.6, '#121824');
    hubGrad.addColorStop(1, '#070a0f');
    c.beginPath();
    c.arc(0, 0, 30, 0, Math.PI * 2);
    c.fillStyle = hubGrad;
    c.fill();
    c.lineWidth = 3.2;
    c.strokeStyle = '#F5BE2C';
    c.stroke();
    c.restore();

    c.fillStyle = '#FDE047';
    c.font = '800 16px "Teko", "Barlow Condensed", system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('A LIGA', 0, 1);

    c.restore();

    // Non-rotating studio glass specular gloss on top-left of wheel
    c.save();
    c.beginPath();
    c.arc(cx, cy, rimR, 0, Math.PI * 2);
    c.clip();
    var gloss = c.createRadialGradient(cx - rimR * 0.38, cy - rimR * 0.42, 8, cx - rimR * 0.25, cy - rimR * 0.28, rimR * 0.95);
    gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
    gloss.addColorStop(0.42, 'rgba(255,255,255,0.04)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gloss;
    c.fillRect(0, 0, cssSize, cssSize);
    c.restore();
  }

  function spin(opts, onDone) {
    if (!enabled || spinning) {
      if (typeof onDone === 'function') onDone();
      return;
    }

    opts = opts || {};
    var posProb = Math.max(5, Math.min(95, Math.round(Number(opts.posProb) || 50)));
    var negProb = Math.max(5, 100 - posProb);
    var posFraction = posProb / 100;
    var outcome = opts.outcome === 'negative' ? 'negative' : 'positive';
    var eventTitle = opts.eventTitle || 'Decisão na Sorte';
    var optionLabel = opts.optionLabel || '';
    var posDesc = opts.posDesc || 'Sucesso';
    var negDesc = opts.negDesc || 'Falha';

    spinning = true;

    // Create centered roulette overlay
    if (overlayEl && overlayEl.parentNode) overlayEl.parentNode.removeChild(overlayEl);
    overlayEl = document.createElement('div');
    overlayEl.className = 'aliga-roulette-overlay';
    overlayEl.setAttribute('role', 'dialog');
    overlayEl.setAttribute('aria-modal', 'true');
    overlayEl.setAttribute('aria-label', 'Roleta A Liga');

    overlayEl.innerHTML =
      '<div class="aliga-roulette-card">' +
        '<div class="aliga-roulette-head">' +
          '<p class="aliga-roulette-kicker">Modo Roleta · A Liga</p>' +
          '<h3 class="aliga-roulette-title">' + escapeHtml(eventTitle) + '</h3>' +
          (optionLabel ? '<p class="aliga-roulette-sub">' + escapeHtml(optionLabel) + '</p>' : '') +
        '</div>' +
        '<div class="aliga-roulette-stage">' +
          '<div class="aliga-roulette-pointer" aria-hidden="true"></div>' +
          '<canvas class="aliga-roulette-canvas"></canvas>' +
        '</div>' +
        '<div class="aliga-roulette-odds">' +
          '<div class="aliga-odd-pill is-pos"><strong>' + posProb + '%</strong><span>' + escapeHtml(posDesc) + '</span></div>' +
          '<div class="aliga-odd-pill is-neg"><strong>' + negProb + '%</strong><span>' + escapeHtml(negDesc) + '</span></div>' +
        '</div>' +
        '<div class="aliga-roulette-result" aria-live="polite">Girando a roleta...</div>' +
      '</div>';

    document.body.appendChild(overlayEl);

    var canvas = overlayEl.querySelector('.aliga-roulette-canvas');
    var pointerEl = overlayEl.querySelector('.aliga-roulette-pointer');
    var resultEl = overlayEl.querySelector('.aliga-roulette-result');

    // Calculate exact final rotation so the fixed top pointer (-PI/2) lands strictly inside the outcome slice.
    // Pointer angle in wheel-local coordinates is: localAngle = (-PI/2 - finalAngle) mod 2*PI
    // Positive slice is [0, posSweep], Negative slice is [posSweep, 2*PI].
    var posSweep = Math.PI * 2 * posFraction;
    var margin = Math.min(0.14, posSweep * 0.2, (Math.PI * 2 - posSweep) * 0.2);
    var targetLocal;
    if (outcome === 'positive') {
      targetLocal = margin + Math.random() * Math.max(0.05, posSweep - margin * 2);
    } else {
      targetLocal = posSweep + margin + Math.random() * Math.max(0.05, (Math.PI * 2 - posSweep) - margin * 2);
    }

    var startAngle = Math.random() * Math.PI * 2;
    var extraTurns = (8 + Math.floor(Math.random() * 2)) * Math.PI * 2;
    var baseFinal = -Math.PI / 2 - targetLocal;
    // Normalize baseFinal to be greater than startAngle + extraTurns
    var delta = ((baseFinal - startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    var totalDelta = extraTurns + delta;

    var duration = prefersReducedMotion() ? 500 : 4000;
    var holdMs = prefersReducedMotion() ? 650 : 1150;
    var startTime = performance.now();
    var lastPeg = -1;
    var suspenseShown = false;

    function finishSpin() {
      drawWheel(canvas, startAngle + totalDelta, posFraction, posProb, negProb, outcome);
      if (outcome === 'positive') {
        resultEl.className = 'aliga-roulette-result is-pos';
        resultEl.textContent = 'DEU BOM! · ' + posDesc;
        if (window.__aligaFX) {
          window.__aligaFX.confetti('small');
          window.__aligaFX.play('trophy');
        }
        if (navigator.vibrate) { try { navigator.vibrate(35); } catch (_) {} }
      } else {
        resultEl.className = 'aliga-roulette-result is-neg';
        resultEl.textContent = 'NÃO DEU! · ' + negDesc;
        playFailThud();
        if (navigator.vibrate) { try { navigator.vibrate([50, 30, 50]); } catch (_) {} }
      }

      setTimeout(function () {
        if (overlayEl) overlayEl.classList.add('is-closing');
        setTimeout(function () {
          if (overlayEl && overlayEl.parentNode) overlayEl.parentNode.removeChild(overlayEl);
          overlayEl = null;
          spinning = false;
          if (typeof onDone === 'function') onDone();
        }, 230);
      }, holdMs);
    }

    function frame(now) {
      var t = Math.min(1, (now - startTime) / duration);
      // Smooth 4-second deceleration for dramatic final-second suspense
      var eased = 1 - Math.pow(1 - t, 3.8);
      var currentAngle = startAngle + totalDelta * eased;

      if (!suspenseShown && t > 0.68 && t < 1) {
        suspenseShown = true;
        resultEl.textContent = 'Quase parando...';
      }

      var pegIndex = Math.floor((currentAngle / (Math.PI * 2)) * 24);
      if (pegIndex !== lastPeg && t < 0.995) {
        lastPeg = pegIndex;
        playTick(1 - t);
        if (pointerEl) {
          pointerEl.classList.remove('is-kick');
          void pointerEl.offsetWidth;
          pointerEl.classList.add('is-kick');
        }
      }

      drawWheel(canvas, currentAngle, posFraction, posProb, negProb, null);

      if (t < 1) {
        window.requestAnimationFrame(frame);
      } else {
        finishSpin();
      }
    }

    window.requestAnimationFrame(frame);
  }

  function toggle() {
    enabled = !enabled;
    try { localStorage.setItem(LS_ROULETTE, enabled ? '1' : '0'); } catch (_) {}
    window.dispatchEvent(new CustomEvent('aliga:roulette-change', { detail: { enabled: enabled } }));
    return enabled;
  }

  window.__aligaRoulette = {
    spin: spin,
    isEnabled: function () { return enabled; },
    isSpinning: function () { return spinning; },
    toggle: toggle,
    demo: function (outcome) {
      spin({
        eventTitle: 'Treino Extra',
        optionLabel: 'Aceitar desafio físico',
        posProb: 65,
        negProb: 35,
        posDesc: '+3 OVR',
        negDesc: '-2 OVR',
        outcome: outcome || (Math.random() < 0.65 ? 'positive' : 'negative')
      });
    }
  };
})();
