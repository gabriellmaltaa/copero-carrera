/* ============================================================================
 * A LIGA — Acontecimentos Lendários (1 em 1.000 · 0,1% de chance real)
 * Integrado diretamente ao motor de criação de carreira (vr) e de temporadas (ql).
 * Quando sorteado, altera de verdade os atributos da carreira e exibe um card
 * cinematográfico exclusivo de raridade 1/1000.
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__aligaEvents) return;

  var LS_LEGEND_HISTORY = 'aliga:legendary:events:v1';
  var RARE_CHANCE = 0.001; // 1 em 1.000 (0,1%)

  var START_EVENTS = [
    {
      id: 'prodigy_80',
      odds: '1 EM 1.000',
      icon: '🌟',
      title: 'PRODÍGIO GERACIONAL',
      boost: 'INÍCIO COM 80 DE OVR',
      desc: 'Um fenômeno que surge uma vez por século! Você já estreia no profissional com 80 de OVR aos 16 anos.',
      apply: function (state) {
        if (!state || !state.player) return state;
        return Object.assign({}, state, {
          player: Object.assign({}, state.player, {
            overall: Math.max(80, state.player.overall || 50)
          })
        });
      }
    },
    {
      id: 'wonderkid_national',
      odds: '1 EM 1.000',
      icon: '⚡',
      title: 'JOIA DA SELEÇÃO NA BASE',
      boost: '76 OVR + CONVOCADO',
      desc: 'O técnico da Seleção principal se impressionou nos treinos! Você inicia com 76 de OVR e já convocado.',
      apply: function (state) {
        if (!state || !state.player) return state;
        return Object.assign({}, state, {
          hasNationalTeamCallup: true,
          player: Object.assign({}, state.player, {
            overall: Math.max(76, state.player.overall || 50)
          })
        });
      }
    }
  ];

  var TURN_EVENTS = [
    {
      id: 'phenom_leap',
      odds: '1 EM 1.000',
      icon: '⚡',
      title: 'EXPLOSÃO DE FENÔMENO',
      boost: '+8 DE OVR INSTANTÂNEO',
      desc: 'Uma evolução física e técnica fora da curva! O mundo inteiro se rende ao seu futebol.',
      apply: function (state) {
        if (!state || !state.player) return state;
        var nextOvr = Math.min(99, (state.player.overall || 70) + 8);
        var seasons = Array.isArray(state.seasons) ? state.seasons.slice() : [];
        if (seasons.length) {
          seasons[seasons.length - 1] = Object.assign({}, seasons[seasons.length - 1], { overall: nextOvr });
        }
        return Object.assign({}, state, {
          player: Object.assign({}, state.player, { overall: nextOvr }),
          seasons: seasons
        });
      }
    },
    {
      id: 'mythic_season',
      odds: '1 EM 1.000',
      icon: '🔥',
      title: 'TEMPORADA DOS RECORDES',
      boost: '+25 GOLS / +20 SG & +4 OVR',
      desc: 'Você quebrou recordes históricos em uma única temporada e entrou direto para o livro dos recordes!',
      apply: function (state) {
        if (!state || !state.player) return state;
        var pos = String(state.player.position || '').toUpperCase();
        var isGK = pos === 'GK' || pos === 'GOL' || pos === 'ARQ';
        var nextOvr = Math.min(99, (state.player.overall || 70) + 4);
        var totals = Object.assign({}, state.totals || {});
        if (isGK) totals.cleanSheets = (totals.cleanSheets || 0) + 20;
        else totals.goals = (totals.goals || 0) + 25;
        var seasons = Array.isArray(state.seasons) ? state.seasons.slice() : [];
        if (seasons.length) {
          var last = Object.assign({}, seasons[seasons.length - 1]);
          var st = Object.assign({}, last.stats || {});
          if (isGK) st.cleanSheets = (st.cleanSheets || 0) + 20;
          else st.goals = (st.goals || 0) + 25;
          last.stats = st;
          last.overall = nextOvr;
          seasons[seasons.length - 1] = last;
        }
        return Object.assign({}, state, {
          player: Object.assign({}, state.player, { overall: nextOvr }),
          totals: totals,
          seasons: seasons
        });
      }
    },
    {
      id: 'golden_touch',
      odds: '1 EM 1.000',
      icon: '👑',
      title: 'TOCADO PELOS DEUSES',
      boost: 'BOLA DE OURO + 5 OVR',
      desc: 'Uma sequência mágica em jogos decisivos garante uma Bola de Ouro lendária e +5 de OVR!',
      apply: function (state) {
        if (!state || !state.player) return state;
        var nextOvr = Math.min(99, (state.player.overall || 70) + 5);
        var seasons = Array.isArray(state.seasons) ? state.seasons.slice() : [];
        if (seasons.length) {
          var last = Object.assign({}, seasons[seasons.length - 1]);
          var aw = Array.isArray(last.awards) ? last.awards.slice() : [];
          if (aw.indexOf('ballon_dor') < 0) aw.push('ballon_dor');
          last.awards = aw;
          last.overall = nextOvr;
          seasons[seasons.length - 1] = last;
        }
        return Object.assign({}, state, {
          player: Object.assign({}, state.player, { overall: nextOvr }),
          seasons: seasons
        });
      }
    },
    {
      id: 'billion_star',
      odds: '1 EM 1.000',
      icon: '💎',
      title: 'FENÔMENO GLOBAL',
      boost: '+6 DE OVR · STATUS LENDA',
      desc: 'Estádios lotados em todos os continentes — sua aura em campo eleva seu nível em +6 de OVR!',
      apply: function (state) {
        if (!state || !state.player) return state;
        var nextOvr = Math.min(99, (state.player.overall || 70) + 6);
        var seasons = Array.isArray(state.seasons) ? state.seasons.slice() : [];
        if (seasons.length) {
          seasons[seasons.length - 1] = Object.assign({}, seasons[seasons.length - 1], { overall: nextOvr });
        }
        return Object.assign({}, state, {
          player: Object.assign({}, state.player, { overall: nextOvr }),
          seasons: seasons
        });
      }
    }
  ];

  var careerLegendaryIds = [];

  function recordDiscovery(ev) {
    if (!ev) return;
    if (careerLegendaryIds.indexOf(ev.id) < 0) careerLegendaryIds.push(ev.id);
    try {
      var hist = JSON.parse(localStorage.getItem(LS_LEGEND_HISTORY) || '{}');
      hist[ev.id] = { title: ev.title, boost: ev.boost, at: new Date().toISOString() };
      localStorage.setItem(LS_LEGEND_HISTORY, JSON.stringify(hist));
    } catch (_) {}
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var LEGEND_CREST_SVGS = {
    prodigy_80: '<svg viewBox="0 0 64 64" width="52" height="52" fill="none"><defs><linearGradient id="lg1" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FFF7CE"/><stop offset="48%" stop-color="#D3A837"/><stop offset="100%" stop-color="#8A6414"/></linearGradient></defs><polygon points="32,6 39.4,21.2 56.2,23.6 44,35.4 47,52 32,44.1 17,52 20,35.4 7.8,23.6 24.6,21.2" fill="url(#lg1)" stroke="#071626" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="31" r="7" fill="#027A46" stroke="#FFF7CE" stroke-width="2"/></svg>',
    wonderkid_national: '<svg viewBox="0 0 64 64" width="52" height="52" fill="none"><defs><linearGradient id="lg2" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FFF7CE"/><stop offset="50%" stop-color="#D3A837"/><stop offset="100%" stop-color="#8A6414"/></linearGradient></defs><path d="M36 6L16 35h15l-3 23 20-29H33l3-23z" fill="url(#lg2)" stroke="#071626" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    phenom_leap: '<svg viewBox="0 0 64 64" width="52" height="52" fill="none"><path d="M36 6L16 35h15l-3 23 20-29H33l3-23z" fill="#F2CF66" stroke="#071626" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    mythic_season: '<svg viewBox="0 0 64 64" width="52" height="52" fill="none"><path d="M32 6c3 11-9 17-9 27 0 5.5 4 9.5 9 9.5s9-4 9-9.5c0-3-1-5.5-2.5-8 8.5 5 14 13.5 14 23A20.5 20.5 0 0 1 11.5 39C11.5 24 23.5 15 32 6z" fill="#F2CF66" stroke="#071626" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    golden_touch: '<svg viewBox="0 0 64 64" width="52" height="52" fill="none"><path d="M10 46h44l-4-24-11 10-7-16-7 16-11-10-4 24z" fill="#F2CF66" stroke="#071626" stroke-width="2.5" stroke-linejoin="round"/><rect x="12" y="50" width="40" height="6" rx="3" fill="#027A46" stroke="#F2CF66" stroke-width="2"/></svg>',
    billion_star: '<svg viewBox="0 0 64 64" width="52" height="52" fill="none"><polygon points="32,8 52,24 32,56 12,24" fill="#F2CF66" stroke="#071626" stroke-width="2.5" stroke-linejoin="round"/><path d="M12 24h40M32 8l-9 16 9 32 9-32-9-16z" stroke="#071626" stroke-width="2"/></svg>'
  };

  function showLegendaryModal(ev) {
    if (!ev) return;
    var existing = document.querySelector('.aliga-legend-overlay');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    var crestSvg = LEGEND_CREST_SVGS[ev.id] || LEGEND_CREST_SVGS.prodigy_80;
    var overlay = document.createElement('div');
    overlay.className = 'aliga-legend-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Acontecimento Lendário');
    overlay.innerHTML =
      '<div class="aliga-legend-card">' +
        '<div class="aliga-legend-pill">✦ ACONTECIMENTO LENDÁRIO · ' + escapeHtml(ev.odds) + ' ✦</div>' +
        '<div class="aliga-legend-icon" aria-hidden="true">' +
          '<div class="aliga-legend-halo"></div>' +
          '<span class="aliga-legend-crest-svg">' + crestSvg + '</span>' +
        '</div>' +
        '<h2 class="aliga-legend-title">' + escapeHtml(ev.title) + '</h2>' +
        '<div class="aliga-legend-boost">' + escapeHtml(ev.boost) + '</div>' +
        '<p class="aliga-legend-desc">' + escapeHtml(ev.desc) + '</p>' +
        '<p class="aliga-legend-unlock">Card raríssimo <strong>1 em 1.000</strong> desbloqueado nesta carreira!</p>' +
        '<button type="button" class="aliga-legend-btn">Continuar Carreira</button>' +
      '</div>';

    var close = function () {
      overlay.classList.add('is-closing');
      setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 220);
    };
    overlay.querySelector('.aliga-legend-btn').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);

    if (window.__aligaMotion && typeof window.__aligaMotion.mountLegendaryHalo === 'function') {
      window.__aligaMotion.mountLegendaryHalo(overlay.querySelector('.aliga-legend-halo'));
    }

    if (window.__aligaFX) {
      // Trigger confetti + stadium flash + epic fanfare WITHOUT duplicating a colliding toast above the modal
      window.__aligaFX.celebrate({
        tier: 'epic',
        sound: 'epic',
        confetti: 'epic'
      });
    }
  }

  function onCareerStart(nextState) {
    careerLegendaryIds = [];
    if (!nextState || !nextState.player) return nextState;
    if (Math.random() < RARE_CHANCE) {
      var ev = START_EVENTS[Math.floor(Math.random() * START_EVENTS.length)];
      var modified = ev.apply(nextState);
      recordDiscovery(ev);
      setTimeout(function () { showLegendaryModal(ev); }, 280);
      return modified;
    }
    return nextState;
  }

  function onTurnResult(prevState, nextState) {
    if (!nextState || !nextState.player || nextState.phase === 'summary') return nextState;
    if (prevState && prevState.phase !== 'career') return nextState;
    if (Math.random() < RARE_CHANCE) {
      var ev = TURN_EVENTS[Math.floor(Math.random() * TURN_EVENTS.length)];
      var modified = ev.apply(nextState);
      recordDiscovery(ev);
      setTimeout(function () { showLegendaryModal(ev); }, 650);
      return modified;
    }
    return nextState;
  }

  window.__aligaEvents = {
    onCareerStart: onCareerStart,
    onTurnResult: onTurnResult,
    hasCareerLegendary: function () { return careerLegendaryIds.length > 0; },
    getCareerLegendaries: function () { return careerLegendaryIds.slice(); },
    allEvents: START_EVENTS.concat(TURN_EVENTS),
    demo: function (id) {
      var all = START_EVENTS.concat(TURN_EVENTS);
      var ev = all.find(function (x) { return x.id === id; }) || START_EVENTS[0];
      showLegendaryModal(ev);
    }
  };
})();
