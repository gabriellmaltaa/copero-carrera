// Mock do cliente supabase-js usado pelos testes locais (verify-ranking).
(function () {
  function makeQuery() {
    var q = {};
    q.select = q.order = q.limit = function () { q._op = 'list'; return q; };
    q.eq = function () { q._op = 'find'; return q; };
    q.gt = function () { q._op = 'rank'; return q; };
    q.insert = function (payload) { q._op = 'insert'; window.__fake.lastInsert = payload; return q; };
    q.single = function () { q._op = 'insert'; return q; };
    q.then = function (onF, onR) {
      return Promise.resolve().then(function () {
        if (q._op === 'insert') return window.__fake.insertResult;
        if (q._op === 'find') return window.__fake.findResult;
        if (q._op === 'list') return window.__fake.listResult;
        if (q._op === 'rank') return window.__fake.rankResult;
        return { data: null, error: null };
      }).then(onF, onR);
    };
    q.catch = function (onR) { return q; };
    return q;
  }
  function makeChannel() {
    var handlers = {};
    var ch = {
      on: function (event, filter, cb) { handlers[event] = cb; return ch; },
      subscribe: function (cb) { if (cb) cb('SUBSCRIBED'); return ch; },
      removeChannel: function () {}
    };
    window.__fake.channelHandlers = handlers;
    return ch;
  }
  window.supabase = {
    createClient: function () {
      return {
        from: function () { return makeQuery(); },
        channel: function () { return makeChannel(); }
      };
    }
  };
  window.__fake = { insertResult: null, findResult: null, listResult: null, rankResult: null, lastInsert: null, channelHandlers: {} };
})();
