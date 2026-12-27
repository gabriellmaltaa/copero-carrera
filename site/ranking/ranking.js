/* Ranking online em tempo real do Simulador de Carreira (Copero).
 * - Sem configuração (url/anonKey ausentes ou enabled=false), a UI mostra
 *   "ranking não ativado" e o jogo continua funcionando offline.
 * - Quando configurado (npm run db:provision), usa Supabase (PostgREST + Realtime).
 * - A nota (score) segue a mesma fórmula do Postgres (coluna gerada em supabase/schema.sql).
 */
(function () {
  'use strict';
  if (window.__coperoRanking) return;

  var CONFIG_URL = '/ranking/ranking-config.json';
  var SUPABASE_SCRIPT = '/ranking/supabase.js';
  var LS_NICK = 'copero:ranking:nickname:v1';
  var LS_SUBS = 'copero:ranking:submissions:v1';
  var LS_LANG = 'copero:minigames:career-simulator:language:v1';
  var DEFAULT_TABLE = 'career_leaderboard';
  var ROW_COLUMNS = 'id,created_at,nickname,country_code,position,role,overall,games,goals,assists,clean_sheets,national_caps,national_goals,national_assists,national_clean_sheets,titles,awards,score,career_key';

  // ---------- i18n ----------
  var STR = {
    pt: {
      fab: 'Ranking',
      modalTitle: 'Ranking · A Liga',
      eyebrowLive: 'Ao vivo',
      eyebrowWait: 'Conectando',
      eyebrowOff: 'Ranking online',
      loading: 'Carregando ranking...',
      emptyTitle: 'Nenhuma carreira publicada ainda',
      emptyText: 'Jogue uma carreira e publique a nota no resumo do jogador.',
      errorTitle: 'Não foi possível carregar o ranking',
      errorText: 'Verifique a conexão e tente novamente.',
      retry: 'Tentar novamente',
      disabledTitle: 'Ranking online não ativado',
      disabledText: 'Configure o Supabase (npm run db:provision) para ativar o ranking em tempo real.',
      close: 'Fechar',
      you: 'Você',
      statGames: 'jogos', statGoals: 'gols', statAst: 'assist.', statCS: 'SG', statGC: 'GC', statTitles: 'títulos', statAwards: 'prêmios',
      subLine: 'OVR {ovr} · {position} · {stats}',
      newRow: 'Novo craque no ranking: {nick} · OVR {ovr}',
      footNote: 'Ranking ordenado pelo maior Overall (OVR) — o melhor OVR fica TOP 1! Em caso de empate no OVR, desempate pela Nota A Liga.',
      cardTitle: 'Ranking online',
      nickPlaceholder: 'Apelido (2 a 24 letras)',
      submit: 'Publicar no ranking',
      submitting: 'Publicando...',
      viewRanking: 'Ver ranking',
      already: 'Esta carreira já foi publicada',
      alreadyMsg: 'Esta carreira já consta no ranking.',
      nickInvalid: 'Use um apelido de 2 a 24 caracteres.',
      publishError: 'Não foi possível publicar agora. Tente novamente.',
      pubMsg: 'Carreira publicada!'
    },
    es: {
      fab: 'Ranking',
      modalTitle: 'Ranking de carrera',
      eyebrowLive: 'En vivo',
      eyebrowWait: 'Conectando',
      eyebrowOff: 'Ranking online',
      loading: 'Cargando ranking...',
      emptyTitle: 'Aún no hay carreras publicadas',
      emptyText: 'Jue una carrera y publique la nota en el resumen del jugador.',
      errorTitle: 'No se pudo cargar el ranking',
      errorText: 'Revise la conexión e intente de nuevo.',
      retry: 'Reintentar',
      disabledTitle: 'Ranking online no activado',
      disabledText: 'Configure Supabase (npm run db:provision) para activar el ranking en tiempo real.',
      close: 'Cerrar',
      you: 'Tú',
      statGames: 'partidos', statGoals: 'goles', statAst: 'asist.', statCS: 'VI', statGC: 'GC', statTitles: 'títulos', statAwards: 'premios',
      subLine: 'OVR {ovr} · {position} · {stats}',
      newRow: 'Nueva carrera en el ranking: {nick} · {score} pts',
      footNote: 'Nota = overall×20 + partidos + goles×5 + asist.×2 + goles/asist. de la selección + títulos×150 + premios×300. Arqueros puntúan por partidos sin recibir gol.',
      cardTitle: 'Ranking online',
      nickPlaceholder: 'Apodo (2 a 24 letras)',
      submit: 'Publicar en el ranking',
      submitting: 'Publicando...',
      viewRanking: 'Ver ranking',
      already: 'Esta carrera ya fue publicada',
      alreadyMsg: 'Esta carrera ya consta en el ranking.',
      nickInvalid: 'Use un apodo de 2 a 24 caracteres.',
      publishError: 'No se pudo publicar ahora. Inténtalo de nuevo.',
      pubMsg: '¡Carrera publicada!'
    },
    en: {
      fab: 'Ranking',
      modalTitle: 'Career leaderboard',
      eyebrowLive: 'Live',
      eyebrowWait: 'Connecting',
      eyebrowOff: 'Ranking online',
      loading: 'Loading leaderboard...',
      emptyTitle: 'No careers published yet',
      emptyText: 'Play a career and publish the score in the player summary.',
      errorTitle: 'Could not load the leaderboard',
      errorText: 'Check the connection and try again.',
      retry: 'Retry',
      disabledTitle: 'Ranking online not activated',
      disabledText: 'Configure Supabase (npm run db:provision) to activate the real-time ranking.',
      close: 'Close',
      you: 'You',
      statGames: 'apps', statGoals: 'goals', statAst: 'assists', statCS: 'CS', statGC: 'GA', statTitles: 'titles', statAwards: 'awards',
      subLine: 'OVR {ovr} · {position} · {stats}',
      newRow: 'New career on the leaderboard: {nick} · {score} pts',
      footNote: 'Score = overall×20 + games + goals×5 + assists×2 + national goals/assists + titles×150 + awards×300. Goalkeepers count games without conceding.',
      cardTitle: 'Ranking online',
      nickPlaceholder: 'Nickname (2 to 24 chars)',
      submit: 'Publish to the ranking',
      submitting: 'Publishing...',
      viewRanking: 'View ranking',
      already: 'This career was already published',
      alreadyMsg: 'This career is already on the leaderboard.',
      nickInvalid: 'Use a nickname of 2 to 24 characters.',
      publishError: 'Could not publish now. Try again.',
      pubMsg: 'Career published!'
    }
  };

  // ---------- i18n helpers ----------
  var currentLang = 'pt';
  function initLang() {
    currentLang = 'pt';
    try {
      var v = localStorage.getItem(LS_LANG);
      if (typeof v === 'string' && STR[v] && ['pt', 'es', 'en'].indexOf(v) >= 0) {
        currentLang = v;
        return;
      }
      // Prefer active pressed language toggle or <html lang> before OS/browser locale
      var activeBtn = typeof document !== 'undefined' && document.querySelector('[data-career-phase="intro"] div.inline-flex.rounded-full button[aria-pressed="true"]');
      if (activeBtn) {
        var txt = String(activeBtn.textContent || '').trim().toLowerCase();
        if (txt.indexOf('es') >= 0) { currentLang = 'es'; return; }
        if (txt.indexOf('en') >= 0) { currentLang = 'en'; return; }
        if (txt.indexOf('pt') >= 0) { currentLang = 'pt'; return; }
      }
      var docLang = typeof document !== 'undefined' ? String(document.documentElement.lang || '').toLowerCase() : '';
      if (docLang.indexOf('es') === 0) { currentLang = 'es'; return; }
      if (docLang.indexOf('en') === 0) { currentLang = 'en'; return; }
      if (docLang.indexOf('pt') === 0) { currentLang = 'pt'; return; }
      if (typeof navigator !== 'undefined' && navigator.language) {
        var n = String(navigator.language).toLowerCase();
        if (n.indexOf('es') === 0) currentLang = 'es';
        else if (n.indexOf('en') === 0) currentLang = 'en';
      }
    } catch (e) {}
  }
  initLang();
  function t(key) { return STR[currentLang] ? STR[currentLang][key] : undefined; }
  function tFmt(key, ctx) {
    var v = t(key);
    if (typeof v !== 'function') return v;
    try { return v(ctx || {}); } catch (e) { return ''; }
  }

  // ---------- posição (código interno) ----------
  var POSITION_CODE_LABELS = {
    LW: ['EI', 'LW', 'PE'],
    ST: ['DC', 'ST', 'CA'],
    RW: ['ED', 'RW', 'PD'],
    LM: ['MI', 'LM', 'ME'],
    CAM: ['MCO', 'CAM', 'MEI'],
    RM: ['MD', 'RM', 'MD'],
    CM: ['MC', 'MC', 'MC'],
    LB: ['LI', 'LB', 'LE'],
    RB: ['LD', 'RB', 'LD'],
    CDM: ['MCD', 'CDM', 'VOL'],
    CB: ['DFC', 'CB', 'ZAG'],
    GK: ['POR', 'GK', 'GOL']
  };
  var POSITION_FROM_LABEL = {};
  for (var code in POSITION_CODE_LABELS) {
    var labels = POSITION_CODE_LABELS[code] || [];
    for (var i = 0; i < labels.length; i++) POSITION_FROM_LABEL[labels[i].toUpperCase()] = code;
  }
  function positionLabel(code) {
    if (!code || code === 'OUT' || !POSITION_CODE_LABELS[code]) return code || '-';
    var arr = POSITION_CODE_LABELS[code] || [];
    var idx = (currentLang === 'en') ? 1 : (currentLang === 'es') ? 0 : 2;
    return arr[idx] || code;
  }
  // ---------- parsing do resumo da carreira ----------
  function numValue(text) {
    if (text === null || text === undefined) return null;
    var m = /^\s*-?\d+/.exec(String(text));
    return m ? parseInt(m[0], 10) : null;
  }
  function statsGridValues(scope) {
    if (!scope || !scope.querySelectorAll) return [0, 0, 0];
    var grids = scope.querySelectorAll('div.grid.grid-cols-3');
    if (!grids || !grids.length) return [0, 0, 0];
    var grid = grids[0];
    var vals = [0, 0, 0];
    var kids = Array.prototype.slice.call(grid.children).filter(function (el) { return el && el.tagName === 'DIV'; });
    for (var i = 0; i < Math.min(kids.length, 3); i++) {
      var spans = kids[i] ? kids[i].querySelectorAll('span') : [];
      if (!spans.length) continue;
      var n = numValue(spans[spans.length - 1].textContent);
      if (n !== null) vals[i] = n;
    }
    return vals;
  }
  function detectRole(scope) {
    if (!scope || !scope.querySelector) return 'outfield';
    var el = scope.querySelector('span.bg-amber-500, span.bg-blue-500, span.bg-emerald-500, span.bg-purple-500, span.bg-rose-500');
    if (!el) return 'outfield';
    var cls = el.className || '';
    if (cls.indexOf('bg-amber-500') >= 0) return 'goalkeeper';
    if (cls.indexOf('bg-blue-500') >= 0) return 'defensive';
    if (cls.indexOf('bg-emerald-500') >= 0) return 'support';
    if (cls.indexOf('bg-purple-500') >= 0) return 'creator';
    if (cls.indexOf('bg-rose-500') >= 0) return 'attacker';
    return 'outfield';
  }
  function extractCareer(rootEl) {
    var root = rootEl;
    if (!root) {
      if (typeof document !== 'undefined' && document.querySelector) root = document.querySelector('[data-career-phase="summary"]');
    }
    if (!root || !root.querySelector) return null;
    var header = root.querySelector('header');
    if (!header) return null;
    var sections = Array.prototype.filter.call(header.children, function (el) { return el && el.tagName === 'SECTION'; });
    if (sections.length < 3) return null;
    var player = sections[0];
    var national = sections[1];
    var awardsSec = sections[2];

    var h1 = player.querySelector('h1');
    var surname = ((h1 ? (h1.getAttribute('title') || h1.textContent) : '')) || '';
    surname = String(surname).trim();

    var role = detectRole(player);
    var posText = '';
    var roleEl = player.querySelector('span.bg-amber-500, span.bg-blue-500, span.bg-emerald-500, span.bg-purple-500, span.bg-rose-500');
    if (roleEl) posText = (roleEl.textContent || '').trim().toUpperCase();
    var position = POSITION_FROM_LABEL[posText] || 'OUT';
    var isGK = (role === 'goalkeeper');

    // overall (OVR)
    var overall = 0;
    var ovrLabel = null;
    var ovrSpans = player.querySelectorAll('span');
    for (var oi = 0; oi < ovrSpans.length; oi++) {
      if ((ovrSpans[oi].textContent || '').trim() === 'OVR') { ovrLabel = ovrSpans[oi]; break; }
    }
    if (ovrLabel) {
      var pEl = ovrLabel.parentElement;
      if (pEl) {
        var pSpans = pEl.querySelectorAll('span');
        if (pSpans.length) {
          var n = numValue(pSpans[pSpans.length - 1].textContent);
          if (n !== null) overall = n;
        }
      }
    }

    // clubes
    var clubEls = root.querySelectorAll('article');
    var clubs = [];
    var clubGames = 0, clubGoals = 0, clubAssists = 0, clubClean = 0, clubTitles = 0;
    for (var ci = 0; ci < clubEls.length; ci++) {
      var club = clubEls[ci];
      var h3 = club.querySelector('h3');
      var shortName = h3 ? (h3.textContent || '').trim() : '';
      var fullName = h3 ? (h3.getAttribute('title') || shortName) : shortName;
      var cStats = statsGridValues(club);
      var cGames = cStats[0] || 0;
      var cGoals = isGK ? 0 : (cStats[1] || 0);
      var cAssists = isGK ? 0 : (cStats[2] || 0);
      var cClean = isGK ? (cStats[1] || 0) : 0;
      var cConceded = isGK ? (cStats[2] || 0) : 0;
      var cTitles = club.querySelectorAll('img[title]').length;
      clubs.push({ shortName: shortName, fullName: fullName, games: cGames, goals: cGoals, assists: cAssists, cleanSheets: cClean, goalsConceded: cConceded, titles: cTitles });
      clubGames += cGames;
      if (!isGK) { clubGoals += cGoals; clubAssists += cAssists; }
      else { clubClean += cClean; }
      clubTitles += cTitles;
    }

    // seleção
    var flagImg = national.querySelector('img[src*="/flags/4x3/"]');
    var countryCode = null;
    if (flagImg) {
      var src = flagImg.getAttribute('src') || '';
      var m2 = /\/flags\/4x3\/([^/?#]+)/.exec(src);
      if (m2) {
        var fname = m2[1].replace(/\.[^.]+$/, '').toUpperCase();
        if (/^[A-Z]{2}(-[A-Z]{2,3})?$/.test(fname)) countryCode = fname;
      }
    }
    var countryP = national.querySelector('p');
    var countryName = countryP ? (countryP.textContent || '').trim() : '';
    var nStatsVals = statsGridValues(national);
    var nCaps = nStatsVals[0] || 0;
    var nTitles = national.querySelectorAll('img[title]').length;
    var awardsCount = awardsSec.querySelectorAll('img[title]').length;

    var games = clubGames + nCaps;
    var goals = (isGK ? 0 : clubGoals) + (isGK ? 0 : (nStatsVals[1] || 0));
    var assists = (isGK ? 0 : clubAssists) + (isGK ? 0 : (nStatsVals[2] || 0));
    var cleanSheets = isGK ? (clubClean + (nStatsVals[1] || 0)) : 0;
    var nationalCleanSheets = isGK ? (nStatsVals[1] || 0) : 0;
    var nationalGoals = isGK ? 0 : (nStatsVals[1] || 0);
    var nationalAssists = isGK ? 0 : (nStatsVals[2] || 0);
    var titles = clubTitles + nTitles;

    var c = {
      nickname: null,
      surname: surname,
      summaryTitle: (player.querySelector('p') ? (player.querySelector('p').textContent || '').trim() : ''),
      position: position,
      role: isGK ? 'goalkeeper' : (role || 'outfield'),
      overall: overall,
      games: games,
      goals: goals,
      assists: assists,
      clean_sheets: cleanSheets,
      national_caps: nCaps,
      national_goals: nationalGoals,
      national_assists: nationalAssists,
      national_clean_sheets: nationalCleanSheets,
      titles: titles,
      awards: awardsCount,
      country_code: countryCode,
      country_name: countryName,
      clubs: clubs
    };
    c.score = scoreOf(c);
    c.careerKey = careerKey(c);
    return c;
  }
  // ---------- score (mesma fórmula do Postgres) ----------
  function scoreOf(c) {
    if (!c) return 0;
    var isGK = (c.role === 'goalkeeper');
    var s = (c.overall || 0) * 20 + (c.games || 0);
    if (isGK) s += (c.clean_sheets || 0) * 4;
    else s += (c.goals || 0) * 5 + (c.assists || 0) * 2;
    s += (c.national_caps || 0);
    if (isGK) s += (c.national_clean_sheets || 0) * 3;
    else s += (c.national_goals || 0) * 5 + (c.national_assists || 0) * 2;
    s += (c.titles || 0) * 150 + (c.awards || 0) * 300;
    return s;
  }
  // ---------- career_key (hash determinístico, sem dados pessoais) ----------
  function fnv1a(str, seed) {
    var h = ((seed >>> 0) || 0x811c9dc5) >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  function careerKey(c) {
    if (!c) return '';
    var clubsStr = (c.clubs || []).map(function (cl) {
      return [cl.shortName, cl.games, cl.goals, cl.assists, cl.cleanSheets, cl.goalsConceded, cl.titles].join('|');
    }).join(';');
    var s = [c.surname || '', c.position || 'OUT', c.role || 'outfield', c.overall, c.games, c.goals, c.assists,
      c.clean_sheets, c.national_caps, c.national_goals, c.national_assists, c.national_clean_sheets,
      c.titles, c.awards, c.country_code || '', clubsStr].join('#');
    return 'v1-' + fnv1a(s, 2166136261) + fnv1a(s + '::salt', 374761393);
  }
  // ---------- payload enviado ao Postgres ----------
  function buildPayload(c, nickname) {
    var profile = (window.__aligaAuth && typeof window.__aligaAuth.getProfile === 'function')
      ? window.__aligaAuth.getProfile()
      : null;
    var payload = {
      nickname: nickname,
      career_key: c.careerKey,
      country_code: c.country_code || null,
      position: c.position,
      role: c.role,
      overall: c.overall,
      games: c.games,
      goals: c.goals,
      assists: c.assists,
      clean_sheets: c.clean_sheets,
      national_caps: c.national_caps,
      national_goals: c.national_goals,
      national_assists: c.national_assists,
      national_clean_sheets: c.national_clean_sheets,
      titles: c.titles,
      awards: c.awards
    };
    if (profile && profile.id) payload.user_id = profile.id;
    if (profile && profile.avatar) payload.avatar_url = profile.avatar;
    return payload;
  }
  function validateCareer(c) {
    if (!c || !c.careerKey || typeof c.overall !== 'number' || c.overall < 1 || c.overall > 99) return 'invalid career';
    if (!c.games || c.games < 0 || c.games > 3000) return 'invalid games';
    if (c.goals < 0 || c.goals > 3000) return 'invalid goals';
    if (c.assists < 0 || c.assists > 2000) return 'invalid assists';
    if (c.clean_sheets < 0 || c.clean_sheets > 3000) return 'invalid clean_sheets';
    if (c.national_caps < 0 || c.national_caps > 400) return 'invalid national_caps';
    if (c.national_goals < 0 || c.national_goals > 500) return 'invalid national_goals';
    if (c.national_assists < 0 || c.national_assists > 400) return 'invalid national_assists';
    if (c.national_clean_sheets < 0 || c.national_clean_sheets > 400) return 'invalid national_clean_sheets';
    if (c.titles < 0 || c.titles > 400) return 'invalid titles';
    if (c.awards < 0 || c.awards > 100) return 'invalid awards';
    if (c.role !== 'goalkeeper' && ((c.goals || 0) + (c.assists || 0)) < 0) return 'invalid';
    return null;
  }
  // ---------- configuração ----------
  var cfg = { url: '', anonKey: '', table: DEFAULT_TABLE, limit: 50, enabled: false };
  var configPromise = null;
  var runtime = { client: null, clientPromise: null, list: { rows: [], loading: false, error: null, live: 'off', channel: null }, modalOpen: false, cardSeq: 0 };
  var scriptPromise = null;

  function normalizeConfig(j) {
    var url = (j && typeof j.url === 'string') ? j.url.trim().replace(/\/+$/, '') : '';
    var anonKey = (j && typeof j.anonKey === 'string') ? j.anonKey.trim() : '';
    var table = (j && typeof j.table === 'string' && /^[a-z_][a-z0-9_]{0,48}$/i.test(j.table)) ? j.table : DEFAULT_TABLE;
    var limit = 50;
    if (j && Number.isFinite(Number(j.limit))) limit = Math.max(1, Math.min(100, Math.round(Number(j.limit))));
    var enabled = !!(j && j.enabled === true && url.length > 0 && /^https:\/\/[a-z0-9.-]+\.supabase\.co$/i.test(url) && anonKey.length > 20);
    return { url: url, anonKey: anonKey, table: table, limit: limit, enabled: enabled };
  }
  function loadConfig() {
    if (configPromise) return configPromise;
    configPromise = fetch(CONFIG_URL, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('config HTTP ' + r.status); return r.json(); })
      .then(function (j) { cfg = normalizeConfig(j); return cfg; })
      .catch(function () { cfg = normalizeConfig(null); return cfg; });
    return configPromise;
  }

  // ---------- carregar supabase.js (uma vez, só quando necessário) ----------
  function loadSupabaseScript() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    if (scriptPromise) return scriptPromise;
    scriptPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = SUPABASE_SCRIPT;
      s.async = true;
      s.onload = function () {
        if (window.supabase && window.supabase.createClient) resolve();
        else reject(new Error('supabase.js inválido'));
      };
      s.onerror = function () { scriptPromise = null; reject(new Error('falha ao carregar supabase.js')); };
      document.head.appendChild(s);
    });
    return scriptPromise;
  }
  function ensureClient() {
    if (runtime.client) return Promise.resolve(runtime.client);
    if (runtime.clientPromise) return runtime.clientPromise;
    runtime.clientPromise = loadConfig().then(function (c) {
      if (!c.enabled) throw new Error('ranking não configurado');
      return loadSupabaseScript().then(function () {
        if (!window.supabase || !window.supabase.createClient) throw new Error('supabase.js não carregado');
        runtime.client = window.supabase.createClient(c.url, c.anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
        return runtime.client;
      });
    }).catch(function (e) { runtime.clientPromise = null; throw e; });
    return runtime.clientPromise;
  }

  // ---------- normalização de linhas ----------
  function rowToCareer(raw) {
    return {
      role: raw.role || 'outfield',
      overall: raw.overall || 0,
      games: raw.games || 0,
      goals: raw.goals || 0,
      assists: raw.assists || 0,
      clean_sheets: raw.clean_sheets || 0,
      national_caps: raw.national_caps || 0,
      national_goals: raw.national_goals || 0,
      national_assists: raw.national_assists || 0,
      national_clean_sheets: raw.national_clean_sheets || 0,
      titles: raw.titles || 0,
      awards: raw.awards || 0
    };
  }
  function normalizeRow(raw) {
    if (!raw) return null;
    var career = rowToCareer(raw);
    var score = (raw.score === undefined || raw.score === null) ? scoreOf(career) : Number(raw.score);
    return {
      id: raw.id,
      created_at: raw.created_at || null,
      nickname: raw.nickname || '',
      country_code: raw.country_code || null,
      position: raw.position || null,
      role: career.role,
      overall: career.overall,
      games: career.games,
      goals: career.goals,
      assists: career.assists,
      clean_sheets: career.clean_sheets,
      national_caps: career.national_caps,
      national_goals: career.national_goals,
      national_assists: career.national_assists,
      national_clean_sheets: career.national_clean_sheets,
      titles: career.titles,
      awards: career.awards,
      score: score,
      career_key: raw.career_key || null
    };
  }
  function sortRows(rows) {
    return rows.slice().sort(function (a, b) {
      if ((b.overall || 0) !== (a.overall || 0)) return (b.overall || 0) - (a.overall || 0);
      if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
      if ((a.created_at || '') < (b.created_at || '')) return -1;
      if ((a.created_at || '') > (b.created_at || '')) return 1;
      return 0;
    });
  }
  function addRow(row) {
    if (!row) return;
    var rows = runtime.list.rows;
    if (row.id !== undefined && row.id !== null) {
      for (var i = 0; i < rows.length; i++) if (rows[i] && rows[i].id === row.id) return;
    }
    rows.push(row);
    runtime.list.rows = sortRows(rows);
    if (runtime.list.rows.length > cfg.limit) runtime.list.rows = runtime.list.rows.slice(0, cfg.limit);
  }
  // ---------- queries ----------
  function fetchRows() {
    return ensureClient().then(function (client) {
      return client
        .from(cfg.table)
        .select(ROW_COLUMNS)
        .order('overall', { ascending: false })
        .order('score', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(cfg.limit);
    }).then(function (res) {
      if (res && res.error) throw res.error;
      var rows = (res && res.data ? res.data : []).map(normalizeRow).filter(Boolean);
      runtime.list.rows = [];
      for (var i = 0; i < rows.length; i++) addRow(rows[i]);
      return runtime.list.rows.slice();
    });
  }
  function fetchRank(overall) {
    return ensureClient().then(function (client) {
      return client.from(cfg.table).select('id', { count: 'exact', head: true }).gt('overall', overall);
    }).then(function (res) {
      if (res && res.error) throw res.error;
      var count = (res && res.count) ? res.count : 0;
      return count + 1;
    });
  }
  function insertCareer(payload) {
    return ensureClient().then(function (client) {
      return client.from(cfg.table).insert(payload).select(ROW_COLUMNS).single();
    });
  }
  function findCareerByKey(key) {
    return ensureClient().then(function (client) {
      return client.from(cfg.table).select(ROW_COLUMNS).eq('career_key', key).limit(1);
    }).then(function (res) {
      if (res && res.error) throw res.error;
      var rows = (res && res.data ? res.data : []).map(normalizeRow).filter(Boolean);
      return rows.length ? rows[0] : null;
    });
  }
  // ---------- Realtime ----------
  function subscribeList() {
    var st = runtime.list;
    if (st.channel || !runtime.client || !cfg.enabled) return;
    var channel = runtime.client.channel('copero-leaderboard-live');
    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: cfg.table }, function (payload) {
      if (!payload || !payload.new) return;
      var row = normalizeRow(payload.new);
      if (!row) return;
      var existed = false;
      for (var i = 0; i < runtime.list.rows.length; i++) if (runtime.list.rows[i] && runtime.list.rows[i].id === row.id) { existed = true; break; }
      if (!existed) {
        addRow(row);
        if (runtime.modalOpen) {
          showToast(tFmt('newRow', { nick: row.nickname || '-', ovr: row.overall || 0, score: row.score }));
          renderList();
        }
      }
    });
    channel.subscribe(function (status) {
      st.live = (status === 'SUBSCRIBED') ? 'live' : 'wait';
    });
    st.channel = channel;
  }
  function unsubscribeList() {
    var st = runtime.list;
    if (st.channel && runtime.client) {
      try { runtime.client.removeChannel(st.channel); } catch (e) {}
    }
    st.channel = null;
    st.live = 'off';
  }
  // ---------- DOM estático ----------
  var CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var TROPHY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  var FLAG_EMOJI = {
    ENG: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',
    SCT: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E0067}',
    WLS: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}',
    NIR: '\u{1F3F4}\u{E0067}\u{E0062}\u{E006C}\u{E006E}'
  };
  function flagEmoji(code) {
    if (!code) return '';
    var c = String(code).toUpperCase();
    if (FLAG_EMOJI[c]) return FLAG_EMOJI[c];
    if (/^[A-Z]{2}$/.test(c)) return String.fromCodePoint(0x1F1E6 + (c.charCodeAt(0) - 65)) + String.fromCodePoint(0x1F1E6 + (c.charCodeAt(1) - 65));
    return '';
  }
  function subText() {
    var n = runtime.list.rows.length;
    var word = (currentLang === 'en') ? (n === 1 ? 'career published' : 'careers published') : (currentLang === 'es') ? (n === 1 ? 'carera publicada' : 'carreras publicadas') : (n === 1 ? 'carreira publicada' : 'carreiras publicadas');
    var tail = (currentLang === 'en') ? ' · updates in real time' : (currentLang === 'es') ? ' · en tiempo real' : ' · atualiza em tempo real';
    return n + ' ' + word + tail;
  }
  function rankFor(row) {
    if (!row) return 0;
    var count = 0;
    for (var i = 0; i < runtime.list.rows.length; i++) {
      var r = runtime.list.rows[i];
      if ((r.overall || 0) > (row.overall || 0)) count++;
      else if ((r.overall || 0) === (row.overall || 0) && (r.score || 0) > (row.score || 0)) count++;
    }
    return count + 1;
  }

  // ---------- modal ----------
  var modalOverlay = null;
  var modalEl = null;
  var escHandler = null;
  var toastTimer = null;

  var CROWN_SVG = '<svg class="cr-crown-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 18h18v2H3v-2zm0-2L1.5 7l5.5 4 5-6 5 6 5.5-4L21 16H3z"/></svg>';

  function modalSkeleton() {
    if (modalOverlay) return modalOverlay;
    var overlay = document.createElement('div');
    overlay.className = 'cr-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('tabindex', '-1');
    var modal = document.createElement('div');
    modal.className = 'cr-modal';
    modal.setAttribute('tabindex', '-1');
    modal.innerHTML =
      '<div class="cr-head">' +
      '<div class="cr-head-copy"><p class="cr-eyebrow"><span class="cr-livedot"></span> Ao vivo</p>' +
      '<h2 class="cr-title">' + (t('modalTitle') || '') + '</h2>' +
      '<div class="cr-sub">0 carreiras publicadas · atualiza em tempo real</div></div>' +
      '<button type="button" class="cr-iconbtn">' + CLOSE_SVG + '</button>' +
      '</div>' +
      '<div class="cr-body"><div class="cr-listwrap"><ul class="cr-list"></ul></div><div class="cr-toast" hidden></div></div>' +
      '<div class="cr-foot"><div class="cr-footnote">' + (t('footNote') || '') + '</div></div>';
    overlay.appendChild(modal);
    modalOverlay = overlay;
    modalEl = modal;
    document.body.appendChild(overlay);
    var closeBtn = modal.querySelector('.cr-iconbtn');
    if (closeBtn) {
      closeBtn.type = 'button';
      closeBtn.setAttribute('title', t('close'));
      closeBtn.setAttribute('aria-label', t('close'));
      closeBtn.addEventListener('click', closeModal);
    }
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });
    return overlay;
  }
  function setEyebrow() {
    var modal = modalEl;
    if (!modal) return;
    var p = modal.querySelector('.cr-eyebrow');
    if (!p) return;
    var cls = runtime.list.live === 'live' ? 'cr-livedot is-live' : (runtime.list.live === 'wait' ? 'cr-livedot is-wait' : 'cr-livedot');
    p.innerHTML = '<span class="' + cls + '"></span> ' + (t('eyebrow' + (runtime.list.live === 'live' ? 'Live' : (runtime.list.live === 'wait' ? 'Wait' : 'Off'))) || 'Ranking online');
  }
  function setSubText() {
    var modal = modalEl;
    if (!modal) return;
    var s = modal.querySelector('.cr-sub');
    if (s) s.textContent = subText();
  }

  function refreshModalChrome() {
    initLang();
    if (!modalEl) return;
    var titleEl = modalEl.querySelector('.cr-title');
    if (titleEl) titleEl.textContent = t('modalTitle') || '';
    var footEl = modalEl.querySelector('.cr-footnote');
    if (footEl) footEl.textContent = t('footNote') || '';
    var closeBtn = modalEl.querySelector('.cr-iconbtn');
    if (closeBtn) {
      closeBtn.setAttribute('title', t('close'));
      closeBtn.setAttribute('aria-label', t('close'));
    }
  }

  function openModal() {
    var overlay = modalSkeleton();
    refreshModalChrome();
    if (runtime.modalOpen) return;
    runtime.modalOpen = true;
    overlay.hidden = false;
    document.documentElement.classList.add('cr-lock');
    if (modalEl) modalEl.focus();
    if (!escHandler) {
      escHandler = function (e) { if (e.key === 'Escape') { e.stopPropagation(); closeModal(); } };
      document.addEventListener('keydown', escHandler, true);
    }
    if (cfg.enabled) refreshListWhenOpen();
    else renderList();
  }
  function closeModal() {
    if (!runtime.modalOpen) return;
    runtime.modalOpen = false;
    if (modalOverlay) modalOverlay.hidden = true;
    document.documentElement.classList.remove('cr-lock');
    if (escHandler) { document.removeEventListener('keydown', escHandler, true); escHandler = null; }
    unsubscribeList();
  }

  // ---------- renderização da lista ----------
  function renderState(text) {
    var modal = modalEl;
    if (!modal) return;
    var wrap = modal.querySelector('.cr-listwrap');
    if (!wrap) return;
    var div = el('div', 'cr-state');
    div.textContent = text;
    wrap.innerHTML = '';
    wrap.appendChild(div);
  }
  function renderStateDiv(texts) {
    var div = el('div', 'cr-state');
    div.textContent = texts[0] || '';
    if (texts.length > 1) {
      var p = el('div');
      p.textContent = texts[1] || '';
      div.appendChild(p);
    }
    return div;
  }
  function renderList() {
    var modal = modalEl;
    if (!modal) return;
    var wrap = modal.querySelector('.cr-listwrap');
    if (!wrap) return;
    var toast = modal.querySelector('.cr-toast');
    if (toast) { toast.hidden = true; toast.textContent = ''; }
    setEyebrow();
    setSubText();
    wrap.innerHTML = '';
    if (!cfg.enabled) {
      wrap.appendChild(renderStateDiv([t('disabledTitle') || '', t('disabledText') || '']));
      return;
    }
    if (runtime.list.loading) {
      wrap.appendChild(renderStateDiv([t('loading') || '']));
      return;
    }
    if (runtime.list.error) {
      var dErr = el('div', 'cr-state');
      dErr.textContent = t('errorTitle') || '';
      var pErr = el('div');
      pErr.textContent = t('errorText') || '';
      dErr.appendChild(pErr);
      var btnErr = el('button', 'cr-btn');
      btnErr.type = 'button';
      btnErr.textContent = t('retry') || 'Retry';
      btnErr.addEventListener('click', function () { runtime.list.error = null; refreshListWhenOpen(); });
      dErr.appendChild(btnErr);
      wrap.appendChild(dErr);
      return;
    }
    if (runtime.list.rows.length === 0) {
      wrap.appendChild(renderStateDiv([t('emptyTitle') || '', t('emptyText') || '']));
      return;
    }
    // TOP 1 Highest OVR Showcase Card
    var top1 = runtime.list.rows[0];
    if (top1) {
      var hero = el('div', 'cr-fifa-top1');
      var tierCls = (top1.overall >= 90) ? 'is-icon' : (top1.overall >= 82 ? 'is-gold' : 'is-silver');
      hero.innerHTML =
        '<div class="cr-fifa-shield ' + tierCls + '">' +
          '<span class="cr-fifa-ovr">' + String(top1.overall || 0) + '</span>' +
          '<span class="cr-fifa-pos">' + String(positionLabel(top1.position) || 'PRO') + '</span>' +
        '</div>' +
        '<div class="cr-fifa-top1-info">' +
          '<div class="cr-fifa-top1-tag">' + CROWN_SVG + '<span>TOP 1 · MAIOR OVR DA LIGA</span></div>' +
          '<div class="cr-fifa-top1-name">' + flagEmoji(top1.country_code) + ' ' + String(top1.nickname || 'Lenda').replace(/</g, '&lt;') + '</div>' +
          '<div class="cr-fifa-top1-stats">' + (top1.titles || 0) + ' títulos · ' + (top1.role === 'goalkeeper' ? (top1.clean_sheets || 0) + ' SG' : (top1.goals || 0) + ' gols') + ' · Nota ' + (top1.score || 0) + '</div>' +
        '</div>';
      wrap.appendChild(hero);
    }
    var thead = el('div', 'cr-table-head');
    thead.setAttribute('aria-hidden', 'true');
    thead.innerHTML = '<span>#</span><span>Jogador &amp; Carreira</span><span>OVR</span>';
    wrap.appendChild(thead);
    var ul = el('ul', 'cr-list');
    for (var i = 0; i < runtime.list.rows.length; i++) {
      var row = runtime.list.rows[i];
      var isMe = !!(row.career_key && row.career_key === myCareerKey());
      renderRow(ul, row, i + 1, isMe);
    }
    wrap.appendChild(ul);
  }
  function renderRow(list, row, rank, isMe) {
    var li = el('li', 'cr-row');
    li.setAttribute('data-rank', String(rank));
    if (isMe) li.className += ' cr-row-me';
    var rankBox = el('div', 'cr-rank');
    if (rank === 1) rankBox.innerHTML = CROWN_SVG;
    else rankBox.textContent = String(rank);
    li.appendChild(rankBox);
    var who = el('div', 'cr-who');
    var nickRow = el('div', 'cr-nick');
    var flag = el('span', 'cr-flag');
    flag.textContent = flagEmoji(row.country_code);
    nickRow.appendChild(flag);
    var nick = el('span', 'cr-nick-text');
    nick.textContent = row.nickname || '(sem apelido)';
    nickRow.appendChild(nick);
    var posChip = el('span', 'cr-chip cr-chip-pos');
    posChip.textContent = positionLabel(row.position) || '-';
    nickRow.appendChild(posChip);
    if (isMe) {
      var meChip = el('span', 'cr-chip cr-chip-me');
      meChip.textContent = t('you') || 'Você';
      nickRow.appendChild(meChip);
    }
    who.appendChild(nickRow);
    var meta = el('div', 'cr-meta');
    var s = STR[currentLang] || STR.pt;
    var parts = [row.games + ' ' + s.statGames];
    if (row.role === 'goalkeeper') parts.push(row.clean_sheets + ' ' + s.statCS);
    else { parts.push(row.goals + ' ' + s.statGoals); parts.push(row.assists + ' ' + s.statAst); }
    if (row.titles) parts.push(row.titles + ' ' + s.statTitles);
    if (row.awards) parts.push(row.awards + ' ' + s.statAwards);
    parts.push('Nota ' + (row.score || 0));
    meta.textContent = parts.join(' · ');
    who.appendChild(meta);
    var ovrTier = (row.overall >= 90) ? 'is-icon' : (row.overall >= 82 ? 'is-gold' : (row.overall >= 75 ? 'is-silver' : 'is-bronze'));
    var scoreBox = el('div', 'cr-score cr-ovr-badge ' + ovrTier);
    var b = el('b');
    b.textContent = String(row.overall || 0);
    scoreBox.appendChild(b);
    var small = el('small');
    small.textContent = 'OVR';
    scoreBox.appendChild(small);
    li.appendChild(who);
    li.appendChild(scoreBox);
    list.appendChild(li);
  }
  function showToast(msg) {
    var modal = modalEl;
    if (!modal) return;
    var toast = modal.querySelector('.cr-toast');
    if (!toast) return;
    toast.hidden = false;
    toast.textContent = msg || '';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 5000);
  }

  function myCareerKey() {
    return (typeof myCareerKeyValue !== 'undefined' && myCareerKeyValue) ? myCareerKeyValue : null;
  }
  var myCareerKeyValue = null;
  function setMyCareerKey(key) { myCareerKeyValue = key; }

  // ---------- botão flutuante ----------
  function createFab() {
    if (document.querySelector('.cr-fab')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cr-fab';
    btn.title = 'Ranking';
    btn.innerHTML = TROPHY_SVG + '<span class="cr-fab-dot"></span><span>Ranking</span>';
    btn.addEventListener('click', function () { openModal(); });
    document.body.appendChild(btn);
  }
  // ---------- cartão de submissão (no resumo da carreira) ----------
  function loadSubs() {
    try { return JSON.parse(localStorage.getItem(LS_SUBS) || '{}'); } catch (e) { return {}; }
  }
  function saveSubs(map) {
    try { localStorage.setItem(LS_SUBS, JSON.stringify(map)); } catch (e) {}
  }
  function isDuplicateError(err) {
    if (!err) return false;
    if (err.code === '23505') return true;
    return /duplicate key/i.test(String((err && err.message) || ''));
  }
  function findReplayAnchor(summaryEl) {
    var btns = summaryEl.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (/(?:jogar novamente|volver a jugar|play again)/i.test((b.textContent || ''))) {
        return b.parentElement || b;
      }
    }
    return null;
  }
  var latestGameState = null;
  function careerFromGameState(s) {
    if (!s || !s.player) return null;
    var p = s.player;
    var t = s.totals || {};
    var posRaw = String(p.position || 'ST').toUpperCase();
    var position = POSITION_FROM_LABEL[posRaw] || (posRaw.length <= 8 ? posRaw : 'OUT');
    var isGK = (position === 'GK' || posRaw === 'GK' || posRaw === 'GOL' || posRaw === 'ARQ');
    var role = isGK ? 'goalkeeper' : 'outfield';
    if (!isGK) {
      if (['CB', 'LB', 'RB', 'LWB', 'RWB', 'DEF'].indexOf(position) >= 0) role = 'defensive';
      else if (['CDM', 'CM', 'LM', 'RM'].indexOf(position) >= 0) role = 'support';
      else if (['CAM'].indexOf(position) >= 0) role = 'creator';
      else if (['LW', 'RW', 'ST', 'CF'].indexOf(position) >= 0) role = 'attacker';
    }
    var seasons = Array.isArray(s.seasons) ? s.seasons : [];
    var peakOvr = p.overall || 70;
    var gamesSum = 0;
    var titlesCount = 0;
    var awardsCount = 0;
    var clubMap = {};
    var clubs = [];
    for (var i = 0; i < seasons.length; i++) {
      var se = seasons[i] || {};
      if (se.overall && se.overall > peakOvr) peakOvr = se.overall;
      var st = se.stats || {};
      var sg = st.appearances || st.games || 0;
      gamesSum += sg;
      var sTroph = Array.isArray(se.trophies) ? se.trophies.length : 0;
      var sAw = Array.isArray(se.awards) ? se.awards.length : 0;
      titlesCount += sTroph;
      awardsCount += sAw;
      var tid = String(se.teamId || ('club-' + i));
      if (!clubMap[tid]) {
        clubMap[tid] = { shortName: tid, fullName: tid, games: 0, goals: 0, assists: 0, cleanSheets: 0, goalsConceded: 0, titles: 0 };
        clubs.push(clubMap[tid]);
      }
      clubMap[tid].games += sg;
      clubMap[tid].goals += (st.goals || 0);
      clubMap[tid].assists += (st.assists || 0);
      clubMap[tid].cleanSheets += (st.cleanSheets || 0);
      clubMap[tid].goalsConceded += (st.goalsConceded || 0);
      clubMap[tid].titles += sTroph;
    }
    var games = Math.max(gamesSum, t.appearances || t.games || 0);
    var goals = isGK ? 0 : (t.goals || 0);
    var assists = isGK ? 0 : (t.assists || 0);
    var cleanSheets = isGK ? (t.cleanSheets || 0) : 0;
    var nCaps = 0, nGoals = 0, nAssists = 0, nClean = 0;
    var periods = Array.isArray(s.nationalTeamPeriods) ? s.nationalTeamPeriods : [];
    for (var j = 0; j < periods.length; j++) {
      var ps = periods[j] && periods[j].stats ? periods[j].stats : periods[j];
      if (!ps) continue;
      nCaps += (ps.appearances || ps.caps || ps.games || 0);
      if (!isGK) { nGoals += (ps.goals || 0); nAssists += (ps.assists || 0); }
      else { nClean += (ps.cleanSheets || 0); }
    }
    if (typeof t.nationalCaps === 'number') nCaps = Math.max(nCaps, t.nationalCaps);
    var iso = (p.nationality && p.nationality.iso_alpha2) ? String(p.nationality.iso_alpha2).toUpperCase() : null;
    if (iso && !/^[A-Z]{2}(-[A-Z]{2,3})?$/.test(iso)) iso = null;
    var c = {
      nickname: null,
      surname: String(p.lastName || '').trim(),
      summaryTitle: '',
      position: position,
      role: role,
      overall: Math.max(1, Math.min(99, Math.round(peakOvr))),
      games: Math.max(0, Math.min(3000, games)),
      goals: Math.max(0, Math.min(3000, goals)),
      assists: Math.max(0, Math.min(2000, assists)),
      clean_sheets: Math.max(0, Math.min(3000, cleanSheets)),
      national_caps: Math.max(0, Math.min(400, nCaps)),
      national_goals: Math.max(0, Math.min(500, nGoals)),
      national_assists: Math.max(0, Math.min(400, nAssists)),
      national_clean_sheets: Math.max(0, Math.min(400, nClean)),
      titles: Math.max(0, Math.min(400, titlesCount)),
      awards: Math.max(0, Math.min(100, awardsCount)),
      country_code: iso,
      country_name: (p.nationality && p.nationality.name) || '',
      clubs: clubs
    };
    c.score = scoreOf(c);
    c.careerKey = careerKey(c);
    return c;
  }

  function cleanupStaleCards() {
    if (document.querySelector('[data-career-phase="summary"]')) return;
    var cards = document.querySelectorAll('.cr-card');
    for (var i = 0; i < cards.length; i++) {
      var parent = cards[i].parentElement;
      if (parent && parent.__crCard === cards[i]) delete parent.__crCard;
      if (cards[i].parentNode) cards[i].parentNode.removeChild(cards[i]);
    }
  }

  function injectCard(summaryEl) {
    if (!summaryEl || summaryEl.__crCardLoading) return;
    if (summaryEl.__crCard && summaryEl.__crCard.isConnected) return;
    if (summaryEl.__crCard && !summaryEl.__crCard.isConnected) {
      delete summaryEl.__crCard;
    }
    summaryEl.__crCardLoading = true;
    loadConfig().then(function (c) {
      summaryEl.__crCardLoading = false;
      if (!c || !c.enabled) return;
      if (summaryEl.__crCard && summaryEl.__crCard.isConnected) return;
      if (summaryEl.getAttribute('data-career-phase') !== 'summary') return;
      var career = extractCareer(summaryEl);
      if ((!career || !career.overall) && latestGameState) {
        career = careerFromGameState(latestGameState);
      }
      if (!career || !career.overall) return;
      var card = buildCard(career);
      summaryEl.__crCard = card;
      var cardPanel = summaryEl.querySelector('.aliga-card-panel');
      if (cardPanel && cardPanel.parentNode === summaryEl) {
        summaryEl.insertBefore(card, cardPanel);
      } else {
        summaryEl.appendChild(card);
      }
    }).catch(function () {
      summaryEl.__crCardLoading = false;
    });
  }
  function youRankText(rank) {
    var r = String(rank);
    var YOU = { pt: 'Você está em #{rank}', es: 'Estás en #{rank}', en: 'You are ranked #{rank}' };
    return (YOU[currentLang] || YOU.pt).replace('{rank}', r);
  }
  function buildCard(career) {
    var subs = loadSubs();
    var stored = subs[career.careerKey] || null;
    var savedNick = '';
    try { savedNick = (localStorage.getItem(LS_NICK) || '').trim(); } catch (e) {}
    var authProfile = (window.__aligaAuth && typeof window.__aligaAuth.getProfile === 'function') ? window.__aligaAuth.getProfile() : null;
    var nickname = stored ? (stored.nickname || '') : (savedNick || (authProfile && authProfile.nick) || career.surname || '');
    nickname = String(nickname).trim().slice(0, 24);
    var card = document.createElement('div');
    card.className = 'cr-card';
    card.setAttribute('data-career-key', career.careerKey || '');
    card.innerHTML =
      '<div class="cr-card-main">' +
      '<div class="cr-card-icon">' + TROPHY_SVG + '</div>' +
      '<div class="cr-card-text"><p class="cr-card-title">' + (t('cardTitle') || 'Ranking online') + '</p><p class="cr-card-sub"></p></div>' +
      '<div class="cr-card-form"><input class="cr-input" maxlength="24" placeholder="' + (t('nickPlaceholder') || 'Apelido') + '"></div>' +
      '</div>' +
      '<div class="cr-card-state"></div>';
    var input = card.querySelector('.cr-input');
    if (input) input.value = nickname || '';
    var sub = card.querySelector('.cr-card-sub');
    if (sub) sub.textContent = 'OVR ' + String(career.overall || 0) + ' · Nota ' + String(career.score || 0);
    var state = card.querySelector('.cr-card-state');
    if (!state) return card;
    if (stored) {
      state.innerHTML = '<div class="cr-rankpill"><b>#' + rankFor(stored) + '</b> OVR ' + (stored.overall || career.overall || 0) + ' · ' + (t('already') || 'já publicada') + '</div>' +
        '<p class="cr-card-msg">' + (t('alreadyMsg') || 'Esta carreira já consta no ranking.') + '</p>';
      var viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'cr-btn';
      viewBtn.textContent = t('viewRanking') || 'Ver ranking';
      viewBtn.addEventListener('click', function () { openModal(); });
      state.appendChild(viewBtn);
      return card;
    }
    var formWrap = card.querySelector('.cr-card-form');
    if (formWrap) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cr-btn';
      btn.textContent = t('submit') || 'Publicar no ranking';
      btn.addEventListener('click', function () { onCardSubmit(card, career, input, btn); });
      if (input) {
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); onCardSubmit(card, career, input, btn); }
        });
      }
      formWrap.appendChild(btn);
    }
    return card;
  }
  function showCardMsg(card, msg, cls) {
    var state = card.querySelector('.cr-card-state');
    if (!state) return;
    var p = document.createElement('p');
    p.className = 'cr-card-msg' + (cls ? ' ' + cls : '');
    p.textContent = msg || '';
    state.innerHTML = '';
    state.appendChild(p);
  }
  function onCardSubmit(card, career, input, btn) {
    var nick = ((input && input.value) || '').trim();
    if (nick.length < 2 || nick.length > 24 || /[\x00-\x1F]/.test(nick)) {
      showCardMsg(card, t('nickInvalid') || 'Use um apelido de 2 a 24 caracteres.', 'is-error');
      return;
    }
    var err = validateCareer(career);
    if (err) {
      showCardMsg(card, t('publishError') || 'Não foi possível publicar agora.', 'is-error');
      return;
    }
    var payload = buildPayload(career, nick);
    if (btn) { btn.disabled = true; btn.textContent = t('submitting') || 'Publicando...'; }
    ensureClient()
      .then(function () { return insertCareer(payload); })
      .then(function (res) {
        if (res && res.error) {
          if (isDuplicateError(res.error)) {
            return findCareerByKey(career.careerKey).then(function (row) {
              if (!row) throw res.error;
              return fetchRows().catch(function () {}).then(function () {
                addRow(row);
                var ck = row.career_key || career.careerKey;
                setMyCareerKey(ck);
                var subs = loadSubs();
                subs[ck] = row;
                saveSubs(subs);
                showAlready(card, row);
                return row;
              });
            });
          }
          throw res.error;
        }
        var row = normalizeRow(res.data);
        if (!row) throw new Error('empty');
        return fetchRows().catch(function () {}).then(function () {
          addRow(row);
          var ck = row.career_key || career.careerKey;
          setMyCareerKey(ck);
          var subs = loadSubs();
          subs[ck] = row;
          saveSubs(subs);
          try { localStorage.setItem(LS_NICK, nick); } catch (e) {}
          showPublished(card, row);
          if (window.__aligaFX) {
            var pos = rankFor(row);
            window.__aligaFX.celebrate({
              kicker: pos === 1 ? 'NOVO LÍDER DO RANKING!' : 'Carreira no Ranking!',
              title: pos === 1 ? 'TOP 1 · OVR ' + row.overall + '!' : '#' + pos + ' no Ranking · OVR ' + row.overall,
              sub: nick + ' entrou oficialmente no ranking ao vivo de A Liga!',
              icon: pos === 1 ? '👑' : '🏆',
              tier: pos === 1 ? 'epic' : 'default',
              sound: pos === 1 ? 'epic' : 'trophy'
            });
          }
        });
      })
      .catch(function (e) {
        if (btn) { btn.disabled = false; btn.textContent = t('submit') || 'Publicar no ranking'; }
        showCardMsg(card, /duplicate key|23505/i.test(String((e && e.message) || '')) ? t('alreadyMsg') : t('publishError'), /duplicate/i.test(String((e && e.message) || '')) ? 'is-ok' : 'is-error');
      });
  }
  function showAlready(card, row) {
    var subs = loadSubs();
    var ck = row.career_key || row.careerKey;
    if (ck) subs[ck] = row;
    saveSubs(subs);
    var state = card.querySelector('.cr-card-state');
    if (!state) return;
    state.innerHTML = '<div class="cr-rankpill"><b>#' + rankFor(row) + '</b> OVR ' + (row.overall || 0) + ' · ' + (t('already') || 'já publicada') + '</div>' +
      '<p class="cr-card-msg">' + (t('alreadyMsg') || 'Esta carreira já consta no ranking.') + '</p>' +
      '<button type="button" class="cr-btn">' + (t('viewRanking') || 'Ver ranking') + '</button>';
    var vb = state.querySelector('.cr-btn');
    if (vb) vb.addEventListener('click', openModal);
  }
  function showPublished(card, row) {
    var subs = loadSubs();
    var ck = row.career_key || row.careerKey;
    if (ck) subs[ck] = row;
    saveSubs(subs);
    var rank = rankFor(row);
    var state = card.querySelector('.cr-card-state');
    if (!state) return;
    state.innerHTML =
      '<div class="cr-rankpill"><b>#' + rank + '</b> OVR ' + (row.overall || 0) + ' · ' + (t('you') || 'Você') + '</div>' +
      '<p class="cr-card-msg">' + (t('pubMsg') || 'Carreira publicada!') + '</p>' +
      '<button type="button" class="cr-btn">' + (t('viewRanking') || 'Ver ranking') + '</button>';
    var vb = state.querySelector('.cr-btn');
    if (vb) vb.addEventListener('click', openModal);
  }

  // ---------- init e observers ----------
  function scanSummaries() {
    var subs = document.querySelectorAll('[data-career-phase="summary"]');
    if (subs.length > 0) {
      for (var i = 0; i < subs.length; i++) injectCard(subs[i]);
    } else {
      cleanupStaleCards();
    }
  }
  function observeSummaries() {
    window.addEventListener('aliga:state', function (ev) {
      if (ev && ev.detail && ev.detail.state) {
        latestGameState = ev.detail.state;
        if (latestGameState.phase === 'summary') {
          setTimeout(scanSummaries, 120);
        } else {
          cleanupStaleCards();
        }
      }
    });
    if (!window.MutationObserver || !document.body) return;
    var sched = false;
    var obs = new MutationObserver(function () {
      if (sched) return;
      sched = true;
      window.requestAnimationFrame(function () {
        sched = false;
        scanSummaries();
      });
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-career-phase'] });
    scanSummaries();
  }
  function refreshListWhenOpen() {
    if (!runtime.modalOpen || !cfg.enabled) return;
    if (!runtime.client) {
      ensureClient().then(function () { subscribeList(); }).catch(function () {});
    } else {
      subscribeList();
    }
    runtime.list.loading = true;
    renderList();
    fetchRows()
      .then(function () { runtime.list.loading = false; renderList(); })
      .catch(function (e) { runtime.list.loading = false; runtime.list.error = e; renderList(); });
  }
  function init() {
    createFab();
    loadConfig().catch(function () {}).then(function () {
      observeSummaries();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // ---------- exposição para testes e integrações ----------
  window.__coperoRanking = {
    version: 1,
    openModal: openModal,
    closeModal: closeModal,
    extractCareer: extractCareer,
    scoreOf: scoreOf,
    careerKey: careerKey,
    buildPayload: buildPayload,
    positionLabel: positionLabel,
    getConfig: function () { return cfg; },
    reloadConfig: function () { configPromise = null; return loadConfig(); },
    addRow: addRow,
    injectCard: injectCard,
    renderList: renderList,
    runtime: runtime,
    myCareerKey: function () { return myCareerKeyValue; }
  };
})();
