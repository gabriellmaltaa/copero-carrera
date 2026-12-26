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

  function getClubName(state, catalog) {
    if (!state || !state.player || !state.player.currentTeamId || !catalog) return '';
    var id = state.player.currentTeamId;
    var teams = catalog.teams || catalog.teamsById || null;
    if (teams) {
      if (Array.isArray(teams)) {
        for (var i = 0; i < teams.length; i++) {
          if (teams[i] && teams[i].id === id) return teams[i].name || teams[i].short_name || '';
        }
      } else if (teams[id]) {
        return teams[id].name || teams[id].short_name || '';
      }
    }
    return '';
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Header Controls (Sound + Desafios) ---------- */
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

    var missionBtn = tools.querySelector('.aliga-missions-btn');
    if (!missionBtn) {
      missionBtn = document.createElement('button');
      missionBtn.type = 'button';
      missionBtn.className = 'aliga-tool-btn aliga-missions-btn';
      missionBtn.setAttribute('aria-label', 'Desafios A Liga');
      missionBtn.addEventListener('click', openMissionsModal);
      tools.appendChild(missionBtn);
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
        soundBtn.textContent = muted ? '🔇' : '🔊';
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
        rouletteBtn.textContent = '🎡';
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
          '<span aria-hidden="true">🎯</span>' +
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
      return (
        '<div class="aliga-mission-item' + (isDone ? ' is-done' : '') + '">' +
          '<div class="aliga-mission-badge" aria-hidden="true">' + m.icon + '</div>' +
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
    if (ev.key === 'Escape' && modalEl && !modalEl.hidden) closeMissionsModal();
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
      '<span class="aliga-gazeta-meta">' + escapeHtml(h.meta) + '</span>';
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

    prevSnap = snap;
    syncGazeta(s, catalog);
  }

  /* ---------- Collectible "A Liga Card" Canvas Generator ---------- */
  function getCardTier(career) {
    var score = career.score || 0;
    var ovr = career.overall || 0;
    if (score >= 5200 || ovr >= 92 || (career.awards || 0) >= 2) {
      return { name: 'LENDA SUPREMA', bg1: '#2A2108', bg2: '#0E0D09', accent: '#FACC15', border: '#EAB308', text: '#FEF9C3' };
    }
    if (score >= 3400 || ovr >= 87) {
      return { name: 'ÍDOLO', bg1: '#18241C', bg2: '#0C100E', accent: '#EAB308', border: '#CA8A04', text: '#F5F6F4' };
    }
    if (score >= 2200 || ovr >= 82) {
      return { name: 'CRAQUE', bg1: '#1E2321', bg2: '#0F1211', accent: '#4ADE80', border: '#16A34A', text: '#F5F6F4' };
    }
    if (ovr >= 76) {
      return { name: 'TITULAR', bg1: '#1B1F22', bg2: '#0E1012', accent: '#CBD5E1', border: '#64748B', text: '#F1F5F9' };
    }
    return { name: 'PROMESSA', bg1: '#231A14', bg2: '#110E0C', accent: '#D97706', border: '#92400E', text: '#FEF3C7' };
  }

  function drawALigaCard(canvas, career) {
    var W = 640;
    var H = 880;
    canvas.width = W;
    canvas.height = H;
    var c = canvas.getContext('2d');
    var tier = getCardTier(career);

    // Card outer background
    var grad = c.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, tier.bg1);
    grad.addColorStop(1, tier.bg2);
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);

    // Subtle athletic diagonal stripe texture
    c.strokeStyle = 'rgba(255,255,255,0.03)';
    c.lineWidth = 2;
    for (var x = -H; x < W + H; x += 22) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + H, H);
      c.stroke();
    }

    // Double championship frame
    c.strokeStyle = tier.border;
    c.lineWidth = 8;
    c.strokeRect(18, 18, W - 36, H - 36);
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.lineWidth = 2;
    c.strokeRect(32, 32, W - 64, H - 64);

    // Top bar: A LIGA + TIER BADGE
    c.fillStyle = tier.accent;
    c.fillRect(48, 52, 130, 36);
    c.fillStyle = '#0B0D0C';
    c.font = '800 22px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('A LIGA · 26', 113, 78);

    c.fillStyle = tier.accent;
    c.font = '800 22px "Barlow Condensed", sans-serif';
    c.textAlign = 'right';
    c.fillText(tier.name, W - 52, 78);

    // Big OVR + Position block
    c.textAlign = 'left';
    c.fillStyle = tier.accent;
    c.font = '800 132px "Barlow Condensed", sans-serif';
    c.fillText(String(career.overall || 75), 52, 232);

    c.fillStyle = '#F5F6F4';
    c.font = '800 42px "Barlow Condensed", sans-serif';
    c.fillText(String(career.position || 'ATA').toUpperCase(), 58, 282);

    if (career.country_name || career.country_code) {
      c.fillStyle = '#B7BFBA';
      c.font = '700 24px "Barlow Condensed", sans-serif';
      c.fillText(String(career.country_name || career.country_code).toUpperCase(), 58, 318);
    }

    // Shield Crest on right side
    c.save();
    c.translate(W - 225, 118);
    c.scale(2.5, 2.5);
    c.beginPath();
    c.moveTo(8, 8);
    c.lineTo(56, 8);
    c.lineTo(56, 33);
    c.bezierCurveTo(56, 47.5, 45.8, 57.4, 32, 62);
    c.bezierCurveTo(18.2, 57.4, 8, 47.5, 8, 33);
    c.closePath();
    c.fillStyle = '#131715';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = tier.accent;
    c.stroke();

    c.fillStyle = tier.accent;
    c.font = '800 26px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('A', 32, 43);
    c.restore();

    // Divider
    c.fillStyle = tier.border;
    c.fillRect(52, 355, W - 104, 3);

    // Player Name
    var displayName = String(career.surname || 'CRAQUE').toUpperCase().slice(0, 18);
    c.textAlign = 'center';
    c.fillStyle = '#FFFFFF';
    c.font = '800 66px "Barlow Condensed", sans-serif';
    c.fillText(displayName, W / 2, 430);

    // Score pill
    c.fillStyle = 'rgba(234,179,8,0.14)';
    c.fillRect(140, 456, W - 280, 56);
    c.strokeStyle = tier.border;
    c.lineWidth = 2;
    c.strokeRect(140, 456, W - 280, 56);
    c.fillStyle = tier.accent;
    c.font = '800 32px "Barlow Condensed", sans-serif';
    c.fillText('NOTA A LIGA: ' + String(career.score || 0) + ' PTS', W / 2, 495);

    // Stats 2x3 grid
    var isGK = career.role === 'goalkeeper';
    var stats = [
      { label: 'JOGOS', val: career.games || 0 },
      { label: isGK ? 'SEM SOFRER GOL' : 'GOLS', val: isGK ? (career.clean_sheets || 0) : (career.goals || 0) },
      { label: isGK ? 'SELEÇÃO (J)' : 'ASSISTÊNCIAS', val: isGK ? (career.national_caps || 0) : (career.assists || 0) },
      { label: 'TÍTULOS', val: career.titles || 0 },
      { label: 'PRÊMIOS', val: career.awards || 0 },
      { label: 'SELEÇÃO', val: (career.national_caps || 0) + ' J' }
    ];

    var startY = 550;
    var colW = (W - 104) / 3;
    for (var i = 0; i < stats.length; i++) {
      var col = i % 3;
      var row = Math.floor(i / 3);
      var bx = 52 + col * colW;
      var by = startY + row * 124;

      c.fillStyle = 'rgba(255,255,255,0.04)';
      c.fillRect(bx + 6, by, colW - 12, 106);
      c.strokeStyle = 'rgba(255,255,255,0.09)';
      c.lineWidth = 1.5;
      c.strokeRect(bx + 6, by, colW - 12, 106);

      c.fillStyle = '#FFFFFF';
      c.font = '800 46px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText(String(stats[i].val), bx + colW / 2, by + 56);

      c.fillStyle = '#A3ACA7';
      c.font = '700 18px "Barlow Condensed", sans-serif';
      c.fillText(stats[i].label, bx + colW / 2, by + 88);
    }

    // Footer watermark
    c.fillStyle = '#7E8782';
    c.font = '700 18px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('A LIGA · SIMULADOR DE CARREIRA · COPERO-CARRERA.VERCEL.APP', W / 2, H - 50);
  }

  function buildCareerFromState(s) {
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
    var overall = getPeakOverall(s) || p.overall || 70;
    var score = overall * 20 + games
      + (isGK ? cleanSheets * 4 : goals * 5 + assists * 2)
      + nCaps
      + (isGK ? nClean * 3 : nGoals * 5 + nAssists * 2)
      + titles * 150 + awards * 300;
    return {
      surname: p.lastName || 'CRAQUE',
      position: p.position || 'ATA',
      role: isGK ? 'goalkeeper' : 'outfield',
      overall: overall,
      games: games,
      goals: goals,
      assists: assists,
      clean_sheets: cleanSheets,
      national_caps: nCaps,
      titles: titles,
      awards: awards,
      country_code: (p.nationality && (p.nationality.iso_alpha2 || p.nationality.fifa_code)) || '',
      country_name: (p.nationality && p.nationality.name) || '',
      score: score
    };
  }

  function injectALigaCard(summaryEl) {
    if (!summaryEl || summaryEl.__aligaCardInjected) return;

    var career = null;
    if (window.__coperoRanking && typeof window.__coperoRanking.extractCareer === 'function') {
      try { career = window.__coperoRanking.extractCareer(summaryEl); } catch (_) {}
    }
    if ((!career || !career.overall) && latestDetail && latestDetail.state) {
      career = buildCareerFromState(latestDetail.state);
    }
    if (!career || !career.overall) {
      summaryEl.__aligaCardPending = false;
      return;
    }
    summaryEl.__aligaCardInjected = true;

    var panel = document.createElement('section');
    panel.className = 'aliga-card-panel';
    panel.innerHTML =
      '<div class="aliga-card-panel-head">' +
        '<div>' +
          '<p class="aliga-card-panel-kicker">Exclusivo A Liga</p>' +
          '<h3 class="aliga-card-panel-title">Sua Carta Colecionável</h3>' +
        '</div>' +
      '</div>' +
      '<div class="aliga-card-panel-body">' +
        '<canvas class="aliga-card-canvas" aria-label="Carta colecionável A Liga"></canvas>' +
        '<div class="aliga-card-actions">' +
          '<p class="aliga-card-copy">Carta gerada automaticamente com o nível, nota e números finais da sua carreira em <strong>A Liga</strong>. Salve em PNG para compartilhar com a galera.</p>' +
          '<button type="button" class="aliga-card-btn">⬇ Baixar Carta (PNG)</button>' +
        '</div>' +
      '</div>';

    var canvas = panel.querySelector('canvas');
    drawALigaCard(canvas, career);

    var btn = panel.querySelector('.aliga-card-btn');
    btn.addEventListener('click', function () {
      var slug = String(career.surname || 'craque').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'craque';
      var a = document.createElement('a');
      a.download = 'a-liga-carta-' + slug + '.png';
      a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (window.__aligaFX) {
        window.__aligaFX.celebrate({
          kicker: 'Carta Salva',
          title: 'Carta A Liga baixada!',
          sub: 'Compartilhe seus números com os amigos.',
          icon: '🃏',
          tier: 'pitch',
          sound: 'pitch',
          confetti: 'small'
        });
      }
    });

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

  function scanDOM() {
    ensureHeaderTools();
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
    missions: MISSIONS,
    getUnlockedMissions: function () { return unlockedMissions; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
