/* ============================================================================
 * A LIGA — Recursos Exclusivos:
 *   1) Desafios A Liga (8 missões permanentes com progresso ao vivo + efeitos)
 *   2) Detector Automático de Conquistas, Títulos, Prêmios e Marcos da Carreira
 *   3) Gazeta da Liga (Manchetes dinâmicas de futebol reagindo à sua carreira)
 *   4) Carta Colecionável "A Liga Card" (Gerador HD em Canvas + Download PNG)
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__aligaFeatures) return;

  var LS_MISSIONS = 'aliga:missions:v1';

  var MISSIONS = [
    {
      id: 'first_trophy',
      icon: '🏆',
      name: 'Primeiro Caneco',
      desc: 'Levante seu 1º título profissional na carreira.',
      check: function (s) { return countTrophies(s) >= 1; }
    },
    {
      id: 'century_goals',
      icon: '⚽',
      name: 'Artilheiro Centenário',
      desc: 'Marque 100 gols na carreira (ou 80 jogos sem sofrer gol como goleiro).',
      check: function (s) {
        var t = s.totals || {};
        return isGKState(s) ? (t.cleanSheets || 0) >= 80 : (t.goals || 0) >= 100;
      }
    },
    {
      id: 'legend_300',
      icon: '🔥',
      name: 'Lenda dos 300',
      desc: 'Chegue a 300 gols na carreira (ou 180 jogos sem sofrer gol como goleiro).',
      check: function (s) {
        var t = s.totals || {};
        return isGKState(s) ? (t.cleanSheets || 0) >= 180 : (t.goals || 0) >= 300;
      }
    },
    {
      id: 'national_pillar',
      icon: '🇧🇷',
      name: 'Dono da Seleção',
      desc: 'Dispute 30 ou mais jogos pela Seleção Nacional.',
      check: function (s) { return getNationalCaps(s) >= 30; }
    },
    {
      id: 'continental_king',
      icon: '⭐',
      name: 'Rei do Continente',
      desc: 'Conquiste a Libertadores ou a Champions League.',
      check: function (s) { return hasTrophyKey(s, 'continental_primary'); }
    },
    {
      id: 'world_glory',
      icon: '🌍',
      name: 'Glória Mundial',
      desc: 'Vença a Copa do Mundo ou o Mundial de Clubes.',
      check: function (s) { return hasTrophyKey(s, 'world_cup') || hasTrophyKey(s, 'club_world_cup'); }
    },
    {
      id: 'elite_90',
      icon: '👑',
      name: 'Craque 90+',
      desc: 'Atinja Overall 90 ou superior no auge da carreira.',
      check: function (s) { return getPeakOverall(s) >= 90; }
    },
    {
      id: 'trophy_cabinet',
      icon: '🥇',
      name: 'Prateleira Cheia',
      desc: 'Acumule 10 ou mais títulos em uma única carreira.',
      check: function (s) { return countTrophies(s) >= 10; }
    }
  ];

  var TROPHY_LABELS = {
    world_cup: { label: 'Copa do Mundo', epic: true, icon: '🌍' },
    club_world_cup: { label: 'Mundial de Clubes', epic: true, icon: '🌍' },
    continental_primary: { label: 'Título Continental', epic: true, icon: '🏆' },
    continental_secondary: { label: 'Copa Continental', epic: false, icon: '🏆' },
    national_continental: { label: 'Título Continental pela Seleção', epic: true, icon: '🏆' },
    league: { label: 'Campeão da Liga', epic: false, icon: '🏆' },
    cup: { label: 'Campeão da Copa', epic: false, icon: '🏆' },
    supercup: { label: 'Supercopa', epic: false, icon: '🥇' }
  };

  var AWARD_LABELS = {
    ballon_dor: { label: 'Bola de Ouro', icon: '🌟', epic: true },
    golden_boot: { label: 'Chuteira de Ouro', icon: '👟', epic: true },
    golden_glove: { label: 'Luva de Ouro', icon: '🧤', epic: true }
  };

  var unlockedMissions = loadMissions();
  var prevSnap = null;
  var latestDetail = null;
  var modalEl = null;

  function loadMissions() {
    try {
      var raw = localStorage.getItem(LS_MISSIONS);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveMissions() {
    try { localStorage.setItem(LS_MISSIONS, JSON.stringify(unlockedMissions)); } catch (_) {}
  }

  function isGKState(s) {
    var pos = s && s.player && s.player.position ? String(s.player.position).toUpperCase() : '';
    return pos === 'GK' || pos === 'ARQ' || pos === 'GOL';
  }

  function countTrophies(s) {
    var seasons = (s && Array.isArray(s.seasons)) ? s.seasons : [];
    var total = 0;
    for (var i = 0; i < seasons.length; i++) {
      if (Array.isArray(seasons[i].trophies)) total += seasons[i].trophies.length;
    }
    return total;
  }

  function countAwards(s) {
    var seasons = (s && Array.isArray(s.seasons)) ? s.seasons : [];
    var total = 0;
    for (var i = 0; i < seasons.length; i++) {
      if (Array.isArray(seasons[i].awards)) total += seasons[i].awards.length;
    }
    return total;
  }

  function getPeakOverall(s) {
    var best = (s && s.player && s.player.overall) ? s.player.overall : 0;
    var seasons = (s && Array.isArray(s.seasons)) ? s.seasons : [];
    for (var i = 0; i < seasons.length; i++) {
      if (seasons[i].overall > best) best = seasons[i].overall;
    }
    return best;
  }

  function getNationalCaps(s) {
    var periods = (s && Array.isArray(s.nationalTeamPeriods)) ? s.nationalTeamPeriods : [];
    var caps = 0;
    for (var i = 0; i < periods.length; i++) {
      caps += (periods[i].caps || periods[i].games || (periods[i].stats && periods[i].stats.games) || 0);
    }
    if (s && s.totals && typeof s.totals.nationalCaps === 'number') {
      caps = Math.max(caps, s.totals.nationalCaps);
    }
    return caps;
  }

  function hasTrophyKey(s, key) {
    var seasons = (s && Array.isArray(s.seasons)) ? s.seasons : [];
    for (var i = 0; i < seasons.length; i++) {
      var list = seasons[i].trophies || [];
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        var tKey = typeof item === 'string' ? item : (item && (item.type || item.key || item.competition || item.id));
        if (tKey === key) return true;
      }
    }
    return false;
  }

  function getClubInfo(state, catalog) {
    if (!state || !state.player || !catalog) return null;
    var id = state.player.currentTeamId;
    if (!id && Array.isArray(state.seasons) && state.seasons.length) {
      id = state.seasons[state.seasons.length - 1].teamId;
    }
    if (!id) return null;
    var teams = catalog.teams || catalog.teamsById || null;
    if (!teams) return null;
    if (Array.isArray(teams)) {
      for (var i = 0; i < teams.length; i++) {
        if (teams[i] && teams[i].id === id) return teams[i];
      }
    } else if (teams[id]) {
      return teams[id];
    }
    return null;
  }

  function getClubName(state, catalog) {
    var club = getClubInfo(state, catalog);
    return club ? (club.name || club.short_name || '') : '';
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var SVG_ICONS = {
    soundOn: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    soundOff: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>',
    roulette: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M12 14.5V21M3 12h6.5M14.5 12H21M5.64 5.64l4.6 4.6M13.76 13.76l4.6 4.6"/></svg>',
    trophy: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
    target: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    card: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="M9.5 11.5h5M12 9v5"/></svg>',
    lock: '<svg class="aliga-ui-svg is-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    download: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>',
    ball: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="12 7.5 15.8 10.3 14.3 14.8 9.7 14.8 8.2 10.3"/><path d="M12 3v4.5M20.6 9.2l-4.8 1.1M17.3 19.3l-3-4.5M6.7 19.3l3-4.5M3.4 9.2l4.8 1.1"/></svg>',
    flame: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2c.6 3.4-2.5 5.4-2.5 8.5 0 1.4 1 2.5 2.5 2.5s2.5-1.1 2.5-2.5c0-.8-.3-1.5-.7-2.2 2.5 1.5 4.2 4.2 4.2 7.2A6 6 0 0 1 6 15.5C6 10.5 9.5 6.8 12 2z"/></svg>',
    flag: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V4"/><path d="M4 4h13l-2.5 4.5L17 13H4"/></svg>',
    star: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5"/></svg>',
    globe: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a13 13 0 0 1 0 18"/><path d="M12 3a13 13 0 0 0 0 18"/></svg>',
    crown: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 17z"/><path d="M4 20h16"/></svg>',
    medal: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="14" r="6"/><path d="M8.5 9.2 6 3h12l-2.5 6.2"/><path d="m12 11.5.9 1.8 2 .3-1.5 1.4.4 2-1.8-.9-1.8.9.4-2-1.5-1.4 2-.3.9-1.8z"/></svg>',
    user: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>',
    home: '<svg class="aliga-ui-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/></svg>'
  };

  var MISSION_SVG_MAP = {
    first_trophy: 'trophy',
    century_goals: 'ball',
    legend_300: 'flame',
    national_pillar: 'flag',
    continental_king: 'star',
    world_glory: 'globe',
    elite_90: 'crown',
    trophy_cabinet: 'medal'
  };

  var ballMenuEl = null;
  var ballMenuOpen = false;

  /* ---------- 3D Animated Soccer Ball Kick-Out & Return Flight ----------
   * Desktop (> 640px): Menu slides in RIGHT -> LEFT, so ball spins counter-clockwise
   *   (-1080deg) and rockets LEFTWARD leading the menu off the left edge; on close,
   *   spins clockwise (+1080deg) flying RIGHTWARD back into the header dock.
   * Mobile (<= 640px): Menu drops DOWNWARD from the top header, so ball spins
   *   forward/clockwise (+1080deg) and arcs DOWNWARD off the bottom edge; on close,
   *   spins reverse (-1080deg) flying UPWARD back into the header dock.
   * ---------------------------------------------------------------------- */
  function isMobileMenuMode() {
    return window.innerWidth <= 640;
  }

  function launchBallFlyer(direction, triggerBtn, onDone) {
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced) {
      if (onDone) onDone();
      return;
    }
    var orb = triggerBtn ? (triggerBtn.querySelector('.aliga-ball-orb') || triggerBtn) : null;
    var rect = orb ? orb.getBoundingClientRect() : { left: window.innerWidth - 54, top: 8, width: 38, height: 38 };
    var size = Math.max(38, Math.round(rect.width || 38));
    var mobile = isMobileMenuMode();

    var flyer = document.createElement('div');
    flyer.className = 'aliga-ball-flyer'
      + (direction === 'in' ? ' is-returning' : '')
      + (mobile ? ' is-vertical' : ' is-horizontal');
    flyer.setAttribute('aria-hidden', 'true');
    flyer.style.left = Math.round(rect.left) + 'px';
    flyer.style.top = Math.round(rect.top) + 'px';
    flyer.style.width = size + 'px';
    flyer.style.height = size + 'px';
    flyer.innerHTML =
      '<span class="aliga-ball-trail"></span>' +
      '<img src="/media/hud/football-ball-3d.webp" alt="" class="aliga-ball-flyer-img" width="' + size + '" height="' + size + '" />';
    document.body.appendChild(flyer);

    var kfOut, kfIn;
    if (mobile) {
      // Mobile: menu opens DOWNWARD -> ball spins forward (+1080deg) and shoots DOWNWARD off bottom
      var offY = Math.max(window.innerHeight + 130, 760);
      var midY = Math.round(offY * 0.45);
      var swayX = -Math.min(110, Math.round(window.innerWidth * 0.28));
      kfOut = [
        { transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: 'translate3d(-14px, 42px, 0) scale(1.32) rotate(180deg)', opacity: 1, offset: 0.18 },
        { transform: 'translate3d(' + swayX + 'px, ' + midY + 'px, 0) scale(1.75) rotate(620deg)', opacity: 1, offset: 0.58 },
        { transform: 'translate3d(' + Math.round(swayX * 0.65) + 'px, ' + offY + 'px, 0) scale(2.05) rotate(1080deg)', opacity: 0.15 }
      ];
      kfIn = [
        { transform: 'translate3d(' + Math.round(swayX * 0.65) + 'px, ' + offY + 'px, 0) scale(1.95) rotate(1080deg)', opacity: 0.2 },
        { transform: 'translate3d(' + swayX + 'px, ' + midY + 'px, 0) scale(1.52) rotate(560deg)', opacity: 1, offset: 0.46 },
        { transform: 'translate3d(-10px, 20px, 0) scale(1.18) rotate(110deg)', opacity: 1, offset: 0.84 },
        { transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }
      ];
    } else {
      // Desktop: menu opens RIGHT -> LEFT -> ball spins counter-clockwise (-1080deg) and rockets LEFTWARD
      var offX = -Math.max(window.innerWidth + 150, 720);
      var midX = Math.round(offX * 0.44);
      var arcY = Math.min(120, Math.round(window.innerHeight * 0.16));
      kfOut = [
        { transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: 'translate3d(-44px, -12px, 0) scale(1.32) rotate(-180deg)', opacity: 1, offset: 0.18 },
        { transform: 'translate3d(' + midX + 'px, ' + arcY + 'px, 0) scale(1.72) rotate(-620deg)', opacity: 1, offset: 0.56 },
        { transform: 'translate3d(' + offX + 'px, ' + Math.round(arcY * 1.45) + 'px, 0) scale(2.0) rotate(-1080deg)', opacity: 0.15 }
      ];
      kfIn = [
        { transform: 'translate3d(' + offX + 'px, ' + Math.round(arcY * 1.45) + 'px, 0) scale(1.9) rotate(-1080deg)', opacity: 0.2 },
        { transform: 'translate3d(' + midX + 'px, ' + arcY + 'px, 0) scale(1.48) rotate(-540deg)', opacity: 1, offset: 0.46 },
        { transform: 'translate3d(-24px, -10px, 0) scale(1.18) rotate(-110deg)', opacity: 1, offset: 0.84 },
        { transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }
      ];
    }

    var dur = direction === 'out' ? 540 : 470;
    if (typeof flyer.animate === 'function') {
      var anim = flyer.animate(direction === 'out' ? kfOut : kfIn, {
        duration: dur,
        easing: direction === 'out' ? 'cubic-bezier(0.2, 0.84, 0.32, 1)' : 'cubic-bezier(0.16, 0.92, 0.28, 1)',
        fill: 'forwards'
      });
      anim.onfinish = function () {
        if (flyer.parentNode) flyer.parentNode.removeChild(flyer);
        if (onDone) onDone();
      };
    } else {
      setTimeout(function () {
        if (flyer.parentNode) flyer.parentNode.removeChild(flyer);
        if (onDone) onDone();
      }, dur);
    }
  }

  function getAuthStateInfo() {
    if (window.__aligaAuth && typeof window.__aligaAuth.getUser === 'function') {
      var u = window.__aligaAuth.getUser();
      if (u && typeof window.__aligaAuth.getProfile === 'function') {
        var prof = window.__aligaAuth.getProfile();
        return {
          loggedIn: true,
          name: (prof && (prof.shortName || prof.fullName)) || 'Jogador',
          sub: (prof && (prof.email || prof.provider)) || 'Conta conectada'
        };
      }
    }
    return { loggedIn: false, name: 'Entrar na Conta', sub: 'Google & Email' };
  }

  function renderBallMenu() {
    if (!ballMenuEl) return;
    var muted = window.__aligaFX ? window.__aligaFX.isMuted() : false;
    var rouletteOn = window.__aligaRoulette ? window.__aligaRoulette.isEnabled() : true;
    var done = Object.keys(unlockedMissions).length;
    var totalM = MISSIONS.length;
    var authInfo = getAuthStateInfo();

    ballMenuEl.innerHTML =
      '<div class="aliga-ball-menu-panel" role="dialog" aria-modal="true" aria-label="Menu Futebolístico A Liga">' +
        '<div class="aliga-ball-menu-head">' +
          '<div class="aliga-ball-menu-brand">' +
            '<span class="aliga-ball-menu-crest" aria-hidden="true">' +
              '<img src="/media/hud/aliga-crest-3d.webp" alt="" width="44" height="44" />' +
            '</span>' +
            '<div>' +
              '<p class="aliga-ball-menu-kicker">A LIGA FUTEBOL · OFICIAL</p>' +
              '<h2 class="aliga-ball-menu-title">Central de Jogo</h2>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="aliga-ball-menu-close" aria-label="Fechar menu e devolver a bola">' +
            '<span>Voltar</span><span class="aliga-ball-menu-x" aria-hidden="true">&times;</span>' +
          '</button>' +
        '</div>' +
        '<div class="aliga-ball-menu-grid">' +
          '<button type="button" class="aliga-menu-3d-btn is-gold" style="--stagger:0" data-ball-action="ranking">' +
            '<span class="aliga-menu-3d-ico" aria-hidden="true">' + SVG_ICONS.trophy + '</span>' +
            '<span class="aliga-menu-3d-copy"><strong>Ranking Global</strong><small>TOP 1 · Maior OVR da Liga</small></span>' +
            '<span class="aliga-menu-3d-pill is-live"><span class="aliga-ranking-dot" aria-hidden="true"></span>AO VIVO</span>' +
          '</button>' +
          '<button type="button" class="aliga-menu-3d-btn is-emerald" style="--stagger:1" data-ball-action="missions">' +
            '<span class="aliga-menu-3d-ico" aria-hidden="true">' + SVG_ICONS.target + '</span>' +
            '<span class="aliga-menu-3d-copy"><strong>Desafios da Carreira</strong><small>Conquistas e metas oficiais</small></span>' +
            '<span class="aliga-menu-3d-pill">' + done + '/' + totalM + '</span>' +
          '</button>' +
          '<button type="button" class="aliga-menu-3d-btn is-royal' + (rouletteOn ? ' is-on' : '') + '" style="--stagger:2" data-ball-action="roulette">' +
            '<span class="aliga-menu-3d-ico" aria-hidden="true">' + SVG_ICONS.roulette + '</span>' +
            '<span class="aliga-menu-3d-copy"><strong>Modo Roleta 3D</strong><small>Sorteio animado de eventos</small></span>' +
            '<span class="aliga-menu-3d-pill">' + (rouletteOn ? 'ATIVADO' : 'DESATIVADO') + '</span>' +
          '</button>' +
          '<button type="button" class="aliga-menu-3d-btn is-pitch' + (!muted ? ' is-on' : '') + '" style="--stagger:3" data-ball-action="sound">' +
            '<span class="aliga-menu-3d-ico" aria-hidden="true">' + (muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn) + '</span>' +
            '<span class="aliga-menu-3d-copy"><strong>Som de Estádio</strong><small>Torcida, apito e chute na bola</small></span>' +
            '<span class="aliga-menu-3d-pill">' + (muted ? 'MUDO' : 'LIGADO') + '</span>' +
          '</button>' +
          '<button type="button" class="aliga-menu-3d-btn is-pass" style="--stagger:4" data-ball-action="account">' +
            '<span class="aliga-menu-3d-ico" aria-hidden="true">' + SVG_ICONS.user + '</span>' +
            '<span class="aliga-menu-3d-copy"><strong>' + escapeHtml(authInfo.name) + '</strong><small>' + escapeHtml(authInfo.sub) + '</small></span>' +
            '<span class="aliga-menu-3d-pill">' + (authInfo.loggedIn ? 'SAIR' : 'ENTRAR') + '</span>' +
          '</button>' +
          '<button type="button" class="aliga-menu-3d-btn is-kickoff" style="--stagger:5" data-ball-action="home">' +
            '<span class="aliga-menu-3d-ico" aria-hidden="true">' + SVG_ICONS.home + '</span>' +
            '<span class="aliga-menu-3d-copy"><strong>Tela Inicial</strong><small>Escolher modo ou nova carreira</small></span>' +
            '<span class="aliga-menu-3d-pill">INÍCIO</span>' +
          '</button>' +
        '</div>' +
        '<p class="aliga-ball-menu-foot">Toque fora ou em <strong>Voltar</strong> para chutar a bola de volta ao topo</p>' +
      '</div>';

    var closeBtn = ballMenuEl.querySelector('.aliga-ball-menu-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { closeBallMenu(); });

    var btns = ballMenuEl.querySelectorAll('[data-ball-action]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (ev) {
        var action = ev.currentTarget.getAttribute('data-ball-action');
        if (action === 'roulette') {
          if (window.__aligaRoulette) window.__aligaRoulette.toggle();
          updateHeaderTools();
          renderBallMenu();
          return;
        }
        if (action === 'sound') {
          if (window.__aligaFX) window.__aligaFX.toggleSound();
          updateHeaderTools();
          renderBallMenu();
          return;
        }
        if (action === 'account' && authInfo.loggedIn && window.__aligaAuth && typeof window.__aligaAuth.signOut === 'function') {
          window.__aligaAuth.signOut();
          setTimeout(renderBallMenu, 250);
          return;
        }
        closeBallMenu(function () {
          if (action === 'ranking') {
            if (window.__coperoRanking && typeof window.__coperoRanking.openModal === 'function') {
              window.__coperoRanking.openModal();
            } else {
              var fab = document.querySelector('.cr-fab');
              if (fab) fab.click();
            }
          } else if (action === 'missions') {
            openMissionsModal();
          } else if (action === 'account') {
            if (window.__aligaAuth && typeof window.__aligaAuth.openModal === 'function') {
              window.__aligaAuth.openModal('login');
            } else {
              var authBtn = document.querySelector('.aliga-login-trigger, .aliga-auth-userbtn');
              if (authBtn) authBtn.click();
            }
          } else if (action === 'home') {
            closeBallMenu();
            window.location.assign('/');
          }
        });
      });
    }
  }

  function openBallMenu() {
    if (ballMenuOpen) return;
    ballMenuOpen = true;
    var triggerBtn = document.querySelector('.aliga-ball-trigger');
    if (triggerBtn) {
      triggerBtn.classList.remove('is-landed');
      triggerBtn.classList.add('is-kicked');
      triggerBtn.setAttribute('aria-expanded', 'true');
    }
    if (window.__aligaFX) window.__aligaFX.play('kick');

    if (!ballMenuEl) {
      ballMenuEl = document.createElement('div');
      ballMenuEl.className = 'aliga-ball-menu-backdrop';
      ballMenuEl.hidden = true;
      ballMenuEl.addEventListener('click', function (ev) {
        if (ev.target === ballMenuEl) closeBallMenu();
      });
      document.body.appendChild(ballMenuEl);
    }

    renderBallMenu();
    launchBallFlyer('out', triggerBtn);

    setTimeout(function () {
      if (!ballMenuOpen || !ballMenuEl) return;
      ballMenuEl.classList.remove('is-closing');
      ballMenuEl.hidden = false;
      requestAnimationFrame(function () {
        if (ballMenuEl) ballMenuEl.classList.add('is-open');
      });
    }, 105);
  }

  function closeBallMenu(afterClose) {
    if (!ballMenuOpen) {
      if (afterClose) afterClose();
      return;
    }
    ballMenuOpen = false;
    var triggerBtn = document.querySelector('.aliga-ball-trigger');
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'false');

    if (ballMenuEl) {
      ballMenuEl.classList.remove('is-open');
      ballMenuEl.classList.add('is-closing');
      setTimeout(function () {
        if (!ballMenuOpen && ballMenuEl) {
          ballMenuEl.hidden = true;
          ballMenuEl.classList.remove('is-closing');
        }
      }, 260);
    }

    if (window.__aligaFX) window.__aligaFX.play('kick');
    launchBallFlyer('in', triggerBtn, function () {
      if (triggerBtn) {
        triggerBtn.classList.remove('is-kicked');
        triggerBtn.classList.add('is-landed');
        setTimeout(function () {
          if (triggerBtn) triggerBtn.classList.remove('is-landed');
        }, 440);
      }
    });

    if (afterClose) {
      setTimeout(afterClose, 180);
    }
  }

  /* ---------- Header Controls (Sound + Roulette + Ranking + Desafios + 3D Ball Menu) ---------- */
  function getHeaderRightSlot() {
    var header = document.querySelector('header');
    if (!header) return null;
    var slots = header.querySelectorAll(':scope > div > div');
    return slots.length >= 2 ? slots[slots.length - 1] : header.firstElementChild;
  }

  function ensureHeaderTools() {
    var slot = getHeaderRightSlot();
    if (!slot) return null;
    var tools = slot.querySelector('.aliga-header-tools');
    if (!tools) {
      tools = document.createElement('div');
      tools.className = 'aliga-header-tools';
      slot.insertBefore(tools, slot.firstChild);
    }

    var soundBtn = tools.querySelector('.aliga-sound-btn');
    if (!soundBtn) {
      soundBtn = document.createElement('button');
      soundBtn.type = 'button';
      soundBtn.className = 'aliga-tool-btn is-icon-only aliga-sound-btn';
      soundBtn.addEventListener('click', function () {
        if (window.__aligaFX) window.__aligaFX.toggleSound();
        updateHeaderTools();
      });
      tools.appendChild(soundBtn);
    }

    var rouletteBtn = tools.querySelector('.aliga-roulette-btn');
    if (!rouletteBtn) {
      rouletteBtn = document.createElement('button');
      rouletteBtn.type = 'button';
      rouletteBtn.className = 'aliga-tool-btn is-icon-only aliga-roulette-btn';
      rouletteBtn.addEventListener('click', function () {
        if (window.__aligaRoulette) window.__aligaRoulette.toggle();
        updateHeaderTools();
      });
      tools.appendChild(rouletteBtn);
    }

    var rankingBtn = tools.querySelector('.aliga-ranking-btn');
    if (!rankingBtn) {
      rankingBtn = document.createElement('button');
      rankingBtn.type = 'button';
      rankingBtn.className = 'aliga-tool-btn aliga-ranking-btn';
      rankingBtn.title = 'Ranking Online (Top OVR)';
      rankingBtn.setAttribute('aria-label', 'Ranking Online');
      rankingBtn.innerHTML =
        '<span class="aliga-ranking-ico" aria-hidden="true">' + SVG_ICONS.trophy + '</span>' +
        '<span class="aliga-ranking-dot" aria-hidden="true"></span>' +
        '<span class="aliga-tool-label">Ranking</span>';
      rankingBtn.addEventListener('click', function () {
        if (window.__coperoRanking && typeof window.__coperoRanking.openModal === 'function') {
          window.__coperoRanking.openModal();
        } else {
          var fab = document.querySelector('.cr-fab');
          if (fab) fab.click();
        }
      });
      tools.appendChild(rankingBtn);
    }

    var missionBtn = tools.querySelector('.aliga-missions-btn');
    if (!missionBtn) {
      missionBtn = document.createElement('button');
      missionBtn.type = 'button';
      missionBtn.className = 'aliga-tool-btn aliga-missions-btn';
      missionBtn.setAttribute('aria-label', 'Desafios A Liga');
      missionBtn.addEventListener('click', openMissionsModal);
      tools.appendChild(missionBtn);
    }

    var ballBtn = tools.querySelector('.aliga-ball-trigger');
    if (!ballBtn) {
      ballBtn = document.createElement('button');
      ballBtn.type = 'button';
      ballBtn.className = 'aliga-ball-trigger';
      ballBtn.title = 'Menu Bola 3D — Clique para chutar e abrir';
      ballBtn.setAttribute('aria-label', 'Abrir menu da bola 3D');
      ballBtn.setAttribute('aria-expanded', 'false');
      ballBtn.innerHTML =
        '<span class="aliga-ball-orb" aria-hidden="true">' +
          '<img src="/media/hud/football-ball-3d.webp" alt="" class="aliga-ball-img" width="34" height="34" />' +
        '</span>' +
        '<span class="aliga-ball-label">Menu</span>';
      ballBtn.addEventListener('click', function () {
        if (ballMenuOpen) closeBallMenu();
        else openBallMenu();
      });
      tools.appendChild(ballBtn);
    }

    updateHeaderTools();
    return tools;
  }

  function updateHeaderTools() {
    var muted = window.__aligaFX ? window.__aligaFX.isMuted() : false;
    var soundBtn = document.querySelector('.aliga-sound-btn');
    if (soundBtn) {
      var mKey = muted ? '1' : '0';
      if (soundBtn.dataset.muted !== mKey) {
        soundBtn.dataset.muted = mKey;
        soundBtn.innerHTML = muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn;
        soundBtn.classList.toggle('is-muted', muted);
        soundBtn.title = muted ? 'Ativar som de estádio' : 'Silenciar som';
        soundBtn.setAttribute('aria-label', soundBtn.title);
      }
    }
    var rouletteOn = window.__aligaRoulette ? window.__aligaRoulette.isEnabled() : true;
    var rouletteBtn = document.querySelector('.aliga-roulette-btn');
    if (rouletteBtn) {
      var rKey = rouletteOn ? '1' : '0';
      if (rouletteBtn.dataset.on !== rKey) {
        rouletteBtn.dataset.on = rKey;
        rouletteBtn.innerHTML = SVG_ICONS.roulette;
        rouletteBtn.classList.toggle('is-active', rouletteOn);
        rouletteBtn.title = rouletteOn ? 'Modo Roleta: ATIVADO (clique para desativar)' : 'Modo Roleta: DESATIVADO (clique para ativar)';
        rouletteBtn.setAttribute('aria-label', rouletteBtn.title);
      }
    }
    var missionBtn = document.querySelector('.aliga-missions-btn');
    if (missionBtn) {
      var done = Object.keys(unlockedMissions).length;
      var cKey = String(done) + '/' + String(MISSIONS.length);
      if (missionBtn.dataset.count !== cKey) {
        missionBtn.dataset.count = cKey;
        missionBtn.innerHTML =
          '<span class="aliga-mission-ico" aria-hidden="true">' + SVG_ICONS.target + '</span>' +
          '<span class="aliga-tool-label">Desafios</span>' +
          '<span class="aliga-badge-count">' + cKey + '</span>';
      }
    }
  }

  /* ---------- Desafios A Liga Modal ---------- */
  function openMissionsModal() {
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.className = 'aliga-modal-backdrop';
      modalEl.hidden = true;
      modalEl.addEventListener('click', function (ev) {
        if (ev.target === modalEl) closeMissionsModal();
      });
      document.body.appendChild(modalEl);
    }
    renderMissionsModal();
    modalEl.hidden = false;
  }

  function closeMissionsModal() {
    if (modalEl) modalEl.hidden = true;
  }

  function renderMissionsModal() {
    if (!modalEl) return;
    var doneCount = 0;
    for (var i = 0; i < MISSIONS.length; i++) {
      if (unlockedMissions[MISSIONS[i].id]) doneCount++;
    }
    var pct = Math.round((doneCount / MISSIONS.length) * 100);

    var itemsHtml = MISSIONS.map(function (m) {
      var isDone = !!unlockedMissions[m.id];
      var svgKey = MISSION_SVG_MAP[m.id] || 'trophy';
      return (
        '<div class="aliga-mission-item' + (isDone ? ' is-done' : '') + '">' +
          '<div class="aliga-mission-badge" aria-hidden="true">' + (SVG_ICONS[svgKey] || m.icon) + '</div>' +
          '<div class="aliga-mission-info">' +
            '<p class="aliga-mission-name">' + escapeHtml(m.name) + '</p>' +
            '<p class="aliga-mission-desc">' + escapeHtml(m.desc) + '</p>' +
          '</div>' +
          '<span class="aliga-mission-status">' + (isDone ? 'Concluído' : 'Pendente') + '</span>' +
        '</div>'
      );
    }).join('');

    modalEl.innerHTML =
      '<div class="aliga-modal-box" role="dialog" aria-modal="true" aria-label="Desafios A Liga">' +
        '<div class="aliga-modal-head">' +
          '<div>' +
            '<p class="aliga-modal-kicker">Exclusivo A Liga</p>' +
            '<h2 class="aliga-modal-title">Desafios da Carreira</h2>' +
          '</div>' +
          '<button type="button" class="aliga-modal-close" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="aliga-modal-progress">' +
          '<div class="aliga-modal-progress-row">' +
            '<span>Progresso total</span>' +
            '<span>' + doneCount + ' de ' + MISSIONS.length + ' (' + pct + '%)</span>' +
          '</div>' +
          '<div class="aliga-modal-bar"><div class="aliga-modal-bar-fill" style="width:' + pct + '%"></div></div>' +
        '</div>' +
        '<div class="aliga-mission-list">' + itemsHtml + '</div>' +
      '</div>';

    var closeBtn = modalEl.querySelector('.aliga-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeMissionsModal);
  }

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (ballMenuOpen) closeBallMenu();
    if (modalEl && !modalEl.hidden) closeMissionsModal();
    if (liveCardModalEl && !liveCardModalEl.hidden) liveCardModalEl.hidden = true;
  });

  function getTotalGames(state) {
    var t = (state && state.totals) || {};
    if (typeof t.appearances === 'number' && t.appearances > 0) return t.appearances;
    if (typeof t.games === 'number' && t.games > 0) return t.games;
    var seasons = (state && Array.isArray(state.seasons)) ? state.seasons : [];
    var sum = 0;
    for (var i = 0; i < seasons.length; i++) {
      var st = seasons[i] && seasons[i].stats;
      if (st) sum += (st.appearances || st.games || 0);
    }
    return sum;
  }

  /* ---------- Gazeta da Liga (Dynamic Football News Ticker) ---------- */
  function buildHeadline(state, catalog) {
    var p = state.player || {};
    var name = (p.lastName || 'JOGADOR').toUpperCase();
    var ovr = p.overall || 0;
    var age = p.age || 17;
    var club = getClubName(state, catalog);
    var totals = state.totals || {};
    var totalGames = getTotalGames(state);
    var trophies = countTrophies(state);
    var awards = countAwards(state);
    var seasons = state.seasons || [];
    var lastSeason = seasons.length ? seasons[seasons.length - 1] : null;

    if (lastSeason && lastSeason.awards && lastSeason.awards.length) {
      var aw = lastSeason.awards[0];
      var awKey = typeof aw === 'string' ? aw : (aw && (aw.type || aw.key));
      var awInfo = AWARD_LABELS[awKey];
      return {
        tag: 'PRÊMIO',
        tagClass: 'is-trophy',
        text: name + ' faz história e fatura ' + (awInfo ? awInfo.label : 'prêmio individual') + '!',
        meta: 'OVR ' + ovr + ' · ' + age + ' ANOS'
      };
    }

    if (lastSeason && lastSeason.trophies && lastSeason.trophies.length) {
      return {
        tag: 'É CAMPEÃO',
        tagClass: 'is-trophy',
        text: name + ' levanta taça' + (club ? ' pelo ' + club : '') + ' e chega a ' + trophies + (trophies === 1 ? ' título na carreira!' : ' títulos na carreira!'),
        meta: 'OVR ' + ovr + ' · ' + trophies + ' TAÇA' + (trophies === 1 ? '' : 'S')
      };
    }

    if (ovr >= 90) {
      return {
        tag: 'URGENTE',
        tagClass: 'is-urgent',
        text: 'Imprensa internacional coloca ' + name + ' (OVR ' + ovr + ') entre os maiores craques do planeta.',
        meta: (totals.goals || 0) + ' GOLS · ' + totalGames + ' JOGOS'
      };
    }

    if (state.hasNationalTeamCallup && age <= 23) {
      return {
        tag: 'SELEÇÃO',
        tagClass: 'is-trophy',
        text: 'Joia convocada! ' + name + ' ganha espaço na Seleção principal com apenas ' + age + ' anos.',
        meta: 'OVR ' + ovr + (club ? ' · ' + club : '')
      };
    }

    if (awards > 0) {
      return {
        tag: 'GAZETA A LIGA',
        tagClass: '',
        text: name + ' mantém alto nível aos ' + age + ' anos e já soma ' + awards + ' prêmio(s) individual(is).',
        meta: 'OVR ' + ovr + ' · ' + trophies + ' TÍTULOS'
      };
    }

    if (age <= 19) {
      return {
        tag: 'BASE EM ALTA',
        tagClass: '',
        text: 'Olheiros acompanham de perto ' + name + (club ? ' no ' + club : '') + ': promessa de ' + age + ' anos busca espaço.',
        meta: 'OVR ' + ovr + ' · ' + age + ' ANOS'
      };
    }

    if (age >= 34) {
      return {
        tag: 'VETERANO',
        tagClass: '',
        text: 'Experiência em campo: ' + name + ' soma ' + totalGames + ' jogos e ' + trophies + ' título(s) na reta final da carreira.',
        meta: 'OVR ' + ovr + ' · ' + age + ' ANOS'
      };
    }

    return {
      tag: 'GAZETA A LIGA',
      tagClass: '',
      text: name + (club ? ' defende o ' + club : ' segue firme na temporada') + ' — ' + totalGames + ' jogos e ' + (isGKState(state) ? (totals.cleanSheets || 0) + ' jogos sem sofrer gol' : (totals.goals || 0) + ' gols') + '.',
      meta: 'OVR ' + ovr + ' · ' + age + ' ANOS'
    };
  }

  function syncGazeta(state, catalog) {
    var phaseRoot = document.querySelector('[data-career-phase="career"]');
    if (!phaseRoot || !state || state.phase !== 'career') return;

    var bar = phaseRoot.querySelector('.aliga-gazeta');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'aliga-gazeta';
      phaseRoot.insertBefore(bar, phaseRoot.firstChild);
    }

    var h = buildHeadline(state, catalog);
    var sig = h.tag + '|' + h.tagClass + '|' + h.text + '|' + h.meta;
    if (bar.dataset.sig === sig) return;
    bar.dataset.sig = sig;
    bar.innerHTML =
      '<span class="aliga-gazeta-tag ' + h.tagClass + '">' + escapeHtml(h.tag) + '</span>' +
      '<p class="aliga-gazeta-text">' + escapeHtml(h.text) + '</p>' +
      '<span class="aliga-gazeta-meta">' + escapeHtml(h.meta) + '</span>' +
      '<button type="button" class="aliga-gazeta-cardbtn" aria-label="Abrir Carta A Liga">' + SVG_ICONS.card + '<span>Carta</span></button>';
    var cardBtn = bar.querySelector('.aliga-gazeta-cardbtn');
    if (cardBtn) cardBtn.addEventListener('click', openLiveCardModal);
  }

  /* ---------- Real-time State Diffing & Achievement FX ---------- */
  function evaluateState(detail) {
    if (!detail || !detail.state) return;
    latestDetail = detail;
    var s = detail.state;
    var catalog = detail.catalog;

    var snap = {
      phase: s.phase,
      seasonsCount: Array.isArray(s.seasons) ? s.seasons.length : 0,
      trophiesCount: countTrophies(s),
      awardsCount: countAwards(s),
      hasCallup: !!s.hasNationalTeamCallup,
      overall: (s.player && s.player.overall) || 0,
      peakOvr: getPeakOverall(s),
      teamId: (s.player && s.player.currentTeamId) || null,
      lastName: (s.player && s.player.lastName) || ''
    };

    var fx = window.__aligaFX;

    if (prevSnap && fx) {
      // 1. Kick-off whistle when entering career phase from identity
      if (prevSnap.phase === 'identity' && snap.phase === 'career') {
        fx.play('whistle');
      }

      // 2. New Individual Award(s) won
      if (snap.awardsCount > prevSnap.awardsCount && snap.seasonsCount > prevSnap.seasonsCount) {
        var latestSeason = s.seasons[s.seasons.length - 1];
        var awList = (latestSeason && latestSeason.awards) || [];
        var firstAw = awList[0];
        var awKey = typeof firstAw === 'string' ? firstAw : (firstAw && (firstAw.type || firstAw.key));
        var awMeta = AWARD_LABELS[awKey] || { label: 'Prêmio Individual', icon: '🌟', epic: true };
        fx.celebrate({
          kicker: 'Prêmio Individual',
          title: awMeta.label + '!',
          sub: (snap.lastName ? snap.lastName + ' brilhou na temporada!' : 'Temporada histórica em A Liga!'),
          icon: awMeta.icon,
          tier: 'epic',
          sound: 'epic'
        });
      }
      // 3. New Trophy won
      else if (snap.trophiesCount > prevSnap.trophiesCount && snap.seasonsCount > prevSnap.seasonsCount) {
        var delta = snap.trophiesCount - prevSnap.trophiesCount;
        var lastS = s.seasons[s.seasons.length - 1];
        var tList = (lastS && lastS.trophies) || [];
        var bestT = null;
        for (var ti = 0; ti < tList.length; ti++) {
          var tItem = tList[ti];
          var tKey = typeof tItem === 'string' ? tItem : (tItem && (tItem.type || tItem.key || tItem.competition));
          var meta = TROPHY_LABELS[tKey];
          if (meta && (!bestT || meta.epic)) bestT = meta;
        }
        bestT = bestT || { label: delta > 1 ? delta + ' Títulos na Temporada' : 'Novo Título', epic: delta >= 2, icon: '🏆' };
        fx.celebrate({
          kicker: delta > 1 ? 'Temporada de Ouro (+' + delta + ' taças)' : 'É Campeão!',
          title: bestT.label,
          sub: 'Total na carreira: ' + snap.trophiesCount + ' título' + (snap.trophiesCount === 1 ? '' : 's') + '.',
          icon: bestT.icon,
          tier: bestT.epic ? 'epic' : 'default',
          sound: bestT.epic ? 'epic' : 'trophy'
        });
      }

      // 4. First National Team Call-up
      if (!prevSnap.hasCallup && snap.hasCallup && snap.phase === 'career') {
        fx.celebrate({
          kicker: 'Convocação Oficial',
          title: 'Convocado para a Seleção!',
          sub: (snap.lastName || 'Você') + ' agora defende as cores do seu país.',
          icon: '🌍',
          tier: 'pitch',
          sound: 'trophy',
          confetti: 'small'
        });
      }

      // 5. Reached OVR 90+ for the first time in this career
      if (prevSnap.peakOvr < 90 && snap.peakOvr >= 90 && snap.phase === 'career') {
        fx.celebrate({
          kicker: 'Elite Mundial',
          title: 'Overall ' + snap.peakOvr + ' Alcançado!',
          sub: 'Você entrou na prateleira dos maiores craques do mundo.',
          icon: '👑',
          tier: 'epic',
          sound: 'epic'
        });
      }

      // 6. Career summary reached
      if (prevSnap.phase === 'career' && snap.phase === 'summary') {
        fx.celebrate({
          kicker: 'Carreira Encerrada',
          title: 'Resumo de ' + (snap.lastName || 'Craque'),
          sub: 'Gere sua Carta A Liga e publique sua nota no Ranking!',
          icon: '🎖️',
          tier: snap.trophiesCount >= 5 ? 'epic' : 'default',
          sound: 'trophy',
          confetti: 'medium'
        });
      }
    }

    // 7. Check A Liga Missions
    if (s.phase === 'career' || s.phase === 'summary') {
      var newlyUnlocked = [];
      for (var mi = 0; mi < MISSIONS.length; mi++) {
        var m = MISSIONS[mi];
        if (!unlockedMissions[m.id] && m.check(s)) {
          unlockedMissions[m.id] = new Date().toISOString();
          newlyUnlocked.push(m);
        }
      }
      if (newlyUnlocked.length > 0) {
        saveMissions();
        updateHeaderTools();
        if (fx) {
          var firstM = newlyUnlocked[0];
          fx.celebrate({
            kicker: 'Desafio A Liga Concluído',
            title: firstM.name,
            sub: newlyUnlocked.length > 1
              ? '+' + (newlyUnlocked.length - 1) + ' outro(s) desafio(s) desbloqueado(s)!'
              : firstM.desc,
            icon: firstM.icon,
            tier: 'epic',
            sound: 'epic'
          });
        }
      }
    }

    // 8. Cinematic state-reactive stadium lighting tier (sites-cinematograficos §4)
    if (document.body) {
      var tier = 'intro';
      if (s.phase === 'career' || s.phase === 'summary') {
        if (snap.peakOvr >= 90 || snap.trophiesCount >= 5) tier = 'legend';
        else if (snap.peakOvr >= 80 || snap.hasCallup || snap.trophiesCount >= 1) tier = 'elite';
        else tier = 'career';
      }
      if (document.body.dataset.aligaTier !== tier) {
        document.body.dataset.aligaTier = tier;
      }
    }

    prevSnap = snap;
    syncGazeta(s, catalog);
  }

  /* ---------- Authentic Shield Card Studio: Classic + Earned Rare & Ultra Legendary Cards ---------- */
  var LS_SKIN = 'aliga:card:skin:v1';

  var PRESTIGE_CARDS = [
    {
      id: 'god_8bd',
      label: 'Deus do Futebol',
      req: '8× Bola de Ouro ou OVR 97+',
      icon: '💎',
      swatch: '#FDE047',
      bgTop: '#241B05',
      bgMid: '#0D111A',
      bgBot: '#050608',
      border: '#FEF08A',
      borderInner: 'rgba(250,204,21,0.65)',
      ink: '#FFFBEB',
      muted: '#FDE047',
      accent: '#FEF08A',
      jerseyMain: '#111622',
      jerseyTrim: '#FEF08A',
      rayColor: 'rgba(250,204,21,0.22)',
      badgeText: '✦ CARD MÍTICO · DEUS DO FUTEBOL ✦',
      isMythic: true,
      unlock: function (c) { return (c.ballonDorCount || 0) >= 8 || (c.overall || 0) >= 97; }
    },
    {
      id: 'ultra_90',
      label: 'Ultra Lendário',
      req: 'OVR 90+',
      icon: '👑',
      swatch: '#F59E0B',
      bgTop: '#332206',
      bgMid: '#181208',
      bgBot: '#0A0805',
      border: '#FACC15',
      borderInner: 'rgba(250,204,21,0.55)',
      ink: '#FFF8DC',
      muted: '#FCD34D',
      accent: '#FACC15',
      jerseyMain: '#1E1608',
      jerseyTrim: '#FACC15',
      rayColor: 'rgba(250,204,21,0.18)',
      badgeText: '★ CARD ULTRA LENDÁRIO · OVR 90+ ★',
      isMythic: true,
      unlock: function (c) { return (c.overall || 0) >= 90; }
    },
    {
      id: 'rare_1000',
      label: 'Escolhido 1/1.000',
      req: 'Evento Lendário 1 em 1.000',
      icon: '⚡',
      swatch: '#38BDF8',
      bgTop: '#0F2B46',
      bgMid: '#111827',
      bgBot: '#05080F',
      border: '#7DD3FC',
      borderInner: 'rgba(125,211,252,0.5)',
      ink: '#F0F9FF',
      muted: '#7DD3FC',
      accent: '#7DD3FC',
      jerseyMain: '#0C1E33',
      jerseyTrim: '#7DD3FC',
      rayColor: 'rgba(125,211,252,0.18)',
      badgeText: '✦ CARD RARÍSSIMO · 1 EM 1.000 ✦',
      isMythic: true,
      unlock: function () { return !!(window.__aligaEvents && window.__aligaEvents.hasCareerLegendary()); }
    },
    {
      id: 'ballon_king',
      label: 'Rei da Bola de Ouro',
      req: '3+ Bolas de Ouro',
      icon: '🌟',
      swatch: '#EAB308',
      bgTop: '#FFF4B8',
      bgMid: '#D9A018',
      bgBot: '#6B4605',
      border: '#FFFBEB',
      borderInner: 'rgba(84,52,4,0.45)',
      ink: '#1E1302',
      muted: 'rgba(30,19,2,0.78)',
      accent: '#1E1302',
      jerseyMain: '#241703',
      jerseyTrim: '#FFF4B8',
      rayColor: 'rgba(255,255,255,0.22)',
      badgeText: '★ CARD RARO · BOLA DE OURO ★',
      isMythic: false,
      unlock: function (c) { return (c.ballonDorCount || 0) >= 3 || (c.awards || 0) >= 4; }
    },
    {
      id: 'emperor_15',
      label: 'Imperador de Taças',
      req: '15+ Títulos',
      icon: '🏆',
      swatch: '#10B981',
      bgTop: '#0F4C36',
      bgMid: '#0A291E',
      bgBot: '#05120D',
      border: '#F2BE22',
      borderInner: 'rgba(242,190,34,0.48)',
      ink: '#ECFDF5',
      muted: '#FDE047',
      accent: '#F2BE22',
      jerseyMain: '#064E3B',
      jerseyTrim: '#F2BE22',
      rayColor: 'rgba(242,190,34,0.14)',
      badgeText: '★ CARD RARO · IMPERADOR DE TAÇAS ★',
      isMythic: false,
      unlock: function (c) { return (c.titles || 0) >= 15; }
    },
    {
      id: 'immortal_500',
      label: 'Artilheiro Imortal',
      req: '500+ Gols ou 250+ SG',
      icon: '🔥',
      swatch: '#EF4444',
      bgTop: '#7F121D',
      bgMid: '#3B080F',
      bgBot: '#120306',
      border: '#F59E0B',
      borderInner: 'rgba(245,158,11,0.5)',
      ink: '#FFF5F5',
      muted: '#FDBA74',
      accent: '#F59E0B',
      jerseyMain: '#991B1B',
      jerseyTrim: '#FDE047',
      rayColor: 'rgba(245,158,11,0.16)',
      badgeText: '★ CARD RARO · ARTILHEIRO IMORTAL ★',
      isMythic: false,
      unlock: function (c) {
        return c.role === 'goalkeeper' ? (c.clean_sheets || 0) >= 250 : (c.goals || 0) >= 500;
      }
    }
  ];

  var CARD_SKINS = [
    {
      id: 'gold',
      label: 'Ouro Raro',
      swatch: '#F2BE22',
      bgTop: '#F9E28B',
      bgMid: '#C99628',
      bgBot: '#7B540D',
      border: '#FFF3B8',
      borderInner: 'rgba(61,39,4,0.38)',
      ink: '#1E1403',
      muted: 'rgba(30,20,3,0.72)',
      accent: '#1E1403',
      jerseyMain: '#1E1403',
      jerseyTrim: '#F9E28B',
      rayColor: 'rgba(255,255,255,0.16)',
      badgeText: 'OURO RARO · A LIGA'
    },
    {
      id: 'icon',
      label: 'Ícone',
      swatch: '#F7EED3',
      bgTop: '#FFFBF0',
      bgMid: '#EAE0C3',
      bgBot: '#C4B180',
      border: '#D6A834',
      borderInner: 'rgba(130,96,20,0.45)',
      ink: '#2A200C',
      muted: 'rgba(42,32,12,0.7)',
      accent: '#8C620E',
      jerseyMain: '#FFFFFF',
      jerseyTrim: '#C99628',
      rayColor: 'rgba(214,168,52,0.16)',
      badgeText: 'ÍCONE · A LIGA'
    },
    {
      id: 'toty',
      label: 'Seleção do Ano',
      swatch: '#1D4ED8',
      bgTop: '#16379C',
      bgMid: '#0A1A52',
      bgBot: '#050B24',
      border: '#F5C942',
      borderInner: 'rgba(245,201,66,0.45)',
      ink: '#FFF7D6',
      muted: '#B6C8F8',
      accent: '#F5C942',
      jerseyMain: '#1D4ED8',
      jerseyTrim: '#F5C942',
      rayColor: 'rgba(245,201,66,0.14)',
      badgeText: 'SELEÇÃO DO ANO'
    },
    {
      id: 'arena',
      label: 'Arena Noturna',
      swatch: '#B8F500',
      bgTop: '#1C2430',
      bgMid: '#10151E',
      bgBot: '#080B10',
      border: '#B8F500',
      borderInner: 'rgba(184,245,0,0.38)',
      ink: '#F4F7FA',
      muted: '#9EB1C9',
      accent: '#B8F500',
      jerseyMain: '#141C27',
      jerseyTrim: '#B8F500',
      rayColor: 'rgba(184,245,0,0.10)',
      badgeText: 'ARENA NOTURNA · A LIGA'
    },
    {
      id: 'hero',
      label: 'Herói',
      swatch: '#DC2626',
      bgTop: '#9E1428',
      bgMid: '#570B18',
      bgBot: '#1B060D',
      border: '#F5C942',
      borderInner: 'rgba(245,201,66,0.4)',
      ink: '#FFF5F5',
      muted: '#F3B8C2',
      accent: '#F5C942',
      jerseyMain: '#B91C1C',
      jerseyTrim: '#F5C942',
      rayColor: 'rgba(255,255,255,0.10)',
      badgeText: 'HERÓI · A LIGA'
    },
    {
      id: 'brasil',
      label: 'Seleção BR',
      swatch: '#16A34A',
      bgTop: '#F8CE1B',
      bgMid: '#D9A70D',
      bgBot: '#0A5E2B',
      border: '#FEF08A',
      borderInner: 'rgba(10,94,43,0.45)',
      ink: '#082E17',
      muted: 'rgba(8,46,23,0.78)',
      accent: '#0A5E2B',
      jerseyMain: '#FACC15',
      jerseyTrim: '#15803D',
      rayColor: 'rgba(255,255,255,0.15)',
      badgeText: 'EDIÇÃO BRASIL'
    }
  ];

  var ALL_SKINS = PRESTIGE_CARDS.concat(CARD_SKINS);
  var selectedSkinId = 'gold';
  try {
    var savedSkin = localStorage.getItem(LS_SKIN);
    if (savedSkin && CARD_SKINS.some(function (s) { return s.id === savedSkin; })) {
      selectedSkinId = savedSkin;
    }
  } catch (_) {}

  function getSkin(id) {
    for (var i = 0; i < ALL_SKINS.length; i++) {
      if (ALL_SKINS[i].id === id) return ALL_SKINS[i];
    }
    return CARD_SKINS[0];
  }

  function getUnlockedPrestige(career) {
    var list = [];
    for (var i = 0; i < PRESTIGE_CARDS.length; i++) {
      if (PRESTIGE_CARDS[i].unlock(career)) list.push(PRESTIGE_CARDS[i]);
    }
    return list;
  }

  function traceShield(c, W, H, pad) {
    var x0 = pad, x1 = W - pad, xm = W / 2;
    var yTop = pad + 26;
    var yShoulder = pad + 92;
    var yMid = H - pad - 185;
    var yBot = H - pad;

    c.beginPath();
    c.moveTo(xm, pad);
    c.bezierCurveTo(xm + 125, pad, x1 - 76, yTop - 6, x1 - 36, yTop + 18);
    c.quadraticCurveTo(x1, yTop + 42, x1, yShoulder);
    c.lineTo(x1 - 12, yMid);
    c.bezierCurveTo(x1 - 24, yBot - 82, xm + 86, yBot - 36, xm, yBot);
    c.bezierCurveTo(xm - 86, yBot - 36, x0 + 24, yBot - 82, x0 + 12, yMid);
    c.lineTo(x0, yShoulder);
    c.quadraticCurveTo(x0, yTop + 42, x0 + 36, yTop + 18);
    c.bezierCurveTo(x0 + 76, yTop - 6, xm - 125, pad, xm, pad);
    c.closePath();
  }

  var imgAssetCache = {};
  function loadCardAsset(url, onReady) {
    if (!url) return null;
    var entry = imgAssetCache[url];
    if (entry) {
      if (entry.status === 'ok') return entry.img;
      if (entry.status === 'loading' && onReady) entry.cbs.push(onReady);
      return null;
    }
    var img = new Image();
    img.crossOrigin = 'anonymous';
    entry = { status: 'loading', img: img, cbs: onReady ? [onReady] : [] };
    imgAssetCache[url] = entry;
    img.onload = function () {
      entry.status = 'ok';
      var list = entry.cbs.slice();
      entry.cbs.length = 0;
      for (var i = 0; i < list.length; i++) {
        try { list[i](); } catch (_) {}
      }
    };
    img.onerror = function () {
      entry.status = 'err';
      entry.cbs.length = 0;
    };
    img.src = url;
    return null;
  }

  function drawJerseySilhouette(c, cx, cy, skin, number) {
    c.save();
    c.translate(cx, cy);

    // 3D studio drop shadow under the jersey model
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.62)';
    c.shadowBlur = 24;
    c.shadowOffsetX = 4;
    c.shadowOffsetY = 16;

    c.beginPath();
    c.moveTo(-48, -100);
    c.lineTo(-20, -100);
    c.quadraticCurveTo(0, -74, 20, -100);
    c.lineTo(48, -100);
    c.lineTo(118, -50);
    c.lineTo(90, 12);
    c.lineTo(56, -12);
    c.lineTo(58, 114);
    c.quadraticCurveTo(0, 124, -58, 114);
    c.lineTo(-56, -12);
    c.lineTo(-90, 12);
    c.lineTo(-118, -50);
    c.closePath();

    c.fillStyle = skin.jerseyMain;
    c.fill();
    c.restore();

    // Clip interior for 3D lighting, fabric stripes, cuffs & collar
    c.save();
    c.beginPath();
    c.moveTo(-48, -100);
    c.lineTo(-20, -100);
    c.quadraticCurveTo(0, -74, 20, -100);
    c.lineTo(48, -100);
    c.lineTo(118, -50);
    c.lineTo(90, 12);
    c.lineTo(56, -12);
    c.lineTo(58, 114);
    c.quadraticCurveTo(0, 124, -58, 114);
    c.lineTo(-56, -12);
    c.lineTo(-90, 12);
    c.lineTo(-118, -50);
    c.closePath();
    c.clip();

    // Vertical jacquard fabric stripes
    c.fillStyle = skin.jerseyTrim;
    c.globalAlpha = 0.08;
    for (var sx = -96; sx <= 96; sx += 26) {
      c.fillRect(sx, -110, 12, 240);
    }

    // Chest geometric chevron band
    c.globalAlpha = 0.2;
    c.beginPath();
    c.moveTo(-72, -36);
    c.lineTo(0, -18);
    c.lineTo(72, -36);
    c.lineTo(72, -16);
    c.lineTo(0, 2);
    c.lineTo(-72, -16);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;

    // 3D directional studio highlight (top-left) + volumetric shadow (bottom-right)
    var lightGrad = c.createLinearGradient(-115, -105, 110, 120);
    lightGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
    lightGrad.addColorStop(0.32, 'rgba(255,255,255,0.06)');
    lightGrad.addColorStop(0.68, 'rgba(0,0,0,0.12)');
    lightGrad.addColorStop(1, 'rgba(0,0,0,0.46)');
    c.fillStyle = lightGrad;
    c.fillRect(-130, -120, 260, 260);

    // Sleeve cuff trim bars
    c.strokeStyle = skin.jerseyTrim;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(-114, -44);
    c.lineTo(-86, 12);
    c.moveTo(114, -44);
    c.lineTo(86, 12);
    c.stroke();

    // Ribbed V-neck collar
    c.beginPath();
    c.moveTo(-26, -102);
    c.quadraticCurveTo(0, -64, 26, -102);
    c.lineWidth = 10;
    c.strokeStyle = skin.jerseyTrim;
    c.stroke();

    // Mini embroidered metallic chest badge on left chest
    c.save();
    c.translate(26, -46);
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(10, -7);
    c.lineTo(10, 3);
    c.quadraticCurveTo(0, 12, 0, 12);
    c.quadraticCurveTo(0, 12, -10, 3);
    c.lineTo(-10, -7);
    c.closePath();
    c.fillStyle = skin.border;
    c.fill();
    c.restore();

    c.restore();

    // Crisp outer rim stroke
    c.beginPath();
    c.moveTo(-48, -100);
    c.lineTo(-20, -100);
    c.quadraticCurveTo(0, -74, 20, -100);
    c.lineTo(48, -100);
    c.lineTo(118, -50);
    c.lineTo(90, 12);
    c.lineTo(56, -12);
    c.lineTo(58, 114);
    c.quadraticCurveTo(0, 124, -58, 114);
    c.lineTo(-56, -12);
    c.lineTo(-90, 12);
    c.lineTo(-118, -50);
    c.closePath();
    c.lineWidth = 5;
    c.strokeStyle = skin.jerseyTrim;
    c.stroke();

    // 3D Embossed Jersey Number
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.65)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 5;
    c.fillStyle = skin.jerseyTrim;
    c.font = '700 88px "Teko", "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(number || 10), 0, 42);
    c.restore();
    c.restore();
  }

  function drawALigaCard(canvas, career, skinId) {
    if (!canvas) return;
    var W = 660;
    var H = 920;
    canvas.width = W;
    canvas.height = H;
    var c = canvas.getContext('2d');
    var skin = getSkin(skinId || selectedSkinId);

    // Preload real club crest & country flag; redraw cleanly once ready
    var rerender = function () {
      if (canvas.isConnected && canvas.dataset.activeSkin === skin.id) {
        drawALigaCard(canvas, career, skin.id);
      }
    };
    canvas.dataset.activeSkin = skin.id;
    var clubImg = career.clubLogoUrl ? loadCardAsset(career.clubLogoUrl, rerender) : null;
    var flagImg = career.flagUrl ? loadCardAsset(career.flagUrl, rerender) : null;

    c.clearRect(0, 0, W, H);

    c.save();
    traceShield(c, W, H, 16);
    c.clip();

    var grad = c.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, skin.bgTop);
    grad.addColorStop(0.52, skin.bgMid);
    grad.addColorStop(1, skin.bgBot);
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);

    // Studio top-left metallic spotlight bloom
    var spot = c.createRadialGradient(W * 0.28, 120, 20, W * 0.35, 220, 420);
    spot.addColorStop(0, 'rgba(255,255,255,0.22)');
    spot.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = spot;
    c.fillRect(0, 0, W, H);

    // Sunburst stadium rays
    c.save();
    c.translate(W * 0.56, 265);
    c.fillStyle = skin.rayColor;
    for (var r = 0; r < 16; r++) {
      c.rotate((Math.PI * 2) / 16);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-18, -480);
      c.lineTo(18, -480);
      c.closePath();
      c.fill();
    }
    c.restore();

    // Brushed metallic diagonal sheen lines
    c.strokeStyle = skin.isMythic ? 'rgba(250,204,21,0.12)' : 'rgba(255,255,255,0.055)';
    c.lineWidth = skin.isMythic ? 4 : 2.5;
    for (var dx = -H; dx < W + H; dx += 30) {
      c.beginPath();
      c.moveTo(dx, 0);
      c.lineTo(dx + H * 0.65, H);
      c.stroke();
    }

    // Extra Mythic diamond facets for Ultra Legendary / Deus do Futebol / 1-in-1000
    if (skin.isMythic) {
      c.strokeStyle = skin.border;
      c.globalAlpha = 0.32;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(W / 2, 46);
      c.lineTo(W - 58, 265);
      c.lineTo(W / 2, 462);
      c.lineTo(58, 265);
      c.closePath();
      c.stroke();
      c.globalAlpha = 1;
    }

    if (skin.id === 'brasil') {
      var botGrad = c.createLinearGradient(0, 510, 0, H);
      botGrad.addColorStop(0, 'rgba(8,46,23,0.0)');
      botGrad.addColorStop(0.28, 'rgba(8,46,23,0.9)');
      botGrad.addColorStop(1, 'rgba(6,34,17,0.97)');
      c.fillStyle = botGrad;
      c.fillRect(0, 510, W, H - 510);
    }

    // Top-center edition ribbon
    c.fillStyle = skin.isMythic ? skin.border : skin.ink;
    c.globalAlpha = skin.isMythic ? 0.96 : 0.78;
    c.font = '700 22px "Rajdhani", "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText(skin.badgeText, W / 2, 74);
    c.globalAlpha = 1;

    // LEFT COLUMN: Huge 3D-shaded OVR + Position + Country Flag + 3D Club Crest
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.45)';
    c.shadowBlur = 12;
    c.shadowOffsetY = 5;
    c.textAlign = 'center';
    c.fillStyle = skin.isMythic ? skin.border : skin.ink;
    c.font = '700 148px "Teko", "Barlow Condensed", sans-serif';
    c.fillText(String(career.overall || 75), 148, 224);
    c.restore();

    c.textAlign = 'center';
    c.fillStyle = skin.ink;
    c.font = '700 46px "Rajdhani", "Barlow Condensed", sans-serif';
    c.fillText(String(career.position || 'CA').toUpperCase(), 148, 274);

    c.fillStyle = skin.borderInner;
    c.fillRect(100, 290, 96, 3);

    // Country Flag tile (real SVG flag if loaded, fallback to code)
    if (flagImg && flagImg.naturalWidth > 0) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.45)';
      c.shadowBlur = 8;
      c.shadowOffsetY = 4;
      c.fillStyle = '#0c111a';
      c.fillRect(114, 304, 68, 46);
      c.drawImage(flagImg, 114, 304, 68, 46);
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 2;
      c.strokeRect(114, 304, 68, 46);
      c.restore();
    } else {
      var nat = String(career.country_code || career.country_name || 'PRO').toUpperCase().slice(0, 6);
      c.fillStyle = skin.ink;
      c.font = '700 32px "Rajdhani", "Barlow Condensed", sans-serif';
      c.fillText(nat, 148, 336);
    }

    // Real 3D-lit Club Crest (or fallback A Liga shield)
    if (clubImg && clubImg.naturalWidth > 0) {
      c.save();
      // Subtle metallic halo pedestal behind club crest
      var crestHalo = c.createRadialGradient(148, 398, 6, 148, 398, 44);
      crestHalo.addColorStop(0, 'rgba(255,255,255,0.28)');
      crestHalo.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = crestHalo;
      c.beginPath();
      c.arc(148, 398, 44, 0, Math.PI * 2);
      c.fill();

      c.shadowColor = 'rgba(0,0,0,0.65)';
      c.shadowBlur = 12;
      c.shadowOffsetY = 6;
      var aspect = clubImg.naturalWidth / Math.max(1, clubImg.naturalHeight);
      var cw = 64, ch = 64;
      if (aspect > 1) ch = 64 / aspect;
      else cw = 64 * aspect;
      c.drawImage(clubImg, 148 - cw / 2, 398 - ch / 2, cw, ch);
      c.restore();
    } else {
      c.save();
      c.translate(120, 362);
      c.scale(0.88, 0.88);
      c.shadowColor = 'rgba(0,0,0,0.55)';
      c.shadowBlur = 10;
      c.shadowOffsetY = 4;
      c.beginPath();
      c.moveTo(8, 6);
      c.lineTo(56, 6);
      c.lineTo(56, 32);
      c.bezierCurveTo(56, 46, 46, 56, 32, 60);
      c.bezierCurveTo(18, 56, 8, 46, 8, 32);
      c.closePath();
      c.fillStyle = '#0F141E';
      c.fill();
      c.lineWidth = 3.5;
      c.strokeStyle = skin.border;
      c.stroke();
      c.fillStyle = skin.border;
      c.font = '700 30px "Teko", sans-serif';
      c.textAlign = 'center';
      c.fillText('A', 32, 44);
      c.restore();
    }

    // 3D Sculpted Football Jersey Model
    drawJerseySilhouette(c, 412, 272, skin, career.shirtNumber || 10);

    var textInkBottom = skin.id === 'brasil' ? '#FFFBEB' : skin.ink;
    var textMutedBottom = skin.id === 'brasil' ? '#FEF08A' : skin.muted;
    var divBottom = skin.id === 'brasil' ? 'rgba(254,240,138,0.45)' : skin.borderInner;

    // Nameplate metallic separator
    c.fillStyle = divBottom;
    c.fillRect(68, 452, W - 136, 3);

    var displayName = String(career.surname || 'CRAQUE').toUpperCase().slice(0, 16);
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.35)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    c.textAlign = 'center';
    c.fillStyle = textInkBottom;
    c.font = '700 80px "Teko", "Barlow Condensed", sans-serif';
    c.fillText(displayName, W / 2, 518);
    c.restore();

    c.fillStyle = divBottom;
    c.fillRect(92, 536, W - 184, 3);

    // 6-Attribute Split Grid
    var isGK = career.role === 'goalkeeper';
    var leftStats = [
      { val: career.games || 0, label: 'JOG' },
      { val: isGK ? (career.clean_sheets || 0) : (career.goals || 0), label: isGK ? 'SG' : 'GOL' },
      { val: isGK ? (career.national_caps || 0) : (career.assists || 0), label: isGK ? 'SEL' : 'AST' }
    ];
    var rightStats = [
      { val: career.titles || 0, label: 'TIT' },
      { val: career.awards || 0, label: 'PRM' },
      { val: career.national_caps || 0, label: 'SEL' }
    ];

    c.fillStyle = divBottom;
    c.fillRect(W / 2 - 1.5, 558, 3, 186);

    for (var i = 0; i < 3; i++) {
      var ry = 602 + i * 62;
      c.textAlign = 'right';
      c.fillStyle = textInkBottom;
      c.font = '700 54px "Teko", "Barlow Condensed", sans-serif';
      c.fillText(String(leftStats[i].val), W / 2 - 108, ry);
      c.textAlign = 'left';
      c.fillStyle = textMutedBottom;
      c.font = '700 34px "Rajdhani", "Barlow Condensed", sans-serif';
      c.fillText(leftStats[i].label, W / 2 - 96, ry - 5);

      c.textAlign = 'right';
      c.fillStyle = textInkBottom;
      c.font = '700 54px "Teko", "Barlow Condensed", sans-serif';
      c.fillText(String(rightStats[i].val), W / 2 + 124, ry);
      c.textAlign = 'left';
      c.fillStyle = textMutedBottom;
      c.font = '700 34px "Rajdhani", "Barlow Condensed", sans-serif';
      c.fillText(rightStats[i].label, W / 2 + 136, ry - 5);
    }

    c.fillStyle = divBottom;
    c.fillRect(184, 766, W - 368, 2);

    c.textAlign = 'center';
    c.fillStyle = textMutedBottom;
    c.font = '700 22px "Rajdhani", "Barlow Condensed", sans-serif';
    c.fillText('NOTA ' + String(career.score || 0) + ' · A LIGA', W / 2, 806);

    c.restore();

    // 3D Sculpted Metallic Shield Bevel Rim
    var rimGrad = c.createLinearGradient(0, 0, W, H);
    rimGrad.addColorStop(0, '#FFFFFF');
    rimGrad.addColorStop(0.22, skin.border);
    rimGrad.addColorStop(0.75, skin.border);
    rimGrad.addColorStop(1, 'rgba(0,0,0,0.45)');

    traceShield(c, W, H, 16);
    c.lineWidth = skin.isMythic ? 13 : 11;
    c.strokeStyle = rimGrad;
    c.stroke();

    traceShield(c, W, H, 28);
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(0,0,0,0.42)';
    c.stroke();

    traceShield(c, W, H, 32);
    c.lineWidth = 2;
    c.strokeStyle = skin.borderInner;
    c.stroke();
  }

  function countBallonDor(s) {
    var seasons = (s && Array.isArray(s.seasons)) ? s.seasons : [];
    var count = 0;
    for (var i = 0; i < seasons.length; i++) {
      var aw = seasons[i].awards || [];
      for (var j = 0; j < aw.length; j++) {
        var k = typeof aw[j] === 'string' ? aw[j] : (aw[j] && (aw[j].type || aw[j].key));
        if (k === 'ballon_dor') count++;
      }
    }
    return count;
  }

  var POSITION_LABELS_BY_LANG = {
    pt: { GK: 'GOL', CB: 'ZAG', LB: 'LE', RB: 'LD', LWB: 'ALA', RWB: 'ALD', CDM: 'VOL', CM: 'MC', CAM: 'MEI', LM: 'ME', RM: 'MD', LW: 'PE', RW: 'PD', CF: 'SA', ST: 'CA' },
    es: { GK: 'POR', CB: 'DFC', LB: 'LI', RB: 'LD', LWB: 'CAI', RWB: 'CAD', CDM: 'MCD', CM: 'MC', CAM: 'MCO', LM: 'MI', RM: 'MD', LW: 'EI', RW: 'ED', CF: 'SD', ST: 'DC' },
    en: { GK: 'GK', CB: 'CB', LB: 'LB', RB: 'RB', LWB: 'LWB', RWB: 'RWB', CDM: 'CDM', CM: 'CM', CAM: 'CAM', LM: 'LM', RM: 'RM', LW: 'LW', RW: 'RW', CF: 'CF', ST: 'ST' }
  };

  function getActiveLang() {
    try {
      var stored = localStorage.getItem('copero:lang') || localStorage.getItem('copero_lang') || localStorage.getItem('lang') || '';
      var docLang = document.documentElement.getAttribute('lang') || '';
      var raw = String(stored || docLang || 'pt-BR').toLowerCase();
      if (raw.indexOf('es') === 0) return 'es';
      if (raw.indexOf('en') === 0) return 'en';
    } catch (_) {}
    return 'pt';
  }

  function localizePosition(posCode) {
    var raw = String(posCode || 'ST').trim().toUpperCase();
    var lang = getActiveLang();
    var map = POSITION_LABELS_BY_LANG[lang] || POSITION_LABELS_BY_LANG.pt;
    return map[raw] || raw;
  }

  function buildCareerFromState(s, catalog) {
    if (!s || !s.player) return null;
    var p = s.player;
    var t = s.totals || {};
    var isGK = isGKState(s);
    var games = getTotalGames(s);
    var goals = isGK ? 0 : (t.goals || 0);
    var assists = isGK ? 0 : (t.assists || 0);
    var cleanSheets = isGK ? (t.cleanSheets || 0) : 0;
    var nCaps = getNationalCaps(s);
    var nGoals = 0, nAssists = 0, nClean = 0;
    var periods = Array.isArray(s.nationalTeamPeriods) ? s.nationalTeamPeriods : [];
    for (var i = 0; i < periods.length; i++) {
      var st = periods[i] && periods[i].stats ? periods[i].stats : periods[i];
      if (!st) continue;
      if (!isGK) {
        nGoals += (st.goals || 0);
        nAssists += (st.assists || 0);
      } else {
        nClean += (st.cleanSheets || 0);
      }
    }
    var titles = countTrophies(s);
    var awards = countAwards(s);
    var ballonDorCount = countBallonDor(s);
    var overall = getPeakOverall(s) || p.overall || 70;
    var score = overall * 20 + games
      + (isGK ? cleanSheets * 4 : goals * 5 + assists * 2)
      + nCaps
      + (isGK ? nClean * 3 : nGoals * 5 + nAssists * 2)
      + titles * 150 + awards * 300;
    var clubObj = getClubInfo(s, catalog || (latestDetail && latestDetail.catalog));
    return {
      surname: p.lastName || 'CRAQUE',
      shirtNumber: p.preferredNumber || 10,
      position: localizePosition(p.position || (isGK ? 'GK' : 'ST')),
      role: isGK ? 'goalkeeper' : 'outfield',
      overall: overall,
      games: games,
      goals: goals,
      assists: assists,
      clean_sheets: cleanSheets,
      national_caps: nCaps,
      titles: titles,
      awards: awards,
      ballonDorCount: ballonDorCount,
      country_code: (p.nationality && (p.nationality.iso_alpha2 || p.nationality.fifa_code)) || '',
      country_name: (p.nationality && p.nationality.name) || '',
      flagUrl: (p.nationality && p.nationality.flag_url) || '',
      clubLogoUrl: (clubObj && clubObj.logo_url) || '',
      score: score
    };
  }

  function buildCardStudioHTML(career, activeId, kicker, title, copyText, isModal) {
    var unlocked = getUnlockedPrestige(career);
    var unlockedMap = {};
    for (var u = 0; u < unlocked.length; u++) unlockedMap[unlocked[u].id] = true;

    var prestigeBtns = PRESTIGE_CARDS.map(function (sk) {
      var isOpen = !!unlockedMap[sk.id];
      var isAct = isOpen && sk.id === activeId;
      return (
        '<button type="button" class="aliga-skin-btn is-prestige' + (isAct ? ' is-active' : '') + (isOpen ? '' : ' is-locked') + '"' +
        ' data-skin="' + sk.id + '"' + (isOpen ? '' : ' disabled') +
        ' title="' + escapeHtml(sk.label + ' — ' + sk.req) + '">' +
          '<span class="aliga-skin-ico" aria-hidden="true">' + (isOpen ? sk.icon : SVG_ICONS.lock) + '</span>' +
          '<span>' + escapeHtml(sk.label) + '</span>' +
          '<small class="aliga-skin-req">' + escapeHtml(isOpen ? 'DESBLOQUEADO' : sk.req) + '</small>' +
        '</button>'
      );
    }).join('');

    var classicBtns = CARD_SKINS.map(function (sk) {
      return (
        '<button type="button" class="aliga-skin-btn' + (sk.id === activeId ? ' is-active' : '') + '" data-skin="' + sk.id + '">' +
          '<span class="aliga-skin-dot" style="background:' + sk.swatch + '"></span>' +
          '<span>' + escapeHtml(sk.label) + '</span>' +
        '</button>'
      );
    }).join('');

    var earnedBanner = unlocked.length > 0
      ? '<div class="aliga-earned-banner">★ VOCÊ DESBLOQUEOU ' + unlocked.length + ' CARD' + (unlocked.length === 1 ? ' LENDÁRIO' : 'S LENDÁRIOS') + ' NESTA CARREIRA: <strong>' + escapeHtml(unlocked[0].label) + '</strong>!</div>'
      : '';

    var stageHTML =
      '<div class="aliga-card-3d-stage">' +
        '<div class="aliga-card-3d-wrap">' +
          '<canvas class="aliga-card-canvas" aria-label="Carta Personalizada A Liga"></canvas>' +
          '<div class="aliga-card-foil" aria-hidden="true"></div>' +
        '</div>' +
      '</div>';

    var skinsHTML =
      earnedBanner +
      '<div class="aliga-skin-group-label">Cards Raros &amp; Ultra Lendários · Desbloqueados por mérito</div>' +
      '<div class="aliga-skin-bar" role="radiogroup" aria-label="Cards Lendários">' + prestigeBtns + '</div>' +
      '<div class="aliga-skin-group-label">Estilos Clássicos · A Liga</div>' +
      '<div class="aliga-skin-bar" role="radiogroup" aria-label="Estilos Clássicos">' + classicBtns + '</div>';

    var actionsHTML =
      '<div class="aliga-card-actions">' +
        '<p class="aliga-card-copy">' + copyText + '</p>' +
        '<button type="button" class="aliga-card-btn"><span>Baixar Minha Carta (PNG)</span><span class="aliga-btn-orb" aria-hidden="true">' + SVG_ICONS.download + '</span></button>' +
      '</div>';

    if (isModal) {
      return (
        '<div class="aliga-card-studio-modal-grid">' +
          '<div class="aliga-card-modal-left">' + stageHTML + '</div>' +
          '<div class="aliga-card-modal-right">' +
            skinsHTML +
            actionsHTML +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="aliga-card-panel-head">' +
        '<div>' +
          '<p class="aliga-card-panel-kicker">' + escapeHtml(kicker) + '</p>' +
          '<h3 class="aliga-card-panel-title">' + escapeHtml(title) + '</h3>' +
        '</div>' +
      '</div>' +
      skinsHTML +
      '<div class="aliga-card-panel-body">' +
        stageHTML +
        actionsHTML +
      '</div>'
    );
  }

  function wireCard3DTilt(container) {
    var stage = container.querySelector('.aliga-card-3d-stage');
    var wrap = container.querySelector('.aliga-card-3d-wrap');
    var foil = container.querySelector('.aliga-card-foil');
    if (!stage || !wrap) return;
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    stage.addEventListener('pointermove', function (ev) {
      var rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var px = (ev.clientX - rect.left) / rect.width;
      var py = (ev.clientY - rect.top) / rect.height;
      var ry = (px - 0.5) * 18;
      var rx = (0.5 - py) * 14;
      wrap.classList.add('is-tilting');
      wrap.style.setProperty('--rx', rx.toFixed(2) + 'deg');
      wrap.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      if (foil) {
        foil.style.setProperty('--gx', Math.round(px * 100) + '%');
        foil.style.setProperty('--gy', Math.round(py * 100) + '%');
        foil.style.setProperty('--glare-op', '1');
      }
    });
    stage.addEventListener('pointerleave', function () {
      wrap.classList.remove('is-tilting');
      wrap.style.setProperty('--rx', '0deg');
      wrap.style.setProperty('--ry', '0deg');
      if (foil) foil.style.setProperty('--glare-op', '0');
    });
  }

  function wireCardStudio(container, career, initialSkinId) {
    var activeId = initialSkinId || selectedSkinId;
    var canvas = container.querySelector('canvas');
    drawALigaCard(canvas, career, activeId);
    wireCard3DTilt(container);

    var skinBtns = container.querySelectorAll('.aliga-skin-btn:not(:disabled)');
    for (var i = 0; i < skinBtns.length; i++) {
      skinBtns[i].addEventListener('click', function (ev) {
        var id = ev.currentTarget.getAttribute('data-skin');
        activeId = id;
        if (CARD_SKINS.some(function (s) { return s.id === id; })) {
          selectedSkinId = id;
          try { localStorage.setItem(LS_SKIN, id); } catch (_) {}
        }
        var allBtns = container.querySelectorAll('.aliga-skin-btn');
        for (var j = 0; j < allBtns.length; j++) {
          allBtns[j].classList.toggle('is-active', allBtns[j].getAttribute('data-skin') === id);
        }
        drawALigaCard(canvas, career, activeId);
      });
    }

    var btn = container.querySelector('.aliga-card-btn');
    btn.addEventListener('click', function () {
      var slug = String(career.surname || 'craque').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'craque';
      var a = document.createElement('a');
      a.download = 'a-liga-' + slug + '-' + activeId + '.png';
      a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (window.__aligaFX) {
        window.__aligaFX.celebrate({
          kicker: 'Carta A Liga Salva',
          title: 'Card ' + getSkin(activeId).label + ' baixado!',
          sub: 'Compartilhe seu OVR com a galera.',
          icon: '🃏',
          tier: 'pitch',
          sound: 'pitch',
          confetti: 'small'
        });
      }
    });
  }

  var liveCardModalEl = null;
  function openLiveCardModal() {
    if (!latestDetail || !latestDetail.state) return;
    var career = buildCareerFromState(latestDetail.state, latestDetail.catalog);
    if (!career) return;
    var unlocked = getUnlockedPrestige(career);
    var initialSkin = unlocked.length > 0 ? unlocked[0].id : selectedSkinId;

    if (!liveCardModalEl) {
      liveCardModalEl = document.createElement('div');
      liveCardModalEl.className = 'aliga-modal-backdrop';
      liveCardModalEl.hidden = true;
      liveCardModalEl.addEventListener('click', function (ev) {
        if (ev.target === liveCardModalEl) liveCardModalEl.hidden = true;
      });
      document.body.appendChild(liveCardModalEl);
    }
    liveCardModalEl.innerHTML =
      '<div class="aliga-modal-box is-card-studio" role="dialog" aria-modal="true" aria-label="Carta A Liga ao vivo">' +
        '<div class="aliga-modal-head">' +
          '<div>' +
            '<p class="aliga-modal-kicker">A Liga · Ao Vivo</p>' +
            '<h2 class="aliga-modal-title">Personalizar Minha Carta</h2>' +
          '</div>' +
          '<button type="button" class="aliga-modal-close" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="aliga-card-studio-modal-body">' +
          buildCardStudioHTML(career, initialSkin, '', '', 'Atinja <strong>OVR 90+</strong> para liberar o <strong>Ultra Lendário</strong>, conquiste <strong>8× Bola de Ouro</strong> para <strong>Deus do Futebol</strong> ou dê a sorte de um evento <strong>1 em 1.000</strong>!', true) +
        '</div>' +
      '</div>';
    liveCardModalEl.querySelector('.aliga-modal-close').addEventListener('click', function () {
      liveCardModalEl.hidden = true;
    });
    wireCardStudio(liveCardModalEl, career, initialSkin);
    liveCardModalEl.hidden = false;
    if (window.__aligaMotion && typeof window.__aligaMotion.animateModal === 'function') {
      try { window.__aligaMotion.animateModal(liveCardModalEl); } catch (_) {}
    }
  }

  function injectALigaCard(summaryEl) {
    if (!summaryEl || summaryEl.__aligaCardInjected) return;

    var career = null;
    if (latestDetail && latestDetail.state) {
      career = buildCareerFromState(latestDetail.state, latestDetail.catalog);
    }
    if ((!career || !career.overall) && window.__coperoRanking && typeof window.__coperoRanking.extractCareer === 'function') {
      try { career = window.__coperoRanking.extractCareer(summaryEl); } catch (_) {}
    }
    if (!career || !career.overall) {
      summaryEl.__aligaCardPending = false;
      return;
    }
    summaryEl.__aligaCardInjected = true;

    var unlocked = getUnlockedPrestige(career);
    var initialSkin = unlocked.length > 0 ? unlocked[0].id : selectedSkinId;

    var panel = document.createElement('section');
    panel.className = 'aliga-card-panel';
    panel.innerHTML = buildCardStudioHTML(
      career,
      initialSkin,
      unlocked.length > 0 ? 'Card Lendário Desbloqueado' : 'Personalize Sua Carta',
      'Carta Oficial · A Liga',
      'Termine com <strong>OVR 90+</strong> para liberar o card <strong>Ultra Lendário</strong>, <strong>8× Bola de Ouro</strong> para <strong>Deus do Futebol</strong> ou ative um evento raro <strong>1 em 1.000</strong>. Publique acima para disputar o <strong>TOP 1 de OVR</strong>!'
    );
    wireCardStudio(panel, career, initialSkin);
    summaryEl.appendChild(panel);
  }

  /* ---------- Event Listeners ---------- */
  window.addEventListener('aliga:state', function (ev) {
    evaluateState(ev.detail);
  });

  window.addEventListener('aliga:achievement', function (ev) {
    var d = ev.detail || {};
    var ids = Array.isArray(d.ids) ? d.ids : [];
    if (!ids.length || !window.__aligaFX) return;
    var entries = (d.messages && d.messages.entries) || {};
    var first = entries[ids[0]];
    window.__aligaFX.celebrate({
      kicker: 'Conquista Desbloqueada',
      title: (first && first.title) ? first.title : (ids.length > 1 ? ids.length + ' Conquistas!' : 'Nova Conquista!'),
      sub: ids.length > 1 ? '+' + (ids.length - 1) + ' outra(s) conquista(s) na mesma temporada!' : (first && first.description ? first.description : 'Salva na sua sala de conquistas.'),
      icon: '🏅',
      tier: 'epic',
      sound: 'epic'
    });
  });

  window.addEventListener('aliga:sfx-change', updateHeaderTools);

  /* ---------- DOM Observer for Header Tools, Summary Card & Ranking Toast ---------- */
  var scanScheduled = false;
  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    window.requestAnimationFrame(function () {
      scanScheduled = false;
      scanDOM();
    });
  }

  function cleanupStaleCard() {
    if (document.querySelector('[data-career-phase="summary"]')) return;
    var panels = document.querySelectorAll('.aliga-card-panel');
    for (var i = 0; i < panels.length; i++) {
      var p = panels[i].parentElement;
      if (p) {
        delete p.__aligaCardInjected;
        delete p.__aligaCardPending;
      }
      if (panels[i].parentNode) panels[i].parentNode.removeChild(panels[i]);
    }
  }

  var crestMetricsCache = new Map();
  var crestProbeCanvas = null;

  function applyCrestMetrics(img, m) {
    if (!m || !img || !img.style) return;
    img.style.setProperty('--crest-eq-scale', String(m.scale));
    img.style.setProperty('--crest-eq-x', m.dx + '%');
    img.style.setProperty('--crest-eq-y', m.dy + '%');
  }

  function measureAndEqualizeCrest(img) {
    if (!img || img.dataset.aligaEqDone === '1') return;
    var src = img.currentSrc || img.getAttribute('src') || '';
    if (!src || src.indexOf('/media/logos/football/') === -1) return;

    if (crestMetricsCache.has(src)) {
      img.dataset.aligaEqDone = '1';
      applyCrestMetrics(img, crestMetricsCache.get(src));
      return;
    }

    if (!img.complete || img.naturalWidth === 0) {
      if (!img.dataset.aligaEqBound) {
        img.dataset.aligaEqBound = '1';
        img.addEventListener('load', function () { measureAndEqualizeCrest(img); }, { once: true });
      }
      return;
    }

    img.dataset.aligaEqDone = '1';
    try {
      if (!crestProbeCanvas) {
        crestProbeCanvas = document.createElement('canvas');
        crestProbeCanvas.width = 64;
        crestProbeCanvas.height = 64;
      }
      var ctx = crestProbeCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      var nw = img.naturalWidth || 64;
      var nh = img.naturalHeight || 64;
      var fit = Math.min(64 / nw, 64 / nh);
      var dw = Math.max(1, Math.round(nw * fit));
      var dh = Math.max(1, Math.round(nh * fit));
      var ox = Math.floor((64 - dw) / 2);
      var oy = Math.floor((64 - dh) / 2);

      ctx.clearRect(0, 0, 64, 64);
      ctx.drawImage(img, ox, oy, dw, dh);
      var data = ctx.getImageData(0, 0, 64, 64).data;
      var minX = 64, minY = 64, maxX = -1, maxY = -1;
      for (var y = 0; y < 64; y++) {
        for (var x = 0; x < 64; x++) {
          if (data[(y * 64 + x) * 4 + 3] > 14) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX || maxY < minY) return;

      var fillW = (maxX - minX + 1) / 64;
      var fillH = (maxY - minY + 1) / 64;
      var maxDim = Math.max(fillW, fillH);
      var geoMean = Math.sqrt(fillW * fillH);
      // Equalize visual mass while ensuring tight shields never clip outside the square pedestal
      var targetScale = 0.80 / Math.max(0.45, geoMean);
      var safeCap = 0.94 / Math.max(0.45, maxDim);
      var scale = Math.max(0.92, Math.min(1.34, Math.min(targetScale, safeCap)));

      var cx = (minX + maxX + 1) / 128;
      var cy = (minY + maxY + 1) / 128;
      var dx = Math.max(-8, Math.min(8, Math.round((0.5 - cx) * 100 * 10) / 10));
      var dy = Math.max(-8, Math.min(8, Math.round((0.5 - cy) * 100 * 10) / 10));

      var metrics = { scale: Math.round(scale * 1000) / 1000, dx: dx, dy: dy };
      crestMetricsCache.set(src, metrics);
      applyCrestMetrics(img, metrics);
    } catch (_e) {}
  }

  function enhance3DEmblems() {
    var imgs = document.querySelectorAll('main img[src*="/media/logos/football/"]:not([aria-hidden="true"])');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (!img.dataset.aliga3d) {
        img.dataset.aliga3d = '1';
        var cls = String(img.className || '');
        var rect = img.getBoundingClientRect ? img.getBoundingClientRect() : null;
        var bigByRect = rect && (rect.width >= 22 || rect.height >= 22);
        var bigByClass = /(?:h-(?:7|8|9|10|11|12|14|16|20|full)|max-h-\[|w-\[60%\]|var\(--asset-s)/.test(cls);
        if (bigByRect || bigByClass) {
          img.classList.add('aliga-badge-3d-lg');
        }
      }
      measureAndEqualizeCrest(img);
    }
  }

  function scanDOM() {
    ensureHeaderTools();
    enhance3DEmblems();
    var summary = document.querySelector('[data-career-phase="summary"]');
    if (summary) {
      if (!summary.__aligaCardInjected && !summary.__aligaCardPending) {
        summary.__aligaCardPending = true;
        setTimeout(function () { injectALigaCard(summary); }, 250);
      }
    } else {
      cleanupStaleCard();
    }
    if (latestDetail && latestDetail.state && latestDetail.state.phase === 'career') {
      syncGazeta(latestDetail.state, latestDetail.catalog);
    }
  }

  var observer = new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      var added = mutations[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        var n = added[j];
        if (n && n.nodeType === 1 && n.classList && n.classList.contains('cr-toast')) {
          if (window.__aligaFX) {
            window.__aligaFX.confetti('small');
            window.__aligaFX.play('trophy');
          }
        }
      }
    }
    scheduleScan();
  });

  function init() {
    scanDOM();
    var target = document.body || document.documentElement;
    observer.observe(target, { childList: true, subtree: true });
  }

  window.__aligaFeatures = {
    openMissions: openMissionsModal,
    openBallMenu: openBallMenu,
    closeBallMenu: closeBallMenu,
    missions: MISSIONS,
    getUnlockedMissions: function () { return unlockedMissions; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
