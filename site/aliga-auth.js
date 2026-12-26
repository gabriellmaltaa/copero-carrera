/* A Liga — Autenticação com Google / Gmail via Supabase Auth.
 * Monta um botão compacto "Entrar com Google" no cabeçalho do jogo,
 * mantém a sessão OAuth e sincroniza o nome/avatar com o ranking.
 */
(function () {
  'use strict';
  if (window.__aligaAuth) return;

  var CONFIG_URL = '/ranking/ranking-config.json';
  var SUPABASE_SCRIPT = '/ranking/supabase.js';
  var LS_NICK = 'copero:ranking:nickname:v1';

  var state = {
    client: null,
    user: null,
    loading: true,
    busy: false,
    menuOpen: false,
    mountEl: null,
    toastTimer: null
  };

  var GOOGLE_SVG =
    '<svg class="aliga-google-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">' +
    '<path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"/>' +
    '<path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"/>' +
    '<path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.09z"/>' +
    '<path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75z"/>' +
    '</svg>';

  function showToast(msg, isError) {
    var el = document.getElementById('aliga-auth-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'aliga-auth-toast';
      el.className = 'aliga-auth-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('is-error', !!isError);
    el.classList.add('is-visible');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.classList.remove('is-visible');
    }, 4500);
  }

  function loadSupabaseScript() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src="' + SUPABASE_SCRIPT + '"]');
      if (existing) {
        var tries = 0;
        var poll = setInterval(function () {
          if (window.supabase && window.supabase.createClient) {
            clearInterval(poll);
            resolve();
          } else if (++tries > 80) {
            clearInterval(poll);
            reject(new Error('supabase.js timeout'));
          }
        }, 50);
        return;
      }
      var s = document.createElement('script');
      s.src = SUPABASE_SCRIPT;
      s.async = true;
      s.onload = function () {
        if (window.supabase && window.supabase.createClient) resolve();
        else reject(new Error('supabase.js loaded without createClient'));
      };
      s.onerror = function () { reject(new Error('failed to load supabase.js')); };
      document.head.appendChild(s);
    });
  }

  function getUserDisplay(user) {
    if (!user) return null;
    var meta = user.user_metadata || {};
    var fullName = (meta.full_name || meta.name || '').trim();
    var email = (user.email || '').trim();
    var shortName = fullName ? fullName.split(/\s+/)[0] : (email ? email.split('@')[0] : 'Jogador');
    var nick = (fullName || shortName).replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24);
    if (nick.length < 2) nick = 'Jogador';
    var avatar = typeof meta.avatar_url === 'string' && /^https:\/\//.test(meta.avatar_url)
      ? meta.avatar_url
      : (typeof meta.picture === 'string' && /^https:\/\//.test(meta.picture) ? meta.picture : '');
    return {
      id: user.id,
      fullName: fullName || shortName,
      shortName: shortName.slice(0, 16),
      email: email,
      nick: nick,
      avatar: avatar,
      initial: (shortName[0] || 'J').toUpperCase()
    };
  }

  function syncRankingNickname(user) {
    var info = getUserDisplay(user);
    if (!info) return;
    try {
      var current = localStorage.getItem(LS_NICK);
      if (!current || !current.trim()) {
        localStorage.setItem(LS_NICK, info.nick);
      }
    } catch (_) {}
  }

  function getHeaderSlot() {
    var header = document.querySelector('header');
    if (!header) return null;
    var slots = header.querySelectorAll(':scope > div > div');
    if (slots.length >= 2) return slots[slots.length - 1];
    return header.firstElementChild;
  }

  function ensureMount() {
    var slot = getHeaderSlot();
    if (!slot) return null;
    var tools = slot.querySelector('.aliga-header-tools');
    var container = tools || slot;
    var mount = slot.querySelector('.aliga-auth-root');
    if (!mount) {
      mount = document.createElement('div');
      mount.className = 'aliga-auth-root';
      container.appendChild(mount);
    } else if (tools && mount.parentElement !== tools) {
      tools.appendChild(mount);
    }
    state.mountEl = mount;
    return mount;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function render() {
    var mount = ensureMount();
    if (!mount) return;

    if (state.user) {
      var info = getUserDisplay(state.user);
      var avatarHtml = info.avatar
        ? '<img class="aliga-auth-avatar" src="' + escapeHtml(info.avatar) + '" alt="" referrerpolicy="no-referrer" />'
        : '<span class="aliga-auth-avatar aliga-auth-avatar-fallback">' + escapeHtml(info.initial) + '</span>';

      mount.innerHTML =
        '<div class="aliga-auth-profile">' +
          '<button type="button" class="aliga-auth-userbtn" aria-expanded="' + (state.menuOpen ? 'true' : 'false') + '" aria-label="Conta Google">' +
            avatarHtml +
            '<span class="aliga-auth-username">' + escapeHtml(info.shortName) + '</span>' +
          '</button>' +
          (state.menuOpen
            ? '<div class="aliga-auth-dropdown" role="menu">' +
                '<div class="aliga-auth-dropdown-head">' +
                  '<div class="aliga-auth-dropdown-name">' + escapeHtml(info.fullName) + '</div>' +
                  '<div class="aliga-auth-dropdown-email">' + escapeHtml(info.email) + '</div>' +
                '</div>' +
                '<button type="button" class="aliga-auth-logout" role="menuitem">Sair da conta</button>' +
              '</div>'
            : '') +
        '</div>';

      var userBtn = mount.querySelector('.aliga-auth-userbtn');
      if (userBtn) {
        userBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          state.menuOpen = !state.menuOpen;
          render();
        });
      }
      var logoutBtn = mount.querySelector('.aliga-auth-logout');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          signOut();
        });
      }
      return;
    }

    mount.innerHTML =
      '<button type="button" class="aliga-google-btn"' + (state.busy ? ' disabled' : '') + ' aria-label="Entrar com Google">' +
        GOOGLE_SVG +
        '<span class="aliga-google-label-full">' + (state.busy ? 'Conectando...' : 'Entrar com Google') + '</span>' +
        '<span class="aliga-google-label-short">' + (state.busy ? '...' : 'Entrar') + '</span>' +
      '</button>';

    var btn = mount.querySelector('.aliga-google-btn');
    if (btn) {
      btn.addEventListener('click', function () {
        signInWithGoogle();
      });
    }
  }

  function signInWithGoogle() {
    if (!state.client || state.busy) return;
    state.busy = true;
    render();
    var redirectTo = window.location.origin + '/juegos/simulador-carrera';
    state.client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectTo,
        queryParams: { prompt: 'select_account' }
      }
    }).then(function (res) {
      if (res && res.error) {
        state.busy = false;
        render();
        var msg = String(res.error.message || '');
        if (/not enabled|unsupported provider/i.test(msg)) {
          showToast('Ative o provedor Google no painel da Supabase para concluir o login com Gmail.', true);
        } else {
          showToast('Não foi possível iniciar o login com Google agora.', true);
        }
      }
    }).catch(function () {
      state.busy = false;
      render();
      showToast('Erro ao conectar com o login Google.', true);
    });
  }

  function signOut() {
    if (!state.client) return;
    state.menuOpen = false;
    state.client.auth.signOut().then(function () {
      state.user = null;
      render();
      showToast('Você saiu da sua conta Google.');
    }).catch(function () {
      render();
    });
  }

  document.addEventListener('click', function (ev) {
    if (!state.menuOpen) return;
    if (state.mountEl && !state.mountEl.contains(ev.target)) {
      state.menuOpen = false;
      render();
    }
  });

  function init() {
    fetch(CONFIG_URL, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (cfg) {
        if (!cfg || !cfg.enabled || !cfg.url || !cfg.anonKey) return;
        return loadSupabaseScript().then(function () {
          state.client = window.supabase.createClient(cfg.url, cfg.anonKey, {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true,
              storageKey: 'aliga:supabase:auth:v1'
            }
          });
          return state.client.auth.getSession();
        }).then(function (res) {
          state.loading = false;
          state.user = res && res.data && res.data.session ? res.data.session.user : null;
          if (state.user) syncRankingNickname(state.user);
          render();

          state.client.auth.onAuthStateChange(function (event, session) {
            var nextUser = session && session.user ? session.user : null;
            var changed = (state.user && state.user.id) !== (nextUser && nextUser.id);
            state.user = nextUser;
            state.busy = false;
            if (state.user) {
              syncRankingNickname(state.user);
              if (event === 'SIGNED_IN' && changed) {
                var info = getUserDisplay(state.user);
                showToast('Conectado como ' + (info ? info.email || info.fullName : 'Google') + '!');
              }
            }
            render();
          });
        });
      })
      .catch(function () {
        state.loading = false;
      });

    // Re-attach if React re-renders the header
    var authScheduled = false;
    var observer = new MutationObserver(function () {
      if (authScheduled) return;
      authScheduled = true;
      window.requestAnimationFrame(function () {
        authScheduled = false;
        var slot = getHeaderSlot();
        if (!slot) return;
        var root = slot.querySelector('.aliga-auth-root');
        var tools = slot.querySelector('.aliga-header-tools');
        if (!root) {
          render();
        } else if (tools && root.parentElement !== tools) {
          tools.appendChild(root);
        }
      });
    });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  window.__aligaAuth = {
    getUser: function () { return state.user; },
    getProfile: function () { return getUserDisplay(state.user); },
    signInWithGoogle: signInWithGoogle,
    signOut: signOut
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
