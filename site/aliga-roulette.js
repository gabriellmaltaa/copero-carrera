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

  var crestImg = null;
  try {
    crestImg = new Image();
    crestImg.src = '/media/hud/aliga-crest-3d.webp';
  } catch (_) {}

  function drawWheel(canvas, angleRad, posFraction, posProb, negProb, landedOutcome) {
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    var cssSize = Math.round(canvas.clientWidth || 288);
    if (cssSize < 180) cssSize = 288;
    var targetPx = Math.round(cssSize * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }
    var c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssSize, cssSize);

    var cx = cssSize / 2;
    var cy = cssSize / 2;
    var outerR = cssSize / 2 - 8;
    var rimR = outerR - 11;

    var posSweep = Math.PI * 2 * posFraction;
    var negSweep = Math.PI * 2 - posSweep;

    c.save();
    c.translate(cx, cy);
    c.rotate(angleRad);

    // 1. Positive (Success) Slice — Rich A Liga Emerald Gradient
    var posGrad = c.createRadialGradient(0, 0, 14, 0, 0, rimR);
    if (landedOutcome === 'positive') {
      posGrad.addColorStop(0, '#34D399');
      posGrad.addColorStop(0.55, '#059669');
      posGrad.addColorStop(1, '#02683B');
    } else {
      posGrad.addColorStop(0, '#10B981');
      posGrad.addColorStop(0.6, '#027A46');
      posGrad.addColorStop(1, '#014728');
    }
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rimR, 0, posSweep, false);
    c.closePath();
    c.fillStyle = posGrad;
    c.fill();

    // 2. Negative (Fail) Slice — Deep Stadium Crimson Gradient
    var negGrad = c.createRadialGradient(0, 0, 14, 0, 0, rimR);
    if (landedOutcome === 'negative') {
      negGrad.addColorStop(0, '#FB7185');
      negGrad.addColorStop(0.55, '#E11D48');
      negGrad.addColorStop(1, '#881337');
    } else {
      negGrad.addColorStop(0, '#E11D48');
      negGrad.addColorStop(0.62, '#9F1239');
      negGrad.addColorStop(1, '#580B22');
    }
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rimR, posSweep, Math.PI * 2, false);
    c.closePath();
    c.fillStyle = negGrad;
    c.fill();

    // 3. Subtle radial pitch-stripe sheen inside slices
    c.save();
    c.beginPath();
    c.arc(0, 0, rimR, 0, Math.PI * 2);
    c.clip();
    var stripeCount = 12;
    for (var s = 0; s < stripeCount; s += 2) {
      var a0 = (s / stripeCount) * Math.PI * 2;
      var a1 = ((s + 1) / stripeCount) * Math.PI * 2;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, rimR, a0, a1);
      c.closePath();
      c.fillStyle = 'rgba(255,255,255,0.035)';
      c.fill();
    }
    // Inner & outer depth vignette
    var shade = c.createRadialGradient(0, 0, 22, 0, 0, rimR);
    shade.addColorStop(0, 'rgba(6, 20, 34, 0.36)');
    shade.addColorStop(0.55, 'rgba(6, 20, 34, 0)');
    shade.addColorStop(1, 'rgba(4, 12, 22, 0.34)');
    c.fillStyle = shade;
    c.fillRect(-rimR, -rimR, rimR * 2, rimR * 2);
    c.restore();

    // 4. Precision Inner Tick Ring (60 ticks)
    for (var tk = 0; tk < 60; tk++) {
      var ta = (tk / 60) * Math.PI * 2;
      var isMajor = tk % 5 === 0;
      var rIn = rimR - (isMajor ? 8 : 4.5);
      c.beginPath();
      c.moveTo(Math.cos(ta) * rIn, Math.sin(ta) * rIn);
      c.lineTo(Math.cos(ta) * (rimR - 1), Math.sin(ta) * (rimR - 1));
      c.strokeStyle = isMajor ? 'rgba(242, 207, 102, 0.72)' : 'rgba(245, 246, 238, 0.25)';
      c.lineWidth = isMajor ? 1.6 : 1;
      c.stroke();
    }

    // 5. Crisp Liquid-Gold Slice Dividers with Dark Bevel
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(4, 12, 22, 0.65)';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(rimR, 0);
    c.moveTo(0, 0);
    c.lineTo(Math.cos(posSweep) * rimR, Math.sin(posSweep) * rimR);
    c.stroke();

    var divGrad = c.createLinearGradient(-rimR, -rimR, rimR, rimR);
    divGrad.addColorStop(0, '#F7DF8A');
    divGrad.addColorStop(0.5, '#D3A837');
    divGrad.addColorStop(1, '#F2CF66');
    c.strokeStyle = divGrad;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(rimR, 0);
    c.moveTo(0, 0);
    c.lineTo(Math.cos(posSweep) * rimR, Math.sin(posSweep) * rimR);
    c.stroke();

    // 6. Labels centered inside each slice with crisp text shadow
    function drawSliceText(midAngle, pctText, subText) {
      c.save();
      c.rotate(midAngle);
      c.translate(rimR * 0.58, 0);
      c.rotate(Math.PI / 2);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.shadowColor = 'rgba(4, 12, 22, 0.75)';
      c.shadowBlur = 6;
      c.shadowOffsetY = 2;
      c.fillStyle = '#F5F6EE';
      c.font = '800 ' + Math.round(cssSize * 0.088) + 'px "Barlow Condensed", system-ui, sans-serif';
      c.fillText(pctText, 0, -8);
      c.font = '800 ' + Math.round(cssSize * 0.043) + 'px "Space Grotesk", system-ui, sans-serif';
      c.fillStyle = 'rgba(245, 246, 238, 0.92)';
      c.fillText(subText, 0, 11);
      c.restore();
    }

    if (posSweep > 0.45) drawSliceText(posSweep / 2, posProb + '%', 'SUCESSO');
    if (negSweep > 0.45) drawSliceText(posSweep + negSweep / 2, negProb + '%', 'FALHA');

    // 7. Outer 3D Forged Navy-Carbon & Championship Gold Bezel
    var bezelGrad = c.createLinearGradient(-outerR, -outerR, outerR, outerR);
    bezelGrad.addColorStop(0, '#1D3E61');
    bezelGrad.addColorStop(0.5, '#0C243C');
    bezelGrad.addColorStop(1, '#05101D');
    c.beginPath();
    c.arc(0, 0, outerR - 1, 0, Math.PI * 2);
    c.lineWidth = 12;
    c.strokeStyle = bezelGrad;
    c.stroke();

    // Outer & inner gold championship rings
    var goldRing = c.createLinearGradient(-outerR, -outerR, outerR, outerR);
    goldRing.addColorStop(0, '#F7DF8A');
    goldRing.addColorStop(0.45, '#D3A837');
    goldRing.addColorStop(0.75, '#9E781C');
    goldRing.addColorStop(1, '#F2CF66');

    c.beginPath();
    c.arc(0, 0, outerR + 3.5, 0, Math.PI * 2);
    c.lineWidth = 1.8;
    c.strokeStyle = goldRing;
    c.stroke();

    c.beginPath();
    c.arc(0, 0, rimR + 0.8, 0, Math.PI * 2);
    c.lineWidth = 2.2;
    c.strokeStyle = goldRing;
    c.stroke();

    // 8. 24 Specular 3D Brass & Pearl Pegs
    var pegCount = 24;
    var pegR = outerR - 1;
    for (var i = 0; i < pegCount; i++) {
      var pa = (i / pegCount) * Math.PI * 2;
      var px = Math.cos(pa) * pegR;
      var py = Math.sin(pa) * pegR;
      var pGrad = c.createRadialGradient(px - 1, py - 1, 0.4, px, py, 3.3);
      if (i % 2 === 0) {
        pGrad.addColorStop(0, '#FFF8D6');
        pGrad.addColorStop(0.55, '#F2CF66');
        pGrad.addColorStop(1, '#9E781C');
      } else {
        pGrad.addColorStop(0, '#FFFFFF');
        pGrad.addColorStop(0.6, '#CBD8E6');
        pGrad.addColorStop(1, '#475569');
      }
      c.beginPath();
      c.arc(px, py, 3.1, 0, Math.PI * 2);
      c.fillStyle = pGrad;
      c.fill();
    }

    // 9. Center 3D Raised Championship Medallion with Official A Liga Crest
    var hubR = Math.round(cssSize * 0.118);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.72)';
    c.shadowBlur = 12;
    c.shadowOffsetY = 4;
    var hubGrad = c.createRadialGradient(-hubR * 0.25, -hubR * 0.25, 3, 0, 0, hubR);
    hubGrad.addColorStop(0, '#183C61');
    hubGrad.addColorStop(0.62, '#0C243C');
    hubGrad.addColorStop(1, '#061422');
    c.beginPath();
    c.arc(0, 0, hubR, 0, Math.PI * 2);
    c.fillStyle = hubGrad;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = goldRing;
    c.stroke();
    c.restore();

    if (crestImg && crestImg.complete && crestImg.naturalWidth > 0) {
      var imgSize = hubR * 1.42;
      c.drawImage(crestImg, -imgSize / 2, -imgSize / 2 + 1, imgSize, imgSize);
    } else {
      c.fillStyle = '#F2CF66';
      c.font = '800 15px "Barlow Condensed", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('A LIGA', 0, 1);
    }

    c.restore();

    // 10. Non-rotating Studio Glass Specular Gloss
    c.save();
    c.beginPath();
    c.arc(cx, cy, rimR, 0, Math.PI * 2);
    c.clip();
    var gloss = c.createRadialGradient(cx - rimR * 0.36, cy - rimR * 0.42, 6, cx - rimR * 0.22, cy - rimR * 0.26, rimR * 0.92);
    gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
    gloss.addColorStop(0.4, 'rgba(255,255,255,0.04)');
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
          '<p class="aliga-roulette-kicker"><span class="aliga-roul-bar" aria-hidden="true"></span>MODO ROLETA · A LIGA</p>' +
          '<h3 class="aliga-roulette-title">' + escapeHtml(eventTitle) + '</h3>' +
          (optionLabel ? '<p class="aliga-roulette-sub">' + escapeHtml(optionLabel) + '</p>' : '') +
        '</div>' +
        '<div class="aliga-roulette-stage">' +
          '<div class="aliga-roulette-halo" aria-hidden="true"></div>' +
          '<div class="aliga-roulette-pointer" aria-hidden="true">' +
            '<svg viewBox="0 0 36 42" width="32" height="38" fill="none">' +
              '<defs>' +
                '<linearGradient id="aliga-ptr-gold" x1="0" y1="0" x2="36" y2="42" gradientUnits="userSpaceOnUse">' +
                  '<stop offset="0%" stop-color="#FFF5C0"/>' +
                  '<stop offset="45%" stop-color="#D3A837"/>' +
                  '<stop offset="100%" stop-color="#8A6414"/>' +
                '</linearGradient>' +
              '</defs>' +
              '<path d="M18 40L4 12C2.5 8.5 5 4 9 4H27C31 4 33.5 8.5 32 12L18 40Z" fill="url(#aliga-ptr-gold)" stroke="#071626" stroke-width="2.5"/>' +
              '<circle cx="18" cy="13" r="4.5" fill="#027A46" stroke="#F5F6EE" stroke-width="1.6"/>' +
            '</svg>' +
          '</div>' +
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
