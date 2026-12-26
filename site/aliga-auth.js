/* ============================================================================
 * A LIGA — Autenticação Completa via Supabase Auth (Google / Gmail + E-mail)
 * Métodos ativos na Supabase: Google OAuth + E-mail/Senha (Login, Cadastro, Recuperação)
 * ============================================================================ */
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
    modalOpen: false,
    tab: 'login', // 'login' | 'signup' | 'reset'
    feedback: null, // { type: 'error' | 'success', text: string }
    mountEl: null,
    modalEl: null,
    toastTimer: null
  };

  var GOOGLE_SVG =
    '<svg class="aliga-google-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">' +
    '<path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"/>' +
    '<path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"/>' +
    '<path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.09z"/>' +
    '<path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75z"/>' +
    '</svg>';

  var USER_SVG =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>' +
    '</svg>';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function translateAuthError(rawMsg) {
    var m = String(rawMsg || '').toLowerCase();
    if (m.indexOf('invalid login credentials') >= 0) return 'E-mail ou senha incorretos.';
    if (m.indexOf('email not confirmed') >= 0) return 'Confirme seu e-mail no link enviado antes de entrar.';
    if (m.indexOf('user already registered') >= 0 || m.indexOf('already exists') >= 0) {
      return 'Este e-mail já está cadastrado. Use a aba Entrar.';
    }
    if (m.indexOf('password should be at least') >= 0 || m.indexOf('weak password') >= 0) {
      return 'A senha precisa ter pelo menos 6 caracteres.';
    }
    if (m.indexOf('unable to validate email') >= 0 || m.indexOf('invalid format') >= 0) {
      return 'Informe um endereço de e-mail válido.';
    }
    if (m.indexOf('rate limit') >= 0 || m.indexOf('too many requests') >= 0) {
      return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente de novo.';
    }
    if (m.indexOf('not enabled') >= 0 || m.indexOf('unsupported provider') >= 0) {
      return 'Provedor não ativado na Supabase.';
    }
    return rawMsg || 'Não foi possível concluir a autenticação agora.';
  }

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
    var fullName = (meta.full_name || meta.name || meta.nickname || '').trim();
    var email = (user.email || '').trim();
    var shortName = fullName ? fullName.split(/\s+/)[0] : (email ? email.split('@')[0] : 'Jogador');
    var nick = (fullName || shortName).replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24);
    if (nick.length < 2) nick = 'Jogador';
    var avatar = typeof meta.avatar_url === 'string' && /^https:\/\//.test(meta.avatar_url)
      ? meta.avatar_url
      : (typeof meta.picture === 'string' && /^https:\/\//.test(meta.picture) ? meta.picture : '');
    var provider = (user.app_metadata && user.app_metadata.provider) || 'email';
    return {
      id: user.id,
      fullName: fullName || shortName,
      shortName: shortName.slice(0, 14),
      email: email,
      nick: nick,
      avatar: avatar,
      provider: provider === 'google' ? 'Google' : 'E-mail',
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

  function renderHeaderButton() {
    var mount = ensureMount();
    if (!mount) return;

    if (state.user) {
      var info = getUserDisplay(state.user);
      var avatarHtml = info.avatar
        ? '<img class="aliga-auth-avatar" src="' + escapeHtml(info.avatar) + '" alt="" referrerpolicy="no-referrer" />'
        : '<span class="aliga-auth-avatar aliga-auth-avatar-fallback">' + escapeHtml(info.initial) + '</span>';

      mount.innerHTML =
        '<div class="aliga-auth-profile">' +
          '<button type="button" class="aliga-auth-userbtn" aria-expanded="' + (state.menuOpen ? 'true' : 'false') + '" aria-label="Minha conta">' +
            avatarHtml +
            '<span class="aliga-auth-username">' + escapeHtml(info.shortName) + '</span>' +
          '</button>' +
          (state.menuOpen
            ? '<div class="aliga-auth-dropdown" role="menu">' +
                '<div class="aliga-auth-dropdown-head">' +
                  '<div class="aliga-auth-dropdown-name">' + escapeHtml(info.fullName) + ' <span class="aliga-auth-prov">' + escapeHtml(info.provider) + '</span></div>' +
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
          renderHeaderButton();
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
      '<button type="button" class="aliga-google-btn aliga-login-trigger" aria-label="Entrar na conta A Liga">' +
        USER_SVG +
        '<span class="aliga-google-label-full">Entrar</span>' +
        '<span class="aliga-google-label-short">Entrar</span>' +
      '</button>';

    var btn = mount.querySelector('.aliga-login-trigger');
    if (btn) {
      btn.addEventListener('click', function () {
        openAuthModal('login');
      });
    }
  }

  /* ---------- Unified Email + Google Auth Modal ---------- */
  function openAuthModal(tab) {
    state.tab = tab || 'login';
    state.feedback = null;
    state.modalOpen = true;
    state.menuOpen = false;
    if (!state.modalEl) {
      state.modalEl = document.createElement('div');
      state.modalEl.className = 'aliga-modal-backdrop aliga-auth-backdrop';
      state.modalEl.hidden = true;
      state.modalEl.addEventListener('click', function (ev) {
        if (ev.target === state.modalEl) closeAuthModal();
      });
      document.body.appendChild(state.modalEl);
    }
    renderAuthModal();
    state.modalEl.hidden = false;
  }

  function closeAuthModal() {
    state.modalOpen = false;
    state.busy = false;
    if (state.modalEl) state.modalEl.hidden = true;
  }

  function renderAuthModal() {
    if (!state.modalEl) return;
    var isLogin = state.tab === 'login';
    var isSignup = state.tab === 'signup';
    var isReset = state.tab === 'reset';

    var feedbackHtml = state.feedback
      ? '<div class="aliga-auth-alert ' + (state.feedback.type === 'success' ? 'is-ok' : 'is-err') + '" role="alert">' + escapeHtml(state.feedback.text) + '</div>'
      : '';

    var formHtml = '';
    if (isReset) {
      formHtml =
        '<form class="aliga-auth-form" id="aliga-auth-form">' +
          '<p class="aliga-auth-hint">Informe seu e-mail cadastrado para receber o link de redefinição de senha.</p>' +
          '<label class="aliga-field"><span>E-mail</span><input type="email" name="email" required autocomplete="email" placeholder="voce@email.com" /></label>' +
          feedbackHtml +
          '<button type="submit" class="aliga-auth-submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'Enviando...' : 'Enviar link de recuperação') + '</button>' +
          '<button type="button" class="aliga-auth-link" data-switch="login">← Voltar para Entrar</button>' +
        '</form>';
    } else if (isSignup) {
      formHtml =
        '<form class="aliga-auth-form" id="aliga-auth-form">' +
          '<label class="aliga-field"><span>Apelido no Ranking</span><input type="text" name="nickname" minlength="2" maxlength="24" autocomplete="nickname" placeholder="Ex: Malta10" /></label>' +
          '<label class="aliga-field"><span>E-mail</span><input type="email" name="email" required autocomplete="email" placeholder="voce@email.com" /></label>' +
          '<label class="aliga-field"><span>Senha (mín. 6 caracteres)</span><input type="password" name="password" required minlength="6" autocomplete="new-password" placeholder="Crie uma senha" /></label>' +
          feedbackHtml +
          '<button type="submit" class="aliga-auth-submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'Criando conta...' : 'Criar conta com E-mail') + '</button>' +
        '</form>';
    } else {
      formHtml =
        '<form class="aliga-auth-form" id="aliga-auth-form">' +
          '<label class="aliga-field"><span>E-mail</span><input type="email" name="email" required autocomplete="email" placeholder="voce@email.com" /></label>' +
          '<label class="aliga-field"><span>Senha</span><input type="password" name="password" required minlength="6" autocomplete="current-password" placeholder="Sua senha" /></label>' +
          feedbackHtml +
          '<button type="submit" class="aliga-auth-submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'Entrando...' : 'Entrar com E-mail') + '</button>' +
          '<button type="button" class="aliga-auth-link" data-switch="reset">Esqueci minha senha</button>' +
        '</form>';
    }

    state.modalEl.innerHTML =
      '<div class="aliga-modal-box aliga-auth-box" role="dialog" aria-modal="true" aria-label="Entrar em A Liga">' +
        '<div class="aliga-modal-head">' +
          '<div>' +
            '<p class="aliga-modal-kicker">Conta A Liga · Supabase</p>' +
            '<h2 class="aliga-modal-title">' + (isSignup ? 'Criar Conta' : (isReset ? 'Recuperar Senha' : 'Entrar no Jogo')) + '</h2>' +
          '</div>' +
          '<button type="button" class="aliga-modal-close" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="aliga-auth-body">' +
          '<button type="button" class="aliga-auth-google-full" id="aliga-google-oauth-btn"' + (state.busy ? ' disabled' : '') + '>' +
            GOOGLE_SVG +
            '<span>' + (state.busy ? 'Conectando...' : 'Continuar com Google (Gmail)') + '</span>' +
          '</button>' +
          '<div class="aliga-auth-divider"><span>ou use seu e-mail</span></div>' +
          (!isReset
            ? '<div class="aliga-auth-tabs" role="tablist">' +
                '<button type="button" role="tab" aria-selected="' + (isLogin ? 'true' : 'false') + '" class="aliga-auth-tab' + (isLogin ? ' is-active' : '') + '" data-switch="login">Entrar</button>' +
                '<button type="button" role="tab" aria-selected="' + (isSignup ? 'true' : 'false') + '" class="aliga-auth-tab' + (isSignup ? ' is-active' : '') + '" data-switch="signup">Criar conta</button>' +
              '</div>'
            : '') +
          formHtml +
        '</div>' +
      '</div>';

    var closeBtn = state.modalEl.querySelector('.aliga-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);

    var gBtn = state.modalEl.querySelector('#aliga-google-oauth-btn');
    if (gBtn) gBtn.addEventListener('click', signInWithGoogle);

    var switchBtns = state.modalEl.querySelectorAll('[data-switch]');
    for (var i = 0; i < switchBtns.length; i++) {
      switchBtns[i].addEventListener('click', function (ev) {
        state.tab = ev.currentTarget.getAttribute('data-switch') || 'login';
        state.feedback = null;
        renderAuthModal();
      });
    }

    var form = state.modalEl.querySelector('#aliga-auth-form');
    if (form) form.addEventListener('submit', handleEmailSubmit);
  }

  function handleEmailSubmit(ev) {
    ev.preventDefault();
    if (!state.client || state.busy) return;
    var fd = new FormData(ev.currentTarget);
    var email = String(fd.get('email') || '').trim();
    var password = String(fd.get('password') || '');
    var nickname = String(fd.get('nickname') || '').trim();

    if (!email || email.indexOf('@') < 1) {
      state.feedback = { type: 'error', text: 'Digite um e-mail válido.' };
      renderAuthModal();
      return;
    }

    state.busy = true;
    state.feedback = null;
    renderAuthModal();

    if (state.tab === 'reset') {
      state.client.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/juegos/simulador-carrera'
      }).then(function (res) {
        state.busy = false;
        if (res && res.error) {
          state.feedback = { type: 'error', text: translateAuthError(res.error.message) };
        } else {
          state.feedback = { type: 'success', text: 'Link de recuperação enviado! Confira sua caixa de entrada e o spam.' };
        }
        renderAuthModal();
      }).catch(function () {
        state.busy = false;
        state.feedback = { type: 'error', text: 'Erro ao enviar e-mail de recuperação.' };
        renderAuthModal();
      });
      return;
    }

    if (password.length < 6) {
      state.busy = false;
      state.feedback = { type: 'error', text: 'A senha deve ter pelo menos 6 caracteres.' };
      renderAuthModal();
      return;
    }

    if (state.tab === 'signup') {
      var opts = { emailRedirectTo: window.location.origin + '/juegos/simulador-carrera' };
      if (nickname.length >= 2) opts.data = { full_name: nickname.slice(0, 24) };

      state.client.auth.signUp({ email: email, password: password, options: opts })
        .then(function (res) {
          state.busy = false;
          if (res && res.error) {
            state.feedback = { type: 'error', text: translateAuthError(res.error.message) };
            renderAuthModal();
            return;
          }
          if (res && res.data && res.data.session && res.data.session.user) {
            state.user = res.data.session.user;
            syncRankingNickname(state.user);
            closeAuthModal();
            renderHeaderButton();
            showToast('Conta criada e conectada com sucesso!');
          } else {
            state.feedback = {
              type: 'success',
              text: 'Conta criada! Enviamos um link de confirmação para ' + email + '. Confirme seu e-mail para entrar.'
            };
            renderAuthModal();
          }
        })
        .catch(function () {
          state.busy = false;
          state.feedback = { type: 'error', text: 'Erro ao criar conta agora.' };
          renderAuthModal();
        });
      return;
    }

    // Login with email & password
    state.client.auth.signInWithPassword({ email: email, password: password })
      .then(function (res) {
        state.busy = false;
        if (res && res.error) {
          state.feedback = { type: 'error', text: translateAuthError(res.error.message) };
          renderAuthModal();
          return;
        }
        if (res && res.data && res.data.user) {
          state.user = res.data.user;
          syncRankingNickname(state.user);
          closeAuthModal();
          renderHeaderButton();
          var info = getUserDisplay(state.user);
          showToast('Conectado como ' + (info ? info.email : email) + '!');
        }
      })
      .catch(function () {
        state.busy = false;
        state.feedback = { type: 'error', text: 'Erro de conexão ao tentar entrar.' };
        renderAuthModal();
      });
  }

  function signInWithGoogle() {
    if (!state.client || state.busy) return;
    state.busy = true;
    state.feedback = null;
    if (state.modalOpen) renderAuthModal();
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
        state.feedback = { type: 'error', text: translateAuthError(res.error.message) };
        if (state.modalOpen) renderAuthModal();
        else showToast(state.feedback.text, true);
      }
    }).catch(function () {
      state.busy = false;
      state.feedback = { type: 'error', text: 'Erro ao conectar com o Google.' };
      if (state.modalOpen) renderAuthModal();
    });
  }

  function signOut() {
    if (!state.client) return;
    state.menuOpen = false;
    state.client.auth.signOut().then(function () {
      state.user = null;
      renderHeaderButton();
      showToast('Você saiu da sua conta.');
    }).catch(function () {
      renderHeaderButton();
    });
  }

  document.addEventListener('click', function (ev) {
    if (!state.menuOpen) return;
    if (state.mountEl && !state.mountEl.contains(ev.target)) {
      state.menuOpen = false;
      renderHeaderButton();
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && state.modalOpen) closeAuthModal();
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
          renderHeaderButton();

          state.client.auth.onAuthStateChange(function (event, session) {
            var nextUser = session && session.user ? session.user : null;
            var changed = (state.user && state.user.id) !== (nextUser && nextUser.id);
            state.user = nextUser;
            state.busy = false;
            if (state.user) {
              syncRankingNickname(state.user);
              if (state.modalOpen) closeAuthModal();
              if (event === 'SIGNED_IN' && changed) {
                var info = getUserDisplay(state.user);
                showToast('Conectado como ' + (info ? info.email || info.fullName : 'Jogador') + '!');
              }
            }
            renderHeaderButton();
          });
        });
      })
      .catch(function () {
        state.loading = false;
      });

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
          renderHeaderButton();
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
    openModal: openAuthModal,
    closeModal: closeAuthModal,
    signInWithGoogle: signInWithGoogle,
    signOut: signOut
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
