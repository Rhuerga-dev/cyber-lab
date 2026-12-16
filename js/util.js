/* Cyber Lab · Utilidades comunes (se carga antes que los demás módulos).
   Pone en window.CLUtil las funciones que antes estaban copiadas en cada archivo:
   - esc:   escapa texto para meterlo en HTML sin riesgo de inyección (&, <, >, ", ').
   - isLocal: ¿la web corre en local (localhost)? Para el modo de pruebas sin API.
   - store:  leer/guardar en localStorage sin que un fallo rompa la página.
   - fresh:  pide un ejercicio nuevo a un generador sin repetir los últimos (Práctica).
   - today:  la fecha de hoy en hora local (AAAA-MM-DD), la misma para todo el progreso.
   - safeNext: deja pasar solo un "#vista" corto como destino tras el login.
   - netError: el mensaje para «sin conexión» o «demasiados intentos» (o '' si es otro error).
   - emptyProg / cleanProg: progreso vacío y progreso revisado (lo que llega de una copia o de la nube).
   Mantiene EXACTAMENTE el comportamiento que tenían las copias. */
(function (global) {
  'use strict';

  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => MAP[c]);

  // boot.js keeps its own copy of this regex: it runs before this file (it must paint the theme first).
  const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/;
  const isLocal = () => LOCAL_HOST.test(global.location.hostname);
  // Only a short "#view" is allowed as the page to return to after login (no open redirect).
  const safeNext = h => (/^#[a-z]{2,20}$/.test(h || '') ? h : '');

  // Today as YYYY-MM-DD in the user's local time (not UTC), so a reto and a log entry agree.
  const pad = n => String(n).padStart(2, '0');
  const today = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  // Shared message for network errors. Returns '' when the error is something else,
  // so the caller can show its own message.
  const tt = (s, v) => (global.I18N ? global.I18N.t(s, v) : String(s));
  function netError(e) {
    if (e && e.offline) return tt('No se puede conectar con el servidor. Revisa tu conexión a internet y vuelve a probar en un momento.');
    if (e && e.status === 429) return tt('Demasiados intentos. Espera un minuto y vuelve a probar.');
    return '';
  }

  // Progress: an empty one, and a checked copy of one that came from a file or the cloud.
  // Wrong types fall back to empty, and the current level is kept inside 0..levels-1.
  const emptyProg = () => ({ done: [], streak: {}, cur: 0, topics: {}, certs: {}, log: [] });
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  function cleanProg(d, levels) {
    const p = Object.assign(emptyProg(), isObj(d) ? d : {});
    if (!Array.isArray(p.done)) p.done = [];
    p.log = Array.isArray(p.log) ? p.log.filter(isObj) : [];
    ['streak', 'topics', 'certs'].forEach(k => { if (!isObj(p[k])) p[k] = {}; });
    const max = Math.max(0, (levels | 0) - 1), cur = Math.trunc(Number(p.cur));
    p.cur = Number.isFinite(cur) ? Math.min(Math.max(cur, 0), max) : 0;
    return p;
  }

  const store = {
    get(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { v === null ? global.localStorage.removeItem(k) : global.localStorage.setItem(k, v); } catch (e) {} },
  };

  // Ejercicio "siempre distinto": vuelve a generar mientras salga uno de los últimos `n`
  // (si el generador tiene pocos posibles, se rinde a los `tries` intentos y acepta el último).
  // `recent` es la lista de claves ya vistas: la guarda quien llama, una por nivel.
  const keyOf = x => (x && typeof x === 'object') ? [x.q, x.big, x.answer].join('|') : String(x);
  function fresh(gen, recent, n = 8, tries = 40) {
    let x, k, i = 0;
    do { x = gen(); k = keyOf(x); } while (recent.includes(k) && ++i < tries);
    recent.push(k);
    if (recent.length > n) recent.splice(0, recent.length - n);
    return x;
  }

  global.CLUtil = { esc, isLocal, safeNext, store, fresh, today, netError, emptyProg, cleanProg };
})(window);
