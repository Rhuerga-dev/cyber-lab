// Pruebas de la sincronización y del progreso (sin dependencias).
// - CLUtil.emptyProg / cleanProg: una copia rara (cur fuera de rango, tipos malos) no rompe la página.
// - CLUtil.today: fecha local AAAA-MM-DD.
// - Sync: nunca hay dos guardados (PUT) a la vez; el que llega durante uno va después, con la versión nueva.
// Uso: node tools/test-sync.js  → sale con error si algo falla.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let bad = 0;
const ok = (cond, msg) => { if (cond) console.log('✓ ' + msg); else { bad++; console.error('✗ ' + msg); } };

/* ---------- Contexto de navegador falso ---------- */
function browser(seed = {}) {
  const ls = new Map(Object.entries(seed));
  const timers = new Map(); let tid = 0;
  const fakeEl = () => ({ className: '', innerHTML: '', open: false, setAttribute() {}, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, showModal() { this.open = true; }, close() { this.open = false; }, remove() {} });
  const ctx = {
    console, URLSearchParams, Promise,
    location: { hostname: 'cyber.example', hash: '', search: '', pathname: '/', replace(u) { ctx.wentTo = u; }, reload() {} },
    localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { platform: 'test' },
    document: { getElementById: () => null, addEventListener() {}, createElement: fakeEl, body: { appendChild() {} }, head: { appendChild() {} }, dispatchEvent() {} },
    setTimeout: (fn, ms) => { timers.set(++tid, fn); return tid; },
    clearTimeout: id => timers.delete(id),
    setInterval: () => 0,
    addEventListener() {},
    t: (s, v) => (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? v[k] : m)) : String(s)),
  };
  ctx.window = ctx;
  ctx.runTimers = () => { const fns = [...timers.values()]; timers.clear(); fns.forEach(f => f()); };
  ctx.ls = ls;
  vm.createContext(ctx);
  vm.runInContext(src('js/util.js'), ctx);
  return ctx;
}
const tick = () => new Promise(r => setImmediate(r));

/* ---------- emptyProg / cleanProg ---------- */
{
  const ctx = browser(), U = ctx.CLUtil;
  const e = U.emptyProg();
  ok(JSON.stringify(e) === JSON.stringify({ done: [], streak: {}, cur: 0, topics: {}, certs: {}, log: [] }), 'emptyProg: progreso vacío');
  ok(U.emptyProg() !== U.emptyProg() && U.emptyProg().done !== e.done, 'emptyProg: cada vez un objeto nuevo');
  ok(U.cleanProg({ done: [], cur: 99 }, 6).cur === 5, 'cleanProg: cur demasiado grande → último nivel');
  ok(U.cleanProg({ done: [], cur: -3 }, 6).cur === 0, 'cleanProg: cur negativo → 0');
  ok(U.cleanProg({ done: [], cur: 'x' }, 6).cur === 0, 'cleanProg: cur que no es número → 0');
  ok(U.cleanProg({ done: [], cur: '2' }, 6).cur === 2, 'cleanProg: cur "2" → 2');
  ok(U.cleanProg({ done: [], cur: 3 }, 6).cur === 3, 'cleanProg: cur válido se conserva');
  const p = U.cleanProg({ done: 'x', log: { a: 1 }, topics: [], certs: 'no', streak: null, course: { l: 1 }, prefs: { lang: 'en' } }, 6);
  ok(Array.isArray(p.done) && !p.done.length, 'cleanProg: done que no es lista → []');
  ok(Array.isArray(p.log) && !p.log.length, 'cleanProg: log que no es lista → []');
  ok(JSON.stringify([p.topics, p.certs, p.streak]) === '[{},{},{}]', 'cleanProg: topics/certs/streak malos → {}');
  ok(p.course && p.course.l === 1 && p.prefs.lang === 'en', 'cleanProg: conserva lo demás (curso, preferencias)');
  ok(U.cleanProg({ done: [], log: [null, 3, { id: '1' }] }, 6).log.length === 1, 'cleanProg: quita entradas del historial que no son objetos');
  ok(JSON.stringify(U.cleanProg(null, 6)) === JSON.stringify(e), 'cleanProg(null) → vacío');
  ok(U.cleanProg({ done: ['a'], topics: { t: '2026-01-01' } }, 6).topics.t === '2026-01-01', 'cleanProg: datos buenos intactos');
}

/* ---------- today ---------- */
{
  const { today } = browser().CLUtil;
  ok(today(new Date(2026, 0, 5, 23, 59)) === '2026-01-05', 'today: fecha local con ceros (2026-01-05 a las 23:59)');
  ok(today(new Date(2026, 11, 31, 0, 1)) === '2026-12-31', 'today: justo después de medianoche sigue siendo el día local');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(today()), 'today(): formato AAAA-MM-DD');
}

/* ---------- netError ---------- */
{
  const { netError } = browser().CLUtil;
  ok(/conexión a internet/.test(netError({ offline: true })) && !/API/.test(netError({ offline: true })), 'netError: sin conexión, sin jerga');
  ok(/Demasiados intentos/.test(netError({ status: 429 })), 'netError: 429');
  ok(netError({ status: 500 }) === '', 'netError: otro error → vacío');
}

/* ---------- Sync: un guardado a la vez ---------- */
function syncWorld() {
  const ctx = browser({ 'cyberlab-token': 'tok', 'cyberlab-user': '{"name":"A B","email":"a@b"}', 'cyberlab-sync': '{"version":0}' });
  ctx.CL = { prog: { done: [], n: 0 }, replace() {} };
  const calls = [];
  ctx.fetch = (url, opt) => new Promise((resolve, reject) => {
    calls.push({ url, body: opt.body ? JSON.parse(opt.body) : null, method: opt.method,
      ok: json => resolve({ ok: true, status: 200, json: async () => json }),
      fail: (status, json) => resolve({ ok: false, status, json: async () => json }),
      offline: () => reject(new Error('net')) });
  });
  vm.runInContext(src('js/sync.js'), ctx);
  const meta = () => JSON.parse(ctx.ls.get('cyberlab-sync'));
  return { ctx, calls, meta, Sync: ctx.Sync };
}

(async () => {
  {
    const { ctx, calls, meta, Sync } = syncWorld();
    Sync.changed(); ctx.runTimers(); await tick();
    ok(calls.length === 1 && calls[0].method === 'PUT' && calls[0].body.version === 0, 'push: primer guardado con versión 0');
    ctx.CL.prog.n = 1; Sync.changed(); ctx.runTimers(); await tick();
    ok(calls.length === 1, 'push: mientras uno va en camino, no sale otro (sin 409 propio)');
    calls[0].ok({ version: 1, updated_at: 'x' }); await tick(); await tick();
    ok(calls.length === 2 && calls[1].body.version === 1, 'push: el que esperaba sale después con la versión nueva (1)');
    ok(calls[1].body.data.n === 1, 'push: y lleva el último progreso');
    ok(meta().dirty === true, 'push: mientras va el segundo, sigue pendiente');
    calls[1].ok({ version: 2, updated_at: 'y' }); await tick(); await tick();
    ok(calls.length === 2 && meta().version === 2 && meta().dirty === false && Sync.status === 'ok', 'push: termina en versión 2, sin pendientes');
  }
  {
    // Un cambio durante el envío (antes de que salte su temporizador) no se da por guardado.
    const { ctx, calls, meta, Sync } = syncWorld();
    Sync.changed(); ctx.runTimers(); await tick();
    Sync.changed();   // su temporizador aún no ha saltado
    calls[0].ok({ version: 1, updated_at: 'x' }); await tick(); await tick();
    ok(meta().dirty === true && calls.length === 1, 'push: un cambio llegado durante el envío sigue pendiente');
    ctx.runTimers(); await tick();
    ok(calls.length === 2 && calls[1].body.version === 1, 'push: y sale al saltar su temporizador, con la versión 1');
  }
  {
    // Si el primero choca (409 de verdad), no se manda el de la cola: decide el diálogo.
    const { ctx, calls, Sync } = syncWorld();
    Sync.changed(); ctx.runTimers(); await tick();
    Sync.changed(); ctx.runTimers(); await tick();
    calls[0].fail(409, { version: 5, data: { done: [] } }); await tick(); await tick();
    ok(calls.length === 1 && Sync.status === 'conflict', 'push: tras un 409 real no se reintenta solo; se pregunta');
  }
  {
    // Sin conexión: queda pendiente para reintentar más tarde.
    const { ctx, calls, meta, Sync } = syncWorld();
    Sync.changed(); ctx.runTimers(); await tick();
    calls[0].offline(); await tick(); await tick();
    ok(Sync.status === 'offline' && meta().dirty === true, 'push: sin conexión, queda pendiente');
    Sync.changed(); ctx.runTimers(); await tick();
    ok(calls.length === 2, 'push: el siguiente cambio vuelve a intentarlo');
  }
  process.exit(bad ? 1 : 0);
})();
