#!/usr/bin/env node
// tools/simular-guardado.mjs — regresión de lo que la app guarda de cada entreno (v29).
//
// Uso (desde la raíz del repo):
//   node tools/simular-guardado.mjs              con el index.html del disco
//   node tools/simular-guardado.mjs --ref HEAD   con el de un commit (git show)
//   node tools/simular-guardado.mjs --csv <carpeta>   además escribe ahí un export de prueba, para el revisor del coach
//
// Carga la app en Node, guarda entrenos de prueba y revisa el tope del historial, que el ciclo se cierre solo y que, sin espacio en el
// teléfono, el entreno de hoy no se pierda. Con entrenos palomeados serie por serie (con las funciones de los botones) revisa lo que se
// guarda para el coach: datos de cada serie, plan, lo que faltó, horas, serie extra, dolor y el archivo que se exporta.
// Solo lectura (salvo con --csv), sin red, sin dependencias (Node 18+). Sale con código 1 si algo no coincide.

import fs from 'node:fs';
import path from 'node:path';
import { cargarApp, leerArchivo, argRef } from './lib/app.mjs';

const html = leerArchivo('index.html', argRef());
const DIA = 86400000;

const conteo = { ok: 0, error: 0 };
function verdad(txt, cond, detalle = '') {
  if (cond) { conteo.ok++; console.log('✅ ' + txt); } else { conteo.error++; console.log('❌ ' + txt + (detalle !== '' ? ` — ${detalle}` : '')); }
}
const igual = (txt, real, esperado) => verdad(`${txt}: ${JSON.stringify(real)}`, JSON.stringify(real) === JSON.stringify(esperado), `esperaba ${JSON.stringify(esperado)}`);

function nuevaApp(perfil = 'braulio', storage = {}) {
  const { q, storage: almacen } = cargarApp({ html, perfil, storage });
  // Un entreno completo del día que toca, guardado hace `haceDias` días.
  q(`globalThis.__sesion = (dia, haceDias) => { S.dayId = dia; S.logged = {};
      day().exercises.forEach((ex) => { const r = getResolvedRefForSlot(ex), v = getActiveVariant(ex), tb = isTimeBased(ex);
        S.logged[ex.id] = Array.from({ length: _totalSetsFor(ex) }, () => ({ weight: tb ? 0 : 40, reps: 12, vol: tb ? 0 : 480, exRef: r ? r.ref : null, variant: v ? v.variant.id : null, kind: null })); });
      _persistWorkoutToHistory({ endTs: Date.now() - haceDias * ${DIA} }); S.logged = {}; };`);
  return { q, almacen };
}

let n = 0;
function escenario(nombre, fn) {
  console.log(`\n── ${++n}. ${nombre}`);
  try { fn(); } catch (e) { conteo.error++; console.log('❌ el escenario tronó: ' + (e && e.message)); }
}

escenario('El historial guarda 200 entrenos, los más nuevos', () => {
  const a = nuevaApp();
  a.q('(() => { for (let i = 210; i > 0; i--) __sesion(1 + (i % 6), i); })()');
  igual('después de 210 entrenos', a.q('history.length'), 200);
  igual('el más nuevo y el más viejo, en días', a.q(`[history[0], history[199]].map(h => Math.round((Date.now() - h.id) / ${DIA}))`), [1, 200]);
  igual('lo guardado en el teléfono', JSON.parse(a.almacen.getItem('b5-braulio-hist')).length, 200);
  verdad('200 entrenos caben de sobra (menos de un millón de letras)', a.almacen.getItem('b5-braulio-hist').length < 1e6, a.almacen.getItem('b5-braulio-hist').length);
});

escenario('El ciclo se cierra solo a los 42 entrenos', () => {
  const inicio = new Date(Date.now() - 60 * DIA).toISOString();
  const a = nuevaApp('braulio', { 'b5-braulio-cycle-start': inicio });
  a.q('(() => { for (let i = 41; i > 0; i--) __sesion(1 + (i % 6), i); })()');
  igual('con 41: semana 7 y sigue abierto', a.q('[getCurrentWeek(), isCycleExpired()]'), [7, false]);
  a.q('__sesion(6, 0)');
  igual('con 42: terminado', a.q('[history.length, isCycleExpired()]'), [42, true]);
});

escenario('Sin espacio en el teléfono no se pierde el entreno de hoy', () => {
  const a = nuevaApp();
  a.q('(() => { for (let i = 120; i > 0; i--) __sesion(1 + (i % 6), i); })()');
  const tope = a.almacen.getItem('b5-braulio-hist').length - 40000, poner = a.almacen.setItem.bind(a.almacen); // caben unos 100
  a.almacen.setItem = (k, v) => { if (String(v).length > tope) throw new Error('QuotaExceededError'); poner(k, v); };
  a.q('(globalThis.__aviso = 0, showConfirm = (i, t) => { __aviso = t; }, __sesion(2, 0))');
  const guardado = JSON.parse(a.almacen.getItem('b5-braulio-hist'));
  verdad('el de hoy quedó guardado', Date.now() - guardado[0].id < 60000 && guardado[0].dayId === 2);
  verdad('salieron solo los más viejos, de 10 en 10', guardado.length < 121 && guardado.length >= 40 && (121 - guardado.length) % 10 === 0, guardado.length);
  igual('y avisa', a.q('__aviso'), 'Ya no cabe todo tu historial');
});

// ─── Lo que se guarda para el coach (v29) ────────────────────────────────────

const MIN = 60000;
// App con reloj de mentira (__reloj) y un entreno que se palomea con las funciones de los botones. Los campos se leen del HTML que pintó la app.
function appEntreno(perfil = 'braulio', storage = {}, ahora = new Date(2026, 11, 30, 7, 0).getTime()) {
  const { q, storage: almacen } = cargarApp({ html, perfil, storage });
  q(`globalThis.__reloj = ${ahora}; { const D0 = Date; globalThis.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(__reloj); } static now() { return __reloj; } }; }
    globalThis.__pasa = (min) => { __reloj += min * ${MIN}; };
    globalThis.__empezar = (dia, prisa = false) => { openDay(dia); elegirPrisa(prisa); startWorkout(); __pasa(10); S.wuStep = 99; wuAdvance(); };
    globalThis.__ir = (id) => { S.exIdx = day().exercises.findIndex((e) => e.id === id); renderWorkout(); };
    // Deja los campos de una fila como los pintó la app; w y r, si se escribió encima.
    globalThis.__campos = (pref, suf, w, r) => { const filas = document.getElementById('wo-set-rows').innerHTML + document.getElementById('wo-table-wrap').innerHTML;
      for (const [campo, nuevo] of [['w', w], ['r', r]]) { const id = pref + '-' + campo + '-' + suf, tag = (filas.match(new RegExp('<input[^>]*id="' + id + '"[^>]*>')) || [''])[0], v = (tag.match(/ value="([^"]*)"/) || ['', ''])[1];
        const el = document.getElementById(id); el.defaultValue = v; el.value = nuevo === undefined ? v : String(nuevo); } return filas; };
    globalThis.__par = (id) => { const d = day(), ex = d.exercises.find((e) => e.id === id), p = _parDe(ex, d); return { ex, p, pref: !p ? 'st' : p.lider ? 'ssa' : 'ssb' }; };
    // Una serie: su ✓ o, si es de tiempo, su timer ya vencido al volver a pintar.
    globalThis.__serie = (id, w, r) => { const { ex, p, pref } = __par(id), i = (S.logged[id] || []).length; __pasa(1.5);
      if (isTimeBased(ex)) { _tbSave(p ? 'ss' : 'wo', id, i, { targetSecs: 40, started: true, endTs: __reloj - 20000 }); renderWorkout(); return; }
      __campos(pref, i, w, r); _toggleLock = false; if (p) toggleSetSS(id, i, pref); else toggleSet(i); };
    globalThis.__quitar = (id, i) => { const { p, pref } = __par(id); _toggleLock = false; if (p) toggleSetSS(id, i, pref); else toggleSet(i); };
    globalThis.__extra = (id, w, r) => { __pasa(1.5); const { pref } = __par(id); __campos(pref, 'x', w, r); _toggleLock = false; toggleExtra(id, 0, pref); };
    // Los n primeros bloques del día (ejercicio solo o par), completos. La primera serie trae 40 kg y 13 reps escritos.
    globalThis.__bloques = (n = 99, extra = []) => { const d = day(); let k = 0;
      for (const e of d.exercises) { if (_isSupersetReceiver(e, d) || k++ >= n) continue; __ir(e.id); const p = _parDe(e, d), ids = p ? [e.id, p.otro.id] : [e.id];
        for (let i = 0; i < 12; i++) ids.forEach((id) => { const x = d.exercises.find((y) => y.id === id), hechas = (S.logged[id] || []).length; if (hechas < _totalSetsFor(x)) __serie(id, hechas ? undefined : 40, hechas ? undefined : 13); });
        ids.filter((id) => extra.includes(id)).forEach((id) => __extra(id)); } };
    globalThis.__fin = () => { __pasa(2); startCooldown(); __pasa(6); finishWorkout(); };
    globalThis.__dias = (n) => { __reloj += n * ${DIA}; };`);
  const j = (expr) => { const t = q(`JSON.stringify(${expr})`); return t === undefined ? undefined : JSON.parse(t); };
  return { q, j, almacen };
}
const series = (e) => [...e.exDetail.flatMap((x) => x.sets), ...e.exDetail.flatMap((x) => x.extra || [])];
const leerCsv = (a) => { const [cab, ...filas] = a.q('_csvExport(history)').slice(1).split('\r\n').map((l) => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^",]*))/g)].map((m) => (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2])));
  return filas.map((f) => Object.fromEntries(cab.map((c, i) => [c, f[i]]))); };

escenario('Entreno completo: cada serie, el plan y las horas', () => {
  const a = appEntreno(); a.q('(__empezar(5), __bloques(99, ["5-6"]), __fin())');
  const e = a.j('history[0]'), ss = series(e);
  igual('ejercicios guardados y lo que faltó', [e.exDetail.length, e.falto], [8, undefined]);
  verdad('toda serie lleva ejercicio, equipo y hora dentro del entreno', ss.every((s) => s.ref && s.variant !== undefined && s.t >= e.ini && s.t <= e.id), JSON.stringify(ss.find((s) => !s.ref || !s.t)));
  verdad('las horas van en orden dentro de cada ejercicio', e.exDetail.every((x) => x.sets.every((s, i) => !i || s.t > x.sets[i - 1].t)));
  const plancha = e.exDetail.find((x) => x.slotId === '5-9');
  verdad('la plancha lateral dice que es de tiempo y de qué lado, sin valores iniciales', plancha.sets.every((s, i) => s.kind === 'time' && s.side === (i % 2 ? 'I' : 'D') && !('w0' in s)), JSON.stringify(plancha.sets[0]));
  igual('plan de la plancha', [plancha.plan.n, plancha.plan.sug, 'de' in plancha.plan], [plancha.sets.length, null, false]);
  const rem = e.exDetail.find((x) => x.slotId === '5-1');
  igual('primera serie, escrita encima: hecho e inicial', [rem.sets[0].w, rem.sets[0].r, rem.sets[0].w0], [40, 13, null]);
  verdad('las siguientes, como venían', rem.sets.slice(1).every((s) => s.w === s.w0 && s.r === s.r0), JSON.stringify(rem.sets[1]));
  verdad('todos llevan su plan: series, reps y descanso', e.exDetail.every((x) => x.plan.n === x.sets.length && x.plan.reps && x.plan.desc >= 0));
  igual('versión y horas', [e.ver, e.iniP - e.ini, e.id - e.finP], [a.q('APP_BUILD.version'), 10 * MIN, 6 * MIN]);
  igual('minutos: solo los de pesas, como antes', e.elapsed, Math.floor((e.finP - e.iniP) / MIN));
});

escenario('Con prisa: falto solo trae lo indispensable, y las pesas terminan al guardar', () => {
  const a = appEntreno(); a.q('(__empezar(5, true), __bloques(1), S.exIdx)');
  a.q('__guardar = null'); // el diálogo se contesta con su función
  a.q('(showConfirm = (i, t, b, ok, cb) => { __guardar = cb; }, __pasa(2), confirmCancel(), __guardar())');
  const e = a.j('history[0]');
  igual('parcial con prisa, sin hora de salida', [e.partial, e.prisa, e.finP], [true, true, null]);
  igual('lo que faltó, en el orden del día', e.falto.map((x) => x.slotId), ['5-3', '5-10', '5-6', '5-11']);
  igual('la marca de extra viaja en su plan', e.falto.map((x) => x.plan.extra || ''), ['', '', 'D', 'D']);
  a.q('(__dias(1), __empezar(5, true), __bloques(), __pasa(3), confirmCancel(), __guardar())');
  const c = a.j('history[0]');
  igual('todo hecho y «Guardar y salir»: completo, y las pesas terminaron al guardar', [!!c.partial, c.finP === c.id, c.falto], [false, true, undefined]);
});

escenario('Día con cardio: las pesas terminan antes del cardio', () => {
  const a = appEntreno(); a.q('(__empezar(2), __bloques(), __pasa(1), selectCardio("LISS"), globalThis.__sale = __reloj, __pasa(25), startCooldown(), __pasa(5), finishWorkout())');
  igual('salida del último ejercicio, contra el final', [a.q('history[0].finP - __sale'), a.q('history[0].id - history[0].finP')], [0, 30 * MIN]);
});

escenario('Timer vencido con la app cerrada', () => {
  const a = appEntreno(); a.q('(__empezar(5), __bloques(5), __ir("5-5"))');
  a.q('(__serie("5-5"), globalThis.__vence = __reloj + 40000, _tbSave("ss", "5-9", 0, { targetSecs: 40, started: true, endTs: __vence }), __pasa(12), renderWorkout())');
  igual('la serie lleva la hora en que venció', a.q('S.logged["5-9"][0].t - __vence'), 0);
});

escenario('Serie extra del derecho', () => {
  const a = appEntreno(); a.q('(__empezar(5), __ir("5-6"))');
  a.q('(() => { for (let i = 0; i < _totalSetsFor(day().exercises.find((e) => e.id === "5-6")); i++) { __serie("5-6", 12, 10); if (i < 2) __serie("5-11", 8, 11); } })()');
  verdad('con el par a medias no sale', !/Extra, lado/.test(a.q('__campos("ssa", "x")')));
  a.q('__serie("5-11", 8, 11)');
  const filas = a.q('__campos("ssa", "x")');
  igual('con el par completo salen las dos, y toca la de 5-6', [filas.match(/Extra, lado derecho/g).length, /active" id="ssa-row-x"/.test(filas), /active" id="ssb-row-x"/.test(filas)], [2, true, false]);
  igual('trae lo de la última serie normal', a.q('[document.getElementById("ssa-w-x").value, document.getElementById("ssa-r-x").value].join()'), '12,10');
  igual('el descanso lo anuncia', a.q('_restTextos("5-11").sigue'), 'Sigue la serie extra, lado derecho');
  const antes = a.j('[S.logged, S.workingWeights, pbs, S.prHoy, _workoutProgress(S.logged, 5)]');
  a.q('__extra("5-6")');
  igual('descansa entre los dos lo de siempre', a.q('Math.round((S.restEndTs - __reloj) / 1000)'), a.q('getSupersetConfig(day().exercises.find((e) => e.id === "5-6")).internal'));
  a.q('__extra("5-11", 8, 9)');
  igual('y después de la segunda, el descanso del par', a.q('Math.round((S.restEndTs - __reloj) / 1000)'), a.q('getSupersetConfig(day().exercises.find((e) => e.id === "5-6")).between'));
  igual('no cambia series, pesos, récords ni avance', JSON.stringify(a.j('[S.logged, S.workingWeights, pbs, S.prHoy, _workoutProgress(S.logged, 5)]')) === JSON.stringify(antes), true);
  igual('la segunda guarda lo escrito, lo inicial y el lado', a.j('(({ weight, reps, w0, r0, side }) => [weight, reps, w0, r0, side])(S.extra["5-11"][0])'), [8, 9, 8, 11, 'D']);
  a.q('(_toggleLock = false, toggleExtra("5-6", 0, "ssa"))');
  igual('tocarla otra vez la quita', a.j('Object.keys(S.extra)'), ['5-11']);
  a.q('(__extra("5-6"), __quitar("5-6", 2))');
  igual('desmarcar una normal borra la de ese ejercicio', a.j('Object.keys(S.extra)'), ['5-11']);
});

escenario('La extra se guarda aparte y se puede saltar', () => {
  const a = appEntreno(); a.q('(__empezar(5), __bloques(99, ["5-6"]), __fin())');
  const e = a.j('history[0]'), x = (id) => e.exDetail.find((y) => y.slotId === id);
  igual('hecha: en extra, no en sets', [x('5-6').extra.length, x('5-6').extra[0].side, x('5-6').sets.length], [1, 'D', x('5-6').plan.n]);
  igual('saltada: sin extra, y el plan dice que tocaba', [x('5-11').extra, x('5-11').plan.extra], [undefined, 'D']);
  a.q('showWorkoutDetail(0)');
  const filas = leerCsv(a);
  igual('en el archivo', filas.filter((f) => f.lado === 'D' && ['extra', 'no hecho'].includes(f.tipo)).map((f) => [f.slot, f.Serie, f.tipo, f.Kg === '']), [['5-6', '4', 'extra', false], ['5-11', '0', 'no hecho', true]]);
  const b = appEntreno(); b.q('(__empezar(5), __bloques(), __fin())');
  igual('el volumen es el mismo con y sin ella', e.totalVol, b.j('history[0].totalVol'));
});

escenario('La extra no cambia el peso que sigue', () => {
  const pesos = (extra) => { const a = appEntreno(); const ids = ['1-7', '2-10', '4-7', '5-6', '5-11'];
    a.q(`[1, 2, 4, 5].forEach((dia) => { __dias(1); __empezar(dia); __bloques(99, ${JSON.stringify(extra)}); __fin(); })`);
    const hechas = a.q('history.flatMap((h) => h.exDetail).filter((x) => x.extra).length');
    return [hechas, a.j(`${JSON.stringify(ids)}.map((id) => [id, getSuggestedWeight(id), _prefillKgFor(id), exHistory[id], pbs[id], _savedRecs[id]].map((x) => (x && x.date ? { ...x, date: 0 } : x)))`)]; };
  const con = pesos(['1-7', '2-10', '4-7', '5-6', '5-11']), sin = pesos([]);
  igual('extras hechas', [con[0], sin[0]], [5, 0]);
  verdad('sugerido, prellenado, «Anterior», récord y recomendación salen iguales', JSON.stringify(con[1]) === JSON.stringify(sin[1]), JSON.stringify([con[1], sin[1]]));
});

escenario('Retomar con la app cerrada a medio entreno', () => {
  const a = appEntreno(); a.q('(__empezar(1), __bloques(3, ["1-7"]))');
  const antes = a.j('[S.plan, S.extra, S.logged]');
  const b = appEntreno('braulio', a.almacen.volcar(), a.q('__reloj') + 10 * MIN);
  b.q('(globalThis.__si = null, showConfirm = (i, t, x, ok, cb) => { __si = cb; }, checkPendingSession(), __si())');
  igual('vuelven el plan, la extra y las series', JSON.stringify(b.j('[S.plan, S.extra, S.logged]')) === JSON.stringify(antes), true);
  b.q('(__bloques(), __fin())');
  igual('y se guarda completo, con su extra', [!!b.q('history[0].partial'), b.q('history[0].exDetail.find((x) => x.slotId === "1-7").extra.length')], [false, 1]);
  b.q('__empezar(2)');
  igual('el siguiente entreno empieza limpio', b.j('[S.plan, S.extra, S.finPesas]'), [{}, {}, null]);
});

escenario('Parcial viejo que se guarda al abrir la app', () => {
  const a = appEntreno(); a.q('(__empezar(1), __bloques(2))');
  const b = appEntreno('braulio', a.almacen.volcar(), a.q('__reloj') + 5 * 60 * MIN);
  b.q('(globalThis.__si = null, showConfirm = (i, t, x, ok, cb) => { __si = cb; }, checkPendingSession(), __si())');
  igual('parcial, con lo que faltó y la pregunta en la hoja', [b.q('history[0].partial'), b.q('history[0].falto.length > 0'), b.q('_dolor.hoja'), b.q('document.getElementById("dolor-hoja").style.display')], [true, true, true, 'flex']);
  b.q('_responderDolor(false)');
  igual('«Nada» se guarda y la cierra', [b.j('history[0].dolor'), b.q('_dolor'), b.q('document.getElementById("dolor-hoja").style.display')], [{}, null, 'none']);
});

escenario('¿Te dolió algo?', () => {
  const a = appEntreno(); a.q('(__empezar(5), __bloques(), __fin())');
  igual('sin contestar: no hay dato y «Volver al inicio» espera', [a.q('"dolor" in history[0]'), a.q('document.getElementById("done-volver").disabled')], [false, true]);
  a.q('goHome()'); igual('goHome regresa a la pregunta', a.q('_dolor.paso'), 'pregunta');
  a.q('(_responderDolor(true), _elegirDolor("ej", "5-6"), _elegirDolor("num", "3"), _elegirDolor("zona", "2"))');
  igual('codo pide el lado', [a.q('_dolorCompleto(_dolor)'), (a.q('_guardarDolor()'), a.q('"dolor" in history[0]'))], [false, false]);
  a.q('(_elegirDolor("lado", "D"), _guardarDolor())');
  igual('un ejercicio', a.j('history[0].dolor'), { '5-6': [3, 'codo derecho'] });
  a.q('(_pasoDolor("detalle"), _elegirDolor("ej", "5-1"), _elegirDolor("ej", "5-3"), _elegirDolor("num", "5"), _elegirDolor("zona", "5"), _guardarDolor())');
  a.q('(_pasoDolor("detalle"), _elegirDolor("ej", "5-3"), _elegirDolor("num", "2"), _elegirDolor("zona", "3"), _elegirDolor("lado", "I"), _guardarDolor())');
  igual('en tres; si se repite, manda lo último', a.j('history[0].dolor'), { '5-6': [3, 'codo derecho'], '5-1': [5, 'espalda baja'], '5-3': [2, 'muñeca izquierda'] });
  igual('queda en el teléfono', JSON.parse(a.almacen.getItem('b5-braulio-hist'))[0].dolor['5-1'], [5, 'espalda baja']);
  a.q('goHome()'); igual('ya deja volver', a.q('_dolor'), null);
  const j = appEntreno('jimena'); j.q('(__empezar(1), __bloques(), __fin())');
  igual('a Jimena también se le pregunta, y sus lados se guardan', [j.q('_dolor.paso'), j.q('document.getElementById("done-volver").disabled'), j.j('history[0].exDetail.find((x) => x.slotId === "1-3").sets.map((s) => s.side).join("")')], ['pregunta', true, 'DIDIDI']);
  j.q('_responderDolor(false)');
  igual('«Nada» se guarda y la deja volver', [j.j('history[0].dolor'), j.q('document.getElementById("done-volver").disabled')], [{}, false]);
});

// Export de prueba: cinco entrenos nuevos con todos los casos y uno de antes de v29.
function appCsv() {
  const t = new Date(2026, 11, 20, 8, 0).getTime();
  const viejo = { id: t, label: 'Día 3 — Piernas A', dayId: 3, dayName: 'Piernas A', date: '20 dic 2026, 8:00 a.m.', elapsed: 74, volume: 480, phase: 'acc', week: 1, phaseManual: false,
    exDetail: [{ slotId: '3-1', name: 'Hack Squat', sets: [{ w: 60, r: 8, kind: null, ref: 'hack-squat', variant: 'maquina-hack' }] }, { slotId: '3-8', name: 'Plancha Frontal', sets: [{ w: 0, r: 60, kind: null, ref: null, variant: null }] }] };
  const a = appEntreno('braulio', { 'b5-braulio-hist': JSON.stringify([viejo]) }, new Date(2026, 11, 24, 7, 0).getTime());
  a.q('(globalThis.__si = null, showConfirm = (i, t, x, ok, cb) => { __si = cb; })');
  a.q('(__empezar(5), __bloques(99, ["5-6"]), __fin(), _responderDolor(true), _elegirDolor("ej", "5-6"), _elegirDolor("num", "3"), _elegirDolor("zona", "2"), _elegirDolor("lado", "D"), _guardarDolor(), goHome())');
  a.q('(__dias(1), __empezar(1, true), __bloques(99, ["1-7"]), __fin(), _responderDolor(false), goHome())');
  a.q('(__dias(1), __empezar(2), __bloques(), selectCardio("LISS"), __pasa(25), startCooldown(), __pasa(5), finishWorkout(), _responderDolor(false), goHome())');
  a.q('(__dias(1), __empezar(4), __bloques(2), __pasa(1), confirmCancel(), __si(), _responderDolor(false))');
  a.q('(__dias(1), __empezar(3), __bloques(), __fin())');
  return a;
}
escenario('El archivo que se exporta', () => {
  const a = appCsv(), txt = a.q('_csvExport(history)'), filas = leerCsv(a);
  igual('empieza con BOM y trae 34 columnas en todas las filas', [txt.charCodeAt(0), [...new Set(filas.map((f) => Object.values(f).filter((v) => v !== undefined).length))]], [0xfeff, [34]]);
  igual('nombre con la fecha local, también de noche', a.q('(__reloj = new Date(2026, 11, 30, 23, 30).getTime(), _nombreExport())'), '2026-12-30_gym_braulio_export.csv');
  const viejas = filas.filter((f) => !f.version), nuevas = filas.filter((f) => f.version);
  igual('entreno viejo: su tipo sale, lo nuevo va vacío', [viejas.map((f) => f.tipo), viejas.some((f) => ['inicio', 'fin_pesas', 'series_plan', 'reps_meta', 'hora', 'kg_inicial', 'dolor'].some((c) => f[c]))], [['normal', 'tiempo'], false]);
  igual('dolor: su número solo en ese ejercicio y 0 en los demás de ese día', [...new Set(nuevas.filter((f) => f.slot.startsWith('5-') && f['Día'] === 'Jalón B').map((f) => `${f.slot === '5-6' ? 'ese' : 'otro'} ${f.dolor} ${f.dolor_zona}`))].sort(), ['ese 3 codo derecho', 'otro 0 ']);
  igual('sin contestar, vacío', [...new Set(nuevas.filter((f) => f.slot.startsWith('3-')).map((f) => f.dolor))], ['']);
  verdad('lo que no se hizo: Serie 0, sin peso ni reps', nuevas.filter((f) => f.tipo === 'no hecho').every((f) => f.Serie === '0' && !f.Kg && !f.Reps && !f.hora));
  verdad('los parciales no dicen cuándo terminaron las pesas; los completos sí', nuevas.every((f) => (f.estado === 'parcial') === !f.fin_pesas));
  const iCsv = process.argv.indexOf('--csv');
  if (iCsv > 0) {
    const carpeta = process.argv[iCsv + 1], ruta = path.join(carpeta, a.q('_nombreExport()'));
    fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(ruta, txt); console.log(`   ${filas.length} filas en ${ruta}`);
  }
});

console.log(conteo.error ? `\nRESULTADO: FALLA (${conteo.error} errores)` : `\nRESULTADO: OK (${conteo.ok} chequeos, ${n} escenarios)`);
process.exitCode = conteo.error ? 1 : 0;
