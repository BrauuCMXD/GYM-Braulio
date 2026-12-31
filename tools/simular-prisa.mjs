#!/usr/bin/env node
// tools/simular-prisa.mjs — regresión de «Voy con prisa» (v29).
//
// Uso (desde la raíz del repo):
//   node tools/simular-prisa.mjs              con el index.html del disco
//   node tools/simular-prisa.mjs --ref HEAD   con el de un commit (git show)
//
// Carga la app en Node, siembra registros y revisa la versión corta de cada día, lo que se guarda al terminar, que lo
// que no se hizo conserve su peso y su récord, y que al apagarla regresen todos. La lista de indispensables cambia con
// cada plan del coach: si la cambias en DAYS, actualiza LISTA en el mismo cambio.
// Solo lectura, sin red, sin dependencias (Node 18+). Sale con código 1 si algo no coincide.

import { cargarApp, leerArchivo, argRef } from './lib/app.mjs';

const html = leerArchivo('index.html', argRef());

// Indispensables de Braulio por día, en el orden en que salen.
const LISTA = {
  1: '1-1 1-2 2-8 1-7 1-6', 2: '2-1 2-2 2-11 2-5 2-10', 3: '3-1 3-6 3-3 3-5 3-7',
  4: '4-2 4-3 4-5 4-7', 5: '5-1 5-3 5-10 5-6 5-11', 6: '6-10 6-7 6-11 6-3',
};

// Los de Jimena. El Día 5 es descanso.
const LISTA_JIMENA = {
  1: '1-6 1-1 1-4 1-5', 2: '2-1 2-2 2-3 2-7', 3: '3-6 3-2 3-7 3-8',
  4: '4-2 4-5 4-4', 6: '6-1 6-3 6-4 6-5',
};
const conteo = { ok: 0, error: 0 };
function verdad(txt, cond, detalle = '') {
  if (cond) { conteo.ok++; console.log('✅ ' + txt); } else { conteo.error++; console.log('❌ ' + txt + (detalle !== '' ? ` — ${detalle}` : '')); }
}
const igual = (txt, real, esperado) => verdad(`${txt}: ${JSON.stringify(real)}`, JSON.stringify(real) === JSON.stringify(esperado), `esperaba ${JSON.stringify(esperado)}`);

function nuevaApp(perfil = 'braulio', storage = {}) {
  const { q, storage: almacen } = cargarApp({ html, perfil, storage });
  // Atajos dentro de la app: marcar todas las series de un ejercicio y sembrar una sesión completa de un día.
  q(`globalThis.__hacer = (id, kg, reps, n) => { const ex = _slotEntryFromExId(id, 'workout'), r = getResolvedRefForSlot(ex), v = getActiveVariant(ex), tb = isTimeBased(ex);
      S.logged[id] = Array.from({ length: n || _totalSetsFor(ex) }, () => ({ weight: tb ? 0 : kg, reps, vol: tb ? 0 : kg * reps, exRef: r ? r.ref : null, variant: v ? v.variant.id : null, kind: null })); };
    globalThis.__sesion = (dia, kg, haceDias) => { S.dayId = dia; S.prisa = false; S.orden = null; S.logged = {}; day().exercises.forEach((ex, i) => __hacer(ex.id, kg + i * 5, 14));
      Object.keys(S.logged).forEach(id => { const s = S.logged[id][0]; if (s.weight > 0) { pbs[id] = { weight: s.weight, reps: s.reps, name: id }; S.workingWeights[id] = s.weight; } });
      _persistWorkoutToHistory({ endTs: Date.now() - haceDias * 86400000 }); S.logged = {}; };
    globalThis.__abrir = (dia, prisa) => { openDay(dia); if (prisa) elegirPrisa(true); startWorkout(); while (S.phase !== 'workout') wuAdvance(); }`);
  return { q, almacen, ids: (expr = 'day()') => q(`${expr}.exercises.map(x => x.id).join(' ')`), actual: () => q('curEx().id') };
}

let n = 0;
function escenario(nombre, fn) {
  console.log(`\n── ${++n}. ${nombre}`);
  try { fn(); } catch (e) { conteo.error++; console.log('❌ el escenario tronó: ' + (e && e.message)); }
}

escenario('Qué ejercicios quedan', () => {
  const a = nuevaApp();
  for (const d in LISTA) { a.q(`openDay(${d})`); const completo = a.ids(); a.q('elegirPrisa(true)'); igual(`día ${d}`, a.ids(), LISTA[d]); a.q('elegirPrisa(false)'); verdad(`día ${d}: al regresar a «Completo» están todos`, a.ids() === completo); }
  verdad('cada día abre completo aunque el anterior quedara con prisa', a.q('(openDay(1), elegirPrisa(true), openDay(2), S.prisa)') === false);
  const j = nuevaApp('jimena');
  for (const d in LISTA_JIMENA) { j.q(`(openDay(${d}), elegirPrisa(true))`); igual(`Jimena, día ${d}`, j.ids(), LISTA_JIMENA[d]); j.q('elegirPrisa(false)'); }
  verdad('Jimena, día 5: es descanso y no se ofrece', j.q('(openDay(5), _diaCompleto().exercises.length === 0 && !_hayPrisa(_diaCompleto()))'));
  verdad('un día sin marcas no se ofrece y queda igual', j.q('(DAYS.find((x) => x.id === 1).exercises.forEach((e) => delete e.indispensable), openDay(1), !_hayPrisa(_diaCompleto()) && _diaCorto(_diaCompleto()) === _diaCompleto())'));
});

escenario('Un par con uno solo va como ejercicio normal, con su descanso', () => {
  const a = nuevaApp();
  // Los tres pares que parte la lista del ciclo 3: 1-3↔1-7, 1-5↔1-6 y 3-2↔3-7. Queda el receptor.
  for (const [dia, id] of [[1, '1-7'], [1, '1-6'], [3, '3-7']]) {
    a.q(`(__abrir(${dia}, true), S.exIdx = day().exercises.findIndex(x => x.id === '${id}'), renderWorkout())`);
    igual(`${id} sin su líder: ¿tiene par?, segundos de descanso`, a.q('[getSupersetPartner(curEx(), day()), _descansoSecs(curEx(), _parDe(curEx(), day()))]'), [null, 60]);
  }
  igual('1-2↔2-8, los dos en la lista, siguen en par', a.q('(__abrir(1, true), S.exIdx = 1, (getSupersetPartner(curEx(), day()) || {}).id)'), '2-8');
  const l = nuevaApp(); // ninguna lista de hoy deja solo al líder: se fuerza
  l.q(`DAYS[0].exercises.forEach(x => { x.indispensable = x.id === '1-5'; }); DAYS[2].exercises.forEach(x => { x.indispensable = x.id === '3-8'; })`);
  igual('1-5 (superset) sin su receptor: descanso entre rondas', l.q('(openDay(1), elegirPrisa(true), [getSupersetConfig(curEx()), curEx().rest])'), [null, 60]);
  igual('3-8 (biserie) sin su receptor: descanso entre rondas', l.q('(openDay(3), elegirPrisa(true), [getSupersetConfig(curEx()), curEx().rest])'), [null, 45]);
  igual('los datos no cambian', l.q(`[DAYS[0].exercises.find(x => x.id === '1-5').rest, DAYS[2].exercises.find(x => x.id === '3-8').rest]`), [15, 0]);
});

escenario('Al terminar: «Con prisa», no «Parcial»', () => {
  const a = nuevaApp(); const terminar = ids => ids.split(' ').forEach((id) => a.q(`__hacer('${id}', 40, 12)`));
  a.q('__abrir(4, true)'); terminar(LISTA[4]); a.q('(startCooldown(), finishWorkout())');
  igual('hasta el final', a.q('[history[0].dayId, history[0].prisa, history[0].partial]'), [4, true, null].map((x) => x ?? undefined));
  verdad('Historial dice «Con prisa»', /Con prisa/.test(a.q('_partialChipHtml(history[0])')));
  a.q('(goHome(), history[0].id -= 86400000, renderHome())');
  verdad('mañana sigue el día 5', /openDay\(5\)/.test(a.q(`document.getElementById('today-banner').innerHTML`)));
  a.q('__abrir(4, true)'); terminar(LISTA[4]); a.q('(startCooldown(), confirmCancel(), confirmOK())');
  igual('con todo hecho, guardar y salir en el enfriamiento', a.q('[history[0].prisa, history[0].partial, history[0].completionPct]'), [true, undefined, undefined]);
  a.q('__abrir(4, true)'); terminar('4-2 4-3'); a.q('(confirmCancel(), confirmOK())');
  igual('a medias sí es parcial, con el % de la versión corta', a.q('[history[0].prisa, history[0].partial, history[0].completionPct]'), [true, true, 54]);
  verdad('y así lo dice', /Parcial · 54/.test(a.q('_partialChipHtml(history[0])')));
  a.q('__abrir(4, false)'); a.ids().split(' ').forEach((id) => a.q(`__hacer('${id}', 40, 12)`)); a.q('(startCooldown(), finishWorkout(), goHome())');
  igual('un día completo no lleva la marca', a.q('[history[0].prisa, history[0].partial]'), [undefined, undefined]);
});

escenario('Lo que no se hizo conserva su peso, su «Anterior» y su récord', () => {
  const a = nuevaApp(); a.q('(__sesion(1, 30, 5), __sesion(4, 40, 3))');
  const foto = (id) => a.q(`(S.dayId = 4, S.prisa = false, S.orden = null, JSON.stringify([getSuggestedWeight('${id}'), _prefillKgFor('${id}', [], null, null), getSiblingHistory('${id}'), pbs['${id}'], _referenceWeightFor('${id}')]))`);
  const fuera = ['4-1', '5-7', '4-8', '4-6'], antes = fuera.map(foto);
  a.q('__abrir(4, true)'); LISTA[4].split(' ').forEach((id) => a.q(`__hacer('${id}', 60, 15)`)); a.q('(startCooldown(), finishWorkout(), goHome())');
  fuera.forEach((id, i) => verdad(`${id} queda igual`, foto(id) === antes[i], `${antes[i]} → ${foto(id)}`));
  // Con otro equipo elegido en 4-1 (sin registros propios), el peso del Remo ligero solo sale bien si se encuentra el slot.
  a.q(`_setEquipmentForSlot('4-1', EX_CATALOG[DAYS[3].exercises.find(x => x.id === '4-1')._ref].variants.find(v => v.tracking === 'separate').id)`);
  const completo = a.q(`(S.dayId = 4, S.prisa = false, getActKg('4-1', 20))`);
  igual('el Remo ligero del calentamiento lee 4-1 aunque hoy no vaya', a.q(`(S.prisa = true, getActKg('4-1', 20))`), completo);
});

escenario('Apagarlo a medio entreno', () => {
  const caso = (txt, dia, hechas, actual, orden, sigue) => {
    const a = nuevaApp(); a.q(`__abrir(${dia}, true)`); hechas.forEach(([id, series]) => a.q(`__hacer('${id}', 40, 12, ${series || 0})`));
    if (actual) a.q(`(S.exIdx = day().exercises.findIndex(x => x.id === '${actual}'), renderWorkout())`); else a.q('startCooldown()');
    const antes = a.q('JSON.stringify(S.logged)'); a.q('(quitarPrisa(), confirmOK())');
    igual(`${txt}: orden`, a.ids(), orden); igual(`${txt}: en pantalla`, a.actual(), sigue[0]);
    verdad(`${txt}: lo registrado no cambia y ya no va con prisa`, a.q('JSON.stringify(S.logged)') === antes && a.q('S.prisa') === false);
    // «Siguiente» hasta el final: tiene que pasar por todo lo que falta, una sola vez, y acabar.
    const visto = []; for (let k = 0; k < 20 && a.q('S.phase') === 'workout'; k++) {
      const id = a.actual(); visto.push(id); const par = a.q('(getSupersetPartner(curEx(), day()) || {}).id');
      [id, par].filter(Boolean).forEach((x) => a.q(`(S.logged['${x}'] || []).length >= _totalSetsFor(_slotEntryFromExId('${x}', 'workout')) || __hacer('${x}', 40, 12)`));
      const i = a.q('S.exIdx'); a.q('(renderWorkout(), document.getElementById("wo-next-btn").dataset.blocked = "", _toggleLock = false, nextExercise())'); // el DOM de mentira no borra `blocked`
      if (a.q('S.phase') === 'workout' && a.q('S.exIdx') === i) break; // abrió las opciones de cardio
    }
    igual(`${txt}: «Siguiente» pasa por`, visto.join(' '), sigue.join(' '));
    verdad(`${txt}: no quedó nada pendiente`, a.q('day().exercises.every(x => (S.logged[x.id] || []).length >= _totalSetsFor(x))'));
    a.q('(S.phase === "cooldown" || startCooldown(), finishWorkout())');
    igual(`${txt}: se guarda como completo`, a.q('[history[0].prisa, history[0].partial]'), [undefined, undefined]);
  };
  caso('día 4, en el primero', 4, [['4-2', 1]], '4-2', '4-2 4-1 5-7 4-3 4-8 4-6 4-5 4-7', ['4-2', '4-1', '4-3', '4-8', '4-5']);
  caso('día 4, en el último par', 4, [['4-2'], ['4-3'], ['4-5', 1]], '4-5', '4-2 4-3 4-5 4-7 4-1 5-7 4-8 4-6', ['4-5', '4-1', '4-8']);
  caso('día 4, desde el enfriamiento', 4, LISTA[4].split(' ').map((id) => [id]), null, '4-2 4-3 4-5 4-7 4-1 5-7 4-8 4-6', ['4-1', '4-8']);
  caso('día 1, en 1-7 sin empezar: vuelve su par', 1, [['1-1'], ['1-2'], ['2-8']], '1-7', '1-1 1-2 2-8 1-3 1-7 1-4 2-9 1-5 1-6', ['1-3', '1-4', '1-5']);
  caso('día 1, a la mitad de 1-7: siguen por separado', 1, [['1-1'], ['1-2'], ['2-8'], ['1-7', 2]], '1-7', '1-1 1-2 2-8 1-7 1-3 1-4 2-9 1-5 1-6', ['1-7', '1-3', '1-4', '1-5']);
  caso('día 1, con 1-7 hecho y 1-6 a la mitad', 1, [['1-1'], ['1-2'], ['2-8'], ['1-7'], ['1-6', 1]], '1-6', '1-1 1-2 2-8 1-7 1-6 1-3 1-4 2-9 1-5', ['1-6', '1-3', '1-4', '1-5']);
  caso('día 2, en el par 2-2↔2-11', 2, [['2-1'], ['2-2', 1]], '2-2', '2-1 2-2 2-11 2-3 2-4 2-5 2-10', ['2-2', '2-3', '2-4', '2-5']);
  caso('día 3, a la mitad de 3-7', 3, [['3-1'], ['3-6'], ['3-3'], ['3-5'], ['3-7', 1]], '3-7', '3-1 3-6 3-3 3-5 3-7 3-2 3-4 3-8 3-9', ['3-7', '3-2', '3-4', '3-8']);
  caso('día 5, en el par 5-6↔5-11', 5, [['5-1'], ['5-3'], ['5-10'], ['5-6', 1]], '5-6', '5-1 5-3 5-10 5-6 5-11 5-4 5-5 5-9', ['5-6', '5-4', '5-5']);
  caso('día 6, en 6-11', 6, [['6-10'], ['6-7'], ['6-11', 1]], '6-11', '6-10 6-7 6-11 6-12 6-3 6-5 6-6', ['6-11', '6-12', '6-3', '6-5']);
  caso('día 6, desde el enfriamiento', 6, LISTA[6].split(' ').map((id) => [id]), null, '6-10 6-7 6-11 6-3 6-12 6-5 6-6', ['6-12', '6-5']);
  const s = nuevaApp(); s.q(`(__abrir(1, true), __hacer('1-6', 40, 12, 2), S.exIdx = 4, renderWorkout(), quitarPrisa(), confirmOK())`);
  igual('1-5, separado de 1-6 ya empezado: sin par y con el descanso entre rondas', s.q(`(e => [getSupersetConfig(e), e.rest])(day().exercises.find(x => x.id === '1-5'))`), [null, 60]);
  const w = nuevaApp(); const orden = w.q('(openDay(4), DAYS[3].exercises.map(x => x.id).join(" "))');
  w.q('(elegirPrisa(true), startWorkout(), quitarPrisa(), confirmOK())');
  verdad('en el calentamiento: el orden del día, sin moverte de paso', w.ids() === orden && w.q('S.phase') === 'warmup' && w.q('S.wuStep') === 0);
});

escenario('Cerrar la app a medias', () => {
  const a = nuevaApp(); a.q(`(__abrir(4, true), __hacer('4-2', 40, 12), S.exIdx = 1, renderWorkout())`);
  const b = nuevaApp('braulio', a.almacen.volcar()); b.q('confirmOK()'); // «Sí, continuar»
  igual('con prisa: sigue la versión corta', [b.q('S.prisa'), b.ids(), b.actual()], [true, LISTA[4], '4-3']);
  b.q('(quitarPrisa(), confirmOK())');
  const c = nuevaApp('braulio', b.almacen.volcar()); c.q('confirmOK()');
  igual('ya apagado: mismo orden y mismo ejercicio', [c.q('S.prisa'), c.ids(), c.actual()], [false, '4-2 4-3 4-1 5-7 4-8 4-6 4-5 4-7', '4-3']);
  const n4 = nuevaApp(); n4.q('__abrir(4, false)');
  verdad('sin usarlo, la sesión guardada no cambia de forma', !/prisa|orden/.test(n4.q(`localStorage.getItem('b5-sess')`)));
  const v = a.almacen.volcar(), viejo = JSON.parse(v['b5-sess']); viejo.ts -= 300 * 60000; v['b5-sess'] = JSON.stringify(viejo);
  const d = nuevaApp('braulio', v); d.q('confirmOK()'); // más de 4 horas: ofrece guardarla
  igual('más de 4 horas después: parcial de la versión corta', d.q('[history[0].prisa, history[0].partial, history[0].completionPct, S.prisa]'), [true, true, 31, false]);
});

escenario('Cambio de ejercicio y perfil guardado', () => {
  const a = nuevaApp(); a.q(`(__abrir(4, true), applySwapPuntual('4-2', EX_CATALOG[curEx()._ref].swaps[0].ref), renderWorkout())`);
  verdad('con un cambio «solo hoy», 4-2 sigue en la lista', a.ids() === LISTA[4] && a.q(`getResolvedRefForSlot(curEx()).source`) === 'puntual');
  const p = nuevaApp(); p.q(`(applySwapPermanente('4-2', EX_CATALOG[DAYS[3].exercises.find(x => x.id === '4-2')._ref].swaps[0].ref, 4))`);
  const v = p.almacen.volcar(), perfiles = JSON.parse(v['b5-profiles']); // el teléfono guardó los días con marcas de otro plan
  perfiles.braulio.days.forEach((d) => d.exercises.forEach((x) => { if (x.id === '4-1') x.indispensable = true; else delete x.indispensable; })); v['b5-profiles'] = JSON.stringify(perfiles);
  const r = nuevaApp('braulio', v); r.q('(openDay(4), elegirPrisa(true))');
  igual('con un cambio «en mi rutina», la lista sale del código', r.ids(), LISTA[4]);
});

// Peso muerto e hip thrust de Piernas B estrenaron id en el ciclo 3 (6-11 y 6-12). Con los de antes (6-2 y 6-1) el motor leía el último
// registro, de Fuerza, como si fuera de 12-15 reps y ponía 100 y 115 kg. Historial de ejemplo, con esa forma.
escenario('Piernas B no arranca con los pesos de Fuerza', () => {
  const hace = (dias) => Date.now() - dias * 86400000;
  const ses = (dias, dia, phase, ex) => ({ id: hace(dias), dayId: dia, dayNum: 'DÍA ' + dia, dayName: 'x', date: 'x', elapsed: 60, totalVol: 0, phase, week: phase === 'acc' ? 1 : 6, phaseManual: false,
    exDetail: ex.map(([slotId, ref, variant, sets]) => ({ slotId, name: ref, sets: sets.map(([w, r]) => ({ w, r, kind: null, ref, variant })) })) });
  const hist = [ses(6, 3, 'acc', [['3-5', 'rdl-plataforma', 'plataforma', [[80, 8], [80, 12], [80, 12]]]]),
    ses(20, 6, 'str', [['6-1', 'hip-thrust-barra', 'barra', [[115, 6], [115, 6], [115, 5]]], ['6-2', 'rdl-plataforma', 'plataforma', [[100, 6], [100, 6], [100, 6]]]])];
  const anterior = { '3-5': { date: 'x', sets: [[80, 8], [80, 12], [80, 12]].map(([weight, reps]) => ({ weight, reps })), ref: 'rdl-plataforma', variant: 'plataforma' } };
  const nueva = () => nuevaApp('braulio', { 'b5-braulio-hist': JSON.stringify(hist), 'b5-braulio-last': JSON.stringify(anterior), 'b5-braulio-ww': JSON.stringify({ '3-5': 80, '6-1': 115, '6-2': 100 }),
    'b5-braulio-pbs': JSON.stringify({ '6-1': { weight: 115, reps: 6, name: 'Hip Thrust' }, '6-2': { weight: 100, reps: 6, name: 'Peso Muerto Rumano' } }) });
  const trae = (a, id) => a.q(`_prefillKgFor('${id}', S.logged['${id}'] || [], EX_SIBLINGS['${id}'], ((getSiblingHistory('${id}') || {}).sets || [])[0] || null)`);
  for (const fase of ['acc', 'hyp', 'str']) for (const prisa of [false, true]) {
    const a = nueva(); a.q(`(localStorage.setItem(_pkey('user-phase'), '${fase}'), __abrir(6, ${prisa}))`);
    igual(`${fase}${prisa ? ', con prisa' : ''}: 6-11 trae 80 y 6-12 sale vacío`, [trae(a, '6-11'), trae(a, '6-12')], [80, 0]);
    igual(`${fase}${prisa ? ', con prisa' : ''}: reps de los dos`, a.q(`[getPhaseReps('6-11').str, getPhaseReps('6-12').str]`), ['12-15', '12-15']);
  }
  const b = nueva(); b.q(`(localStorage.setItem(_pkey('user-phase'), 'acc'), __abrir(6, false), __hacer('6-11', 80, 13), __hacer('6-12', 75, 13), _persistWorkoutToHistory({}), S.logged = {})`);
  for (const fase of ['acc', 'hyp', 'str']) { b.q(`(localStorage.setItem(_pkey('user-phase'), '${fase}'), S.dayId = 6)`); igual(`${fase}, ya con su primer registro: se quedan en 80 y 75`, [trae(b, '6-11'), trae(b, '6-12')], [80, 75]); }
});

escenario('Minutos de cada versión', () => {
  const a = nuevaApp(); a.q(`localStorage.setItem(_pkey('user-phase'), 'acc')`);
  igual('Acumulación, días 1 a 6 [completo, con prisa]', a.q('[1, 2, 3, 4, 5, 6].map(d => (openDay(d), [_minutosPesas(_diaCompleto()), _minutosPesas(_diaCorto(_diaCompleto()))]))'), [[50, 35], [45, 30], [60, 40], [50, 30], [50, 35], [50, 30]]);
});

console.log(conteo.error ? `\nRESULTADO: FALLA (${conteo.error} errores)` : `\nRESULTADO: OK (${conteo.ok} chequeos, ${n} escenarios)`);
process.exitCode = conteo.error ? 1 : 0;
