/* ============================================================================
 * A LIGA — Autenticação Rápida e Sem Travamentos (Google/Gmail + E-mail/Senha)
 * - Inicialização sob demanda com timeout (nunca ignora cliques nem trava)
 * - Preserva os campos digitados em caso de erro (nunca apaga o formulário)
 * - Botão mostrar/ocultar senha + reenvio de e-mail de confirmação
 * - Leitura de erros OAuth/redirect na URL
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__aligaAuth) return;

  var CONFIG_URL = '/ranking/ranking-config.json';
  var SUPABASE_SCRIPT = '/ranking/supabase.js';
  var LS_NICK = 'copero:ranking:nickname:v1';

  var state = {
    client: null,
    clientPromise: null,
    user: null,
    busy: false,
    menuOpen: false,
    modalOpen: false,
    mode: 'login', // 'login' | 'signup' | 'reset'
    showPass: false,
    unconfirmedEmail: '',
    mountEl: null,
    modalEl: null,
    toastTimer: null,
    busyTimer: null
  };

  var GOOGLE_SVG =
    '<svg class="aliga-google-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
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
    if (m.indexOf('invalid login credentials') >= 0) return 'E-mail ou senha incorretos. Confira seus dados ou clique em "Criar conta".';
    if (m.indexOf('email not confirmed') >= 0) return 'Seu e-mail ainda não foi confirmado. Abra o link que enviamos na sua caixa de entrada (ou spam).';
    if (m.indexOf('user already registered') >= 0 || m.indexOf('already exists') >= 0) {
      return 'Esse e-mail já tem conta! Clique em "Já tenho conta" para entrar.';
    }
    if (m.indexOf('password should be at least') >= 0 || m.indexOf('weak password') >= 0) {
      return 'A senha precisa ter pelo menos 6 caracteres.';
    }
    if (m.indexOf('unable to validate email') >= 0 || m.indexOf('invalid format') >= 0) {
      return 'Digite um e-mail válido (ex: voce@gmail.com).';
    }
    if (m.indexOf('rate limit') >= 0 || m.indexOf('too many requests') >= 0) {
      return 'Muitas tentativas seguidas. Aguarde 1 minuto e tente novamente.';
    }
    if (m.indexOf('not enabled') >= 0 || m.indexOf('unsupported provider') >= 0) {
      return 'Login com Google ainda não está ativado na Supabase.';
    }
    if (m.indexOf('timeout') >= 0) {
      return 'A conexão demorou demais. Verifique sua internet e tente novamente.';
    }
    return rawMsg || 'Não foi possível concluir o login agora. Tente novamente.';
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () {
        if (!done) {
          done = true;
          reject(new Error('timeout'));
        }
      }, ms || 12000);
      Promise.resolve(promise).then(function (v) {
        if (!done) {
          done = true;
          clearTimeout(t);
          resolve(v);
        }
      }, function (err) {
        if (!done) {
          done = true;
          clearTimeout(t);
          reject(err);
        }
      });
    });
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
          } else if (++tries > 120) {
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
        else reject(new Error('supabase.js invalid'));
      };
      s.onerror = function () { reject(new Error('failed to load supabase.js')); };
      document.head.appendChild(s);
    });
  }

  function ensureClient() {
    if (state.client) return Promise.resolve(state.client);
    if (state.clientPromise) return state.clientPromise;

    state.clientPromise = fetch(CONFIG_URL, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (cfg) {
        if (!cfg || !cfg.enabled || !cfg.url || !cfg.anonKey) {
          throw new Error('Configuração Supabase ausente.');
        }
        return loadSupabaseScript().then(function () {
          state.client = window.supabase.createClient(cfg.url, cfg.anonKey, {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true,
              flowType: 'implicit',
              storageKey: 'aliga:supabase:auth:v1'
            }
          });

          state.client.auth.onAuthStateChange(function (event, session) {
            var nextUser = session && session.user ? session.user : null;
            var changed = (state.user && state.user.id) !== (nextUser && nextUser.id);
            state.user = nextUser;
            setBusy(false);
            if (state.user) {
              syncRankingNickname(state.user);
              if (state.modalOpen) closeAuthModal();
              if (event === 'SIGNED_IN' && changed) {
                var info = getUserDisplay(state.user);
                showToast('Conectado como ' + (info ? (info.fullName || info.email) : 'Jogador') + '!');
              }
            }
            renderHeaderButton();
          });

          return state.client;
        });
      })
      .catch(function (err) {
        state.clientPromise = null;
        throw err;
      });

    return state.clientPromise;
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
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        openAuthModal('login');
      });
    }
  }

  /* ---------- Persistent, Non-Destructive Auth Modal (Zero Wiped Inputs) ---------- */
  function buildModalOnce() {
    if (state.modalEl && state.modalEl.isConnected) return state.modalEl;
    var el = document.createElement('div');
    el.className = 'aliga-modal-backdrop aliga-auth-backdrop';
    el.hidden = true;
    el.addEventListener('click', function (ev) {
      if (ev.target === el && !state.busy) closeAuthModal();
    });

    el.innerHTML =
      '<div class="aliga-modal-box aliga-auth-box" role="dialog" aria-modal="true" aria-label="Entrar em A Liga">' +
        '<div class="aliga-modal-head">' +
          '<div>' +
            '<p class="aliga-modal-kicker">Conta A Liga</p>' +
            '<h2 class="aliga-modal-title" data-auth-title>Entrar no Jogo</h2>' +
          '</div>' +
          '<button type="button" class="aliga-modal-close" data-auth-close aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="aliga-auth-body">' +
          '<button type="button" class="aliga-auth-google-full" data-auth-google>' +
            GOOGLE_SVG +
            '<span data-auth-google-label>Entrar rápido com Google (Gmail)</span>' +
          '</button>' +
          '<div class="aliga-auth-divider"><span>ou use seu e-mail</span></div>' +
          '<div class="aliga-auth-tabs" role="tablist" data-auth-tabs>' +
            '<button type="button" role="tab" class="aliga-auth-tab is-active" data-auth-mode="login" aria-selected="true">Já tenho conta</button>' +
            '<button type="button" role="tab" class="aliga-auth-tab" data-auth-mode="signup" aria-selected="false">Criar conta</button>' +
          '</div>' +
          '<form class="aliga-auth-form" data-auth-form novalidate>' +
            '<p class="aliga-auth-hint" data-auth-reset-hint hidden>Digite seu e-mail abaixo para receber o link de redefinição de senha.</p>' +
            '<label class="aliga-field" data-auth-nick-wrap hidden>' +
              '<span>Apelido no Ranking</span>' +
              '<input type="text" name="nickname" maxlength="24" autocomplete="nickname" placeholder="Ex: Gabriel99" />' +
            '</label>' +
            '<label class="aliga-field">' +
              '<span>E-mail</span>' +
              '<input type="email" name="email" required autocomplete="email" inputmode="email" placeholder="seu@email.com" />' +
            '</label>' +
            '<label class="aliga-field" data-auth-pass-wrap>' +
              '<span>Senha</span>' +
              '<div class="aliga-pass-row">' +
                '<input type="password" name="password" required minlength="6" autocomplete="current-password" placeholder="Mínimo 6 caracteres" />' +
                '<button type="button" class="aliga-pass-toggle" data-auth-pass-toggle aria-label="Mostrar senha">Ver</button>' +
              '</div>' +
            '</label>' +
            '<div class="aliga-auth-alert" data-auth-alert hidden role="alert"></div>' +
            '<button type="button" class="aliga-auth-resend" data-auth-resend hidden>Reenviar e-mail de confirmação</button>' +
            '<button type="submit" class="aliga-auth-submit" data-auth-submit>Entrar</button>' +
            '<div class="aliga-auth-foot-links">' +
              '<button type="button" class="aliga-auth-link" data-auth-forgot>Esqueci minha senha</button>' +
              '<button type="button" class="aliga-auth-link" data-auth-back hidden>← Voltar para Entrar</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>';

    document.body.appendChild(el);
    state.modalEl = el;

    // Bind events once — inputs are NEVER wiped!
    el.querySelector('[data-auth-close]').addEventListener('click', closeAuthModal);
    el.querySelector('[data-auth-google]').addEventListener('click', signInWithGoogle);
    el.querySelector('[data-auth-form]').addEventListener('submit', handleEmailSubmit);

    var tabBtns = el.querySelectorAll('[data-auth-mode]');
    for (var i = 0; i < tabBtns.length; i++) {
      tabBtns[i].addEventListener('click', function (ev) {
        if (state.busy) return;
        setMode(ev.currentTarget.getAttribute('data-auth-mode'));
      });
    }

    el.querySelector('[data-auth-forgot]').addEventListener('click', function () {
      if (state.busy) return;
      setMode('reset');
    });

    el.querySelector('[data-auth-back]').addEventListener('click', function () {
      if (state.busy) return;
      setMode('login');
    });

    el.querySelector('[data-auth-pass-toggle]').addEventListener('click', function () {
      state.showPass = !state.showPass;
      var passInput = el.querySelector('input[name="password"]');
      var toggleBtn = el.querySelector('[data-auth-pass-toggle]');
      if (passInput) passInput.type = state.showPass ? 'text' : 'password';
      if (toggleBtn) toggleBtn.textContent = state.showPass ? 'Ocultar' : 'Ver';
    });

    el.querySelector('[data-auth-resend]').addEventListener('click', handleResendConfirmation);

    return el;
  }

  function setAlert(type, text, showResend) {
    if (!state.modalEl) return;
    var box = state.modalEl.querySelector('[data-auth-alert]');
    var resendBtn = state.modalEl.querySelector('[data-auth-resend]');
    if (!box) return;
    if (!text) {
      box.hidden = true;
      box.textContent = '';
      if (resendBtn) resendBtn.hidden = true;
      return;
    }
    box.className = 'aliga-auth-alert ' + (type === 'ok' ? 'is-ok' : 'is-err');
    box.textContent = text;
    box.hidden = false;
    if (resendBtn) resendBtn.hidden = !showResend;
  }

  function setBusy(busy, label) {
    state.busy = !!busy;
    clearTimeout(state.busyTimer);
    if (state.busy) {
      // Safety net: never stay locked forever
      state.busyTimer = setTimeout(function () {
        if (state.busy) {
          setBusy(false);
          setAlert('err', 'A resposta demorou demais. Tente novamente.');
        }
      }, 12000);
    }
    if (!state.modalEl) return;
    var gBtn = state.modalEl.querySelector('[data-auth-google]');
    var gLbl = state.modalEl.querySelector('[data-auth-google-label]');
    var sBtn = state.modalEl.querySelector('[data-auth-submit]');
    var rBtn = state.modalEl.querySelector('[data-auth-resend]');
    if (gBtn) gBtn.disabled = state.busy;
    if (sBtn) sBtn.disabled = state.busy;
    if (rBtn) rBtn.disabled = state.busy;
    if (gLbl) gLbl.textContent = (state.busy && label === 'google') ? 'Abrindo Google...' : 'Entrar rápido com Google (Gmail)';
    if (sBtn) {
      if (state.busy && label !== 'google') {
        sBtn.textContent = state.mode === 'signup' ? 'Criando conta...' : (state.mode === 'reset' ? 'Enviando...' : 'Entrando...');
      } else {
        sBtn.textContent = state.mode === 'signup' ? 'Criar conta' : (state.mode === 'reset' ? 'Enviar link' : 'Entrar com E-mail');
      }
    }
  }

  function setMode(mode) {
    state.mode = mode || 'login';
    var el = buildModalOnce();
    var isLogin = state.mode === 'login';
    var isSignup = state.mode === 'signup';
    var isReset = state.mode === 'reset';

    el.querySelector('[data-auth-title]').textContent = isSignup ? 'Criar Conta' : (isReset ? 'Recuperar Senha' : 'Entrar no Jogo');
    el.querySelector('[data-auth-tabs]').hidden = isReset;
    el.querySelector('[data-auth-reset-hint]').hidden = !isReset;
    el.querySelector('[data-auth-nick-wrap]').hidden = !isSignup;
    el.querySelector('[data-auth-pass-wrap]').hidden = isReset;
    el.querySelector('[data-auth-forgot]').hidden = !isLogin;
    el.querySelector('[data-auth-back]').hidden = !isReset;

    var passInput = el.querySelector('input[name="password"]');
    if (passInput) {
      passInput.autocomplete = isSignup ? 'new-password' : 'current-password';
    }

    var tabs = el.querySelectorAll('[data-auth-mode]');
    for (var i = 0; i < tabs.length; i++) {
      var active = tabs[i].getAttribute('data-auth-mode') === state.mode;
      tabs[i].classList.toggle('is-active', active);
      tabs[i].setAttribute('aria-selected', active ? 'true' : 'false');
    }

    setAlert(null, '', false);
    setBusy(false);
  }

  function openAuthModal(mode) {
    state.modalOpen = true;
    state.menuOpen = false;
    var el = buildModalOnce();
    setMode(mode || 'login');
    el.hidden = false;
    // Warm up client in background immediately
    ensureClient().catch(function () {});
    setTimeout(function () {
      var emailInput = el.querySelector('input[name="email"]');
      if (emailInput && !emailInput.value) emailInput.focus();
    }, 60);
  }

  function closeAuthModal() {
    state.modalOpen = false;
    setBusy(false);
    if (state.modalEl) state.modalEl.hidden = true;
  }

  function handleEmailSubmit(ev) {
    ev.preventDefault();
    if (state.busy || !state.modalEl) return;

    var form = ev.currentTarget;
    var email = String(form.elements.email.value || '').trim();
    var password = String(form.elements.password.value || '');
    var nickname = String(form.elements.nickname.value || '').trim();

    if (!email || email.indexOf('@') < 1 || email.indexOf('.') < 0) {
      setAlert('err', 'Digite um e-mail válido (ex: voce@gmail.com).');
      form.elements.email.focus();
      return;
    }

    if (state.mode !== 'reset' && password.length < 6) {
      setAlert('err', 'A senha precisa ter pelo menos 6 caracteres.');
      form.elements.password.focus();
      return;
    }

    setAlert(null, '');
    setBusy(true, 'email');

    withTimeout(ensureClient(), 10000).then(function (client) {
      var redirectTo = window.location.origin + '/juegos/simulador-carrera';

      if (state.mode === 'reset') {
        return withTimeout(client.auth.resetPasswordForEmail(email, { redirectTo: redirectTo }), 12000)
          .then(function (res) {
            setBusy(false);
            if (res && res.error) {
              setAlert('err', translateAuthError(res.error.message));
            } else {
              setAlert('ok', 'Link enviado para ' + email + '! Confira sua caixa de entrada e o spam.');
            }
          });
      }

      if (state.mode === 'signup') {
        var opts = { emailRedirectTo: redirectTo };
        if (nickname.length >= 2) opts.data = { full_name: nickname.slice(0, 24) };

        return withTimeout(client.auth.signUp({ email: email, password: password, options: opts }), 12000)
          .then(function (res) {
            setBusy(false);
            if (res && res.error) {
              setAlert('err', translateAuthError(res.error.message));
              return;
            }
            if (res && res.data && res.data.session && res.data.session.user) {
              state.user = res.data.session.user;
              syncRankingNickname(state.user);
              closeAuthModal();
              renderHeaderButton();
              showToast('Conta criada! Bem-vindo ao A Liga.');
            } else {
              state.unconfirmedEmail = email;
              setAlert('ok', 'Conta criada! Abra o e-mail enviado para ' + email + ' e clique no link de confirmação para entrar.', true);
            }
          });
      }

      // Login
      return withTimeout(client.auth.signInWithPassword({ email: email, password: password }), 12000)
        .then(function (res) {
          setBusy(false);
          if (res && res.error) {
            var isUnconfirmed = /email not confirmed/i.test(String(res.error.message || ''));
            if (isUnconfirmed) state.unconfirmedEmail = email;
            setAlert('err', translateAuthError(res.error.message), isUnconfirmed);
            return;
          }
          if (res && res.data && res.data.user) {
            state.user = res.data.user;
            syncRankingNickname(state.user);
            closeAuthModal();
            renderHeaderButton();
            var info = getUserDisplay(state.user);
            showToast('Conectado como ' + (info ? (info.fullName || info.email) : email) + '!');
          }
        });
    }).catch(function (err) {
      setBusy(false);
      setAlert('err', translateAuthError(err && err.message));
    });
  }

  function handleResendConfirmation() {
    if (state.busy || !state.unconfirmedEmail) return;
    setBusy(true, 'email');
    withTimeout(ensureClient(), 10000).then(function (client) {
      return withTimeout(client.auth.resend({
        type: 'signup',
        email: state.unconfirmedEmail,
        options: { emailRedirectTo: window.location.origin + '/juegos/simulador-carrera' }
      }), 12000);
    }).then(function (res) {
      setBusy(false);
      if (res && res.error) {
        setAlert('err', translateAuthError(res.error.message), true);
      } else {
        setAlert('ok', 'Novo e-mail de confirmação enviado para ' + state.unconfirmedEmail + '!', false);
      }
    }).catch(function (err) {
      setBusy(false);
      setAlert('err', translateAuthError(err && err.message), true);
    });
  }

  function signInWithGoogle() {
    if (state.busy) return;
    setAlert(null, '');
    setBusy(true, 'google');

    withTimeout(ensureClient(), 10000).then(function (client) {
      var redirectTo = window.location.origin + '/juegos/simulador-carrera';
      return withTimeout(client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectTo,
          queryParams: { prompt: 'select_account' }
        }
      }), 10000);
    }).then(function (res) {
      if (res && res.error) {
        setBusy(false);
        setAlert('err', translateAuthError(res.error.message));
        return;
      }
      // If Supabase returned a URL without navigating yet, navigate directly
      if (res && res.data && res.data.url) {
        window.location.assign(res.data.url);
      }
    }).catch(function (err) {
      setBusy(false);
      setAlert('err', translateAuthError(err && err.message));
    });
  }

  function signOut() {
    state.menuOpen = false;
    ensureClient().then(function (client) {
      return client.auth.signOut();
    }).then(function () {
      state.user = null;
      renderHeaderButton();
      showToast('Você saiu da sua conta.');
    }).catch(function () {
      state.user = null;
      renderHeaderButton();
    });
  }

  function checkUrlAuthError() {
    try {
      var hash = window.location.hash || '';
      var search = window.location.search || '';
      var params = new URLSearchParams(hash.indexOf('error=') >= 0 ? hash.slice(1) : search.slice(1));
      var errDesc = params.get('error_description') || params.get('error');
      if (errDesc) {
        showToast('Erro no login: ' + translateAuthError(errDesc), true);
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', window.location.pathname);
        }
      }
    } catch (_) {}
  }

  document.addEventListener('click', function (ev) {
    if (!state.menuOpen) return;
    if (state.mountEl && !state.mountEl.contains(ev.target)) {
      state.menuOpen = false;
      renderHeaderButton();
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && state.modalOpen && !state.busy) closeAuthModal();
  });

  function init() {
    checkUrlAuthError();
    renderHeaderButton();

    ensureClient().then(function (client) {
      return client.auth.getSession();
    }).then(function (res) {
      state.user = res && res.data && res.data.session ? res.data.session.user : null;
      if (state.user) syncRankingNickname(state.user);
      renderHeaderButton();
    }).catch(function () {});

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
