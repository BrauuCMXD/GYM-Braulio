#!/usr/bin/env node
// flujo.mjs — corre entrenos completos con clics reales (reloj falso) en dos versiones de la app
// y compara cada paso y todo lo que quedó guardado. Para cambios que no deben alterar la lógica.
//   node .claude/skills/gym-verificar/flujo.mjs --base <commit o rama> [--html index.html] [--solo nombre,nombre]
// Requiere Playwright con Chromium; si no está, no se instala: dilo en el reporte.
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/npm-tools/x.js')('playwright')); }

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const HTML = path.resolve(opt('html', 'index.html'));
const BASE = opt('base', 'main');
const SOLO = (opt('solo', '') || '').split(',').filter(Boolean);
const DIR = path.join(os.tmpdir(), 'gym-flujo'); fs.mkdirSync(DIR, { recursive: true });
const git = (...a) => execFileSync('git', a, { cwd: path.dirname(HTML), encoding: 'utf8', maxBuffer: 64e6 });
const SHA = git('rev-parse', '--short', BASE).trim();
const SEMILLAS = path.join(DIR, `semillas-${SHA}.json`);
const T0 = new Date('2026-11-20T10:00:00-06:00').getTime();

let URL_APP; // la versión que se está corriendo
function montar(nombre, html) {
  const site = path.join(DIR, nombre); fs.mkdirSync(site, { recursive: true });
  fs.writeFileSync(path.join(site, 'index.html'), html);
  for (const f of ['sw.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png']) {
    const p = path.join(path.dirname(HTML), f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(site, f));
  }
  return pathToFileURL(path.join(site, 'index.html')).href;
}

async function abrir(browser, datos, { letra } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    timezoneId: 'America/Mexico_City', locale: 'es-MX' });
  await ctx.clock.install({ time: T0 });
  await ctx.addInitScript(d => {
    if (localStorage.getItem('zz-sembrado')) return;
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
    localStorage.setItem('zz-sembrado', '1');
  }, datos);
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errores = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errores.push('console.error: ' + m.text()); });
  await page.goto(URL_APP);
  await page.clock.pauseAt(T0 + 2000);
  return { ctx, page, errores };
}

// ── Semillas (se generan una vez, con la versión base) ─────────────────────────────────
function sembrarPerfil({ sesiones, T0 }) {
  CYCLE_START = new Date(T0 - 21 * 86400000); localStorage.setItem(_pkey('cycle-start'), CYCLE_START.toISOString());
  const dias = DAYS.filter(d => d.exercises.length);
  const base = [40, 30, 25, 20, 15, 12.5, 10, 10, 10, 10];
  for (let s = 0; s < sesiones; s++) {
    const d = dias[s % dias.length]; const loggedObj = {};
    d.exercises.forEach((ex, j) => {
      const r = resolveEx(ex, d), n = _totalSetsFor(ex), av = getActiveVariant(ex), ref = getResolvedRefForSlot(ex);
      const tb = isTimeBased(r), taw = !!r.timeAndWeight, bw = !!r.bodyweight;
      const w = tb && !taw ? 0 : bw ? 0 : base[j] + Math.floor(s / 6) * 2.5;
      loggedObj[ex.id] = Array.from({ length: n }, (_, k) => {
        const reps = tb || taw ? 40 : 10 - (k % 3);
        const o = { weight: w, reps, vol: tb || taw ? 0 : w * reps, exRef: ref ? ref.ref : null, variant: av ? av.variant.id : null };
        if (taw) o.kind = 'timeAndWeight'; else if (tb) o.kind = 'time'; else if (r.amrap) o.kind = 'amrap';
        return o;
      });
      if (w > 0) S.workingWeights[ex.id] = w;
    });
    const endTs = T0 - (sesiones - s) * 86400000 + 3600000;
    S.wkStart = endTs - 65 * 60000;
    _persistWorkoutToHistory({ dayId: d.id, loggedObj, endTs });
  }
  const notas = {}; const d4 = DAYS[3];
  notas[d4.exercises[0].id] = 'Nota de prueba: codos abajo.'; notas[DAYS[0].exercises[0].id] = 'Agarre medio.';
  localStorage.setItem(_pkey('notes'), JSON.stringify(notas));
  S.wkStart = null; save();
}
async function semillas(browser) {
  const out = {};
  for (const perfil of ['braulio', 'jimena']) {
    const ini = { 'b5-active-profile': perfil, 'b5-theme': 'dark', 'b5-accent': '#f43f5e', 'b5-font-size': 'normal' };
    out[perfil + ':vacio'] = ini;
    const { ctx, page } = await abrir(browser, ini);
    await page.evaluate(sembrarPerfil, { sesiones: 14, T0 });
    const base = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'zz-sembrado') o[k] = localStorage.getItem(k); } return o; });
    out[perfil + ':base'] = base;
    out[perfil + ':deload'] = { ...base, [`b5-${perfil}-user-phase`]: 'dl' };
    out[perfil + ':fuerza'] = { ...base, [`b5-${perfil}-user-phase`]: 'str' };
    await ctx.close();
  }
  fs.writeFileSync(SEMILLAS, JSON.stringify(out));
  console.log('Semillas:', Object.entries(out).map(([k, v]) => `${k} (${Object.keys(v).length} keys)`).join(' · '));
}

// ── Conductor: hace lo que haría una persona ────────────────────────────────
class Conductor {
  constructor(page) { this.page = page; this.trazo = []; }
  st() {
    return this.page.evaluate(() => {
      const pant = document.querySelector('.screen.active')?.id || null;
      const e = pant === 'screen-workout' ? curEx() : null;
      return { pant, fase: S.phase, wu: S.wuStep, cd: S.cdStep, ex: S.exIdx, id: e ? e.id : null,
        log: Object.fromEntries(Object.entries(S.logged || {}).map(([k, v]) => [k, v.map(s => [s.weight, s.reps, s.kind || null, s.side || null])])),
        rest: S.restEndTs ? Math.round((S.restEndTs - Date.now()) / 1000) : null, min: S.restMinSecs ?? null, orig: S.restOrigSecs ?? null,
        ss: S.sessionSwaps || {}, fin: getComputedStyle(document.getElementById('done-sc')).display !== 'none',
        modal: document.getElementById('confirm-modal').style.display !== 'none', cardio: document.getElementById('cardio-modal').classList.contains('show') };
    });
  }
  async anota(t, extra = {}) { const s = await this.st(); this.trazo.push({ t, ...s, ...extra }); return s; }
  async agua() { const w = this.page.locator('#water-reminder'); if (await w.isVisible()) await w.locator('button').click(); }
  loc(sel) { return this.page.locator(sel).filter({ visible: true }).first(); }
  async clic(sel) { await this.agua(); try { await this.loc(sel).click(); await this.corre(400); } catch (e) { throw new Error(`clic en ${sel}: ${e.message.split('\n').slice(0, 14).join(' | ')}`); } }
  async hay(sel) { return (await this.page.locator(sel).filter({ visible: true }).count()) > 0; }
  corre(ms) { return this.page.clock.runFor(ms); }
  async hasta(cond, maxS = 700, paso = 5) { for (let t = 0; t < maxS; t += paso) { await this.corre(paso * 1000); if (await cond()) return true; } return false; }

  async pasos(pref) { // calentamiento ('wu') o enfriamiento ('cd')
    const pant = pref === 'wu' ? 'screen-warmup' : 'screen-cooldown';
    let vueltas = 0;
    while (vueltas++ < 80) {
      const s = await this.st();
      if (s.pant !== pant || s.fin) return;
      await this.agua();
      const next = this.page.locator('#' + pref + '-next');
      if (await next.isEnabled()) { this.trazo.push({ t: pref + '-paso', paso: pref === 'wu' ? s.wu : s.cd, nombre: await this.page.locator('#' + pref + '-name').innerText() }); await next.click(); continue; }
      const ini = `#${pref}-action [onclick*="startPhaseCountdown("], #${pref}-action [onclick*="startHold("]`;
      if (await this.hay(ini)) {
        if (vueltas === 2) { // probar ±15 una vez
          const mas = `#${pref}-action [onclick*="adjustPhaseTimer("][onclick*=",15"], #${pref}-action [onclick*="adjustHoldTracker("][onclick*=",15"]`;
          const menos = `#${pref}-action [onclick*="adjustPhaseTimer("][onclick*=",-15"], #${pref}-action [onclick*="adjustHoldTracker("][onclick*=",-15"]`;
          if (await this.hay(mas)) { await this.clic(mas); await this.clic(menos); }
        }
        await this.clic(ini);
      }
      const ok = await this.hasta(async () => (await next.isEnabled()) || (await this.hay(ini)) || (await this.st()).pant !== pant);
      if (!ok) throw new Error(`${pref}: el paso no avanza`);
    }
  }
  async descanso(i) {
    const s = await this.st();
    if (!s.rest || s.rest <= 0) return;
    this.trazo.push({ t: 'descanso', id: s.id, seg: s.rest, min: s.min, orig: s.orig });
    if (i === 0) {
      await this.clic('#rest-inline [onclick*="adjustRestInline(15)"]');
      await this.clic('#rest-inline [onclick*="adjustRestInline(-15)"]');
      const s2 = await this.st(); this.trazo.push({ t: 'ajuste', seg: s2.rest });
      await this.corre((s2.rest + 2) * 1000);
      await this.anota('descanso-termino');
    } else await this.clic('#rest-inline [onclick*="skipRest"]');
  }
  async llena(sel, f) {
    const l = this.page.locator(sel); if (!(await l.count()) || (await l.evaluate(e => e.tagName)) !== 'INPUT') return null;
    const v = await l.inputValue(); const nv = String(f(v === '' ? null : Number(v)));
    await l.click(); await l.fill(nv); await l.blur(); return [v, nv];
  }
  async ejercicio(n) {
    const inf = await this.page.evaluate(() => {
      const d = day(), e = curEx(), r = resolveEx(e, d), cfg = getSupersetConfig(e), p = cfg ? getSupersetPartner(e, d) : null;
      return { id: e.id, nombre: r.name, n: _totalSetsFor(e), tipo: p ? 'ss' : r.timeAndWeight ? 'taw' : isTimeBased(e) ? 'tiempo' : 'peso',
        b: p && p.id, nb: p && _totalSetsFor(p), ta: isTimeBased(e), tb: p && isTimeBased(p) };
    });
    this.trazo.push({ t: 'ejercicio', ...inf });
    const cuenta = async id => ((await this.st()).log[id] || []).length;
    if (inf.tipo === 'peso') {
      for (let i = await cuenta(inf.id); i < inf.n; i++) {
        const w = await this.llena('#st-w-' + i, v => v === null ? 20 + n * 2.5 : i === 1 ? v + 2.5 : v);
        const r = await this.llena('#st-r-' + i, v => v === null ? 12 : v - (i % 2));
        this.trazo.push({ t: 'serie', id: inf.id, i, w, r });
        await this.clic(`#st-row-${i} [onclick*="toggleSet(${i})"]`);
        if (n === 0 && i === 1) { // desmarcar y volver a marcar
          await this.clic(`#st-row-${i} [onclick*="toggleSet(${i})"]`); await this.anota('desmarcada');
          await this.clic(`#st-row-${i} [onclick*="toggleSet(${i})"]`);
        }
        await this.descanso(i);
      }
    } else if (inf.tipo === 'ss') {
      const porRonda = Math.max(1, Math.round(inf.nb / inf.n)); let ib = 0;
      const serie = async (id, pre, i, tiempo) => {
        if (tiempo) {
          await this.clic(`[onclick*="startSSHold('${id}',${i},"]`);
          if (!(await this.hasta(async () => (await cuenta(id)) > i, 200, 1))) throw new Error(`timer SS ${id} no registró`);
        } else {
          const w = await this.llena(`#${pre}-w-${i}`, v => v === null ? 15 : v); const r = await this.llena(`#${pre}-r-${i}`, v => v === null ? 12 : v);
          this.trazo.push({ t: 'serie', id, i, w, r });
          await this.clic(`#${pre}-row-${i} [onclick*="toggleSetSS('${id}',${i},"]`);
        }
        await this.descanso(i === 0 && pre === 'ssb' ? 0 : 1);
      };
      for (let i = 0; i < inf.n; i++) { await serie(inf.id, 'ssa', i, inf.ta); for (let k = 0; k < porRonda && ib < inf.nb; k++) await serie(inf.b, 'ssb', ib++, inf.tb); }
      while (ib < inf.nb) await serie(inf.b, 'ssb', ib++, inf.tb);
    } else if (inf.tipo === 'tiempo') {
      for (let i = await cuenta(inf.id); i < inf.n; i++) {
        if (i === 0) { await this.clic('#wo-hold-wrap [onclick*="adjustWorkoutHold(15)"]'); await this.clic('#wo-hold-wrap [onclick*="adjustWorkoutHold(-15)"]'); }
        await this.clic('#wo-hold-wrap [onclick*="startWorkoutHold("]');
        if (i === 1) { await this.corre(8000); await this.clic('#wo-hold-wrap [onclick*="resetWorkoutHold("]'); if (await this.hay('#wo-hold-wrap [onclick*="startWorkoutHold("]')) await this.clic('#wo-hold-wrap [onclick*="startWorkoutHold("]'); }
        if (!(await this.hasta(async () => (await cuenta(inf.id)) > i, 300, 1))) throw new Error(`timer ${inf.id} no registró`);
        await this.descanso(i);
      }
    } else {
      for (let i = await cuenta(inf.id); i < inf.n; i++) {
        await this.llena('#taw-w-' + i, v => v || 40);
        await this.clic(`#wo-hold-wrap [onclick*="startTAWHold(${i})"]`);
        if (!(await this.hasta(async () => (await cuenta(inf.id)) > i, 300, 1))) throw new Error(`TAW ${inf.id} no registró`);
        await this.descanso(i);
      }
    }
    await this.anota('ejercicio-listo', { boton: await this.page.locator('#wo-next-btn').isVisible() });
  }
  async abreDia(dia) {
    await this.page.evaluate(d => openDay(d), dia); await this.anota('dia');
    await this.clic('#screen-day [onclick*="startWorkout"]'); await this.anota('empieza');
  }
  async dia(dia, { cardio = 'skip' } = {}) {
    await this.abreDia(dia); await this.pasos('wu'); await this.anota('entreno');
    for (let n = 0; n < 20; n++) {
      if ((await this.st()).pant !== 'screen-workout') break;
      await this.ejercicio(n);
      await this.clic('#wo-next-btn'); await this.corre(500);
      if ((await this.st()).cardio) {
        await this.clic(`#cardio-modal [onclick*="selectCardio('${cardio}')"]`); await this.corre(500); await this.anota('cardio');
        if (cardio !== 'skip') await this.cardio();
      }
    }
    await this.anota('enfriamiento'); await this.pasos('cd'); await this.corre(1000); await this.anota('fin');
    if (await this.hay('#done-sc button')) { await this.page.locator('#done-sc button').filter({ visible: true }).last().click(); await this.corre(500); await this.anota('despues'); }
  }
  async cardio() {
    for (let k = 0; k < 12; k++) {
      const s = await this.st(); if (s.pant !== 'screen-cardio-protocol') return;
      const b = '#screen-cardio-protocol [onclick*="startCardioInterval"]';
      if (await this.hay(b)) await this.clic(b);
      await this.corre(310000);
      if (await this.hay('#screen-cardio-protocol [onclick*="confirmFinishCardio"]') && k === 7) { await this.clic('#screen-cardio-protocol [onclick*="confirmFinishCardio"]'); await this.corre(300); if ((await this.st()).modal) await this.clic('#confirm-ok'); }
    }
  }
}

// ── Corridas ───────────────────────────────────────────────────────────────
const CORRIDAS = {};
for (let d = 1; d <= 6; d++) { CORRIDAS['braulio-' + d] = ['braulio:base', c => c.dia(d)]; CORRIDAS['jimena-' + d] = ['jimena:base', c => c.dia(d)]; }
CORRIDAS['braulio-4-deload'] = ['braulio:deload', c => c.dia(4)];
CORRIDAS['braulio-6-deload'] = ['braulio:deload', c => c.dia(6)];
CORRIDAS['jimena-1-deload'] = ['jimena:deload', c => c.dia(1)];
CORRIDAS['braulio-1-fuerza'] = ['braulio:fuerza', c => c.dia(1)];
CORRIDAS['braulio-5-vacio'] = ['braulio:vacio', c => c.dia(5)];
CORRIDAS['jimena-5-vacio'] = ['jimena:vacio', c => c.dia(5)];
CORRIDAS['braulio-2-liss'] = ['braulio:base', c => c.dia(2, { cardio: 'liss' })];
// Navegación: saltar, regresar, guardar parcial
CORRIDAS['nav-parcial'] = ['braulio:base', async c => {
  await c.abreDia(3);
  for (let i = 0; i < 12 && (await c.st()).pant === 'screen-warmup'; i++) await c.clic('#screen-warmup [onclick*="wuSkip"]');
  await c.anota('entreno'); await c.ejercicio(0); await c.clic('#wo-next-btn');
  for (let i = 0; i < 3; i++) { await c.clic('#screen-workout [onclick*="woSkipExercise"]'); await c.corre(300); if ((await c.st()).modal) await c.clic('#confirm-ok'); await c.anota('salta'); }
  for (let i = 0; i < 2; i++) { await c.clic('#screen-workout [onclick*="woPrev"]'); await c.corre(300); if ((await c.st()).modal) await c.clic('#confirm-ok'); await c.anota('regresa'); }
  await c.clic('#screen-workout [onclick*="confirmCancel"]'); await c.anota('modal', { txt: await c.page.locator('#confirm-title').innerText() });
  await c.clic('#confirm-ok'); await c.corre(500); await c.anota('guardado');
}];
// Cerrar la app a medias y continuar (con descanso corriendo)
CORRIDAS['nav-retoma'] = ['jimena:base', async c => {
  await c.abreDia(1); await c.pasos('wu'); await c.ejercicio(0); await c.clic('#wo-next-btn');
  await c.llena('#st-w-0', v => v ?? 50); await c.clic('#st-row-0 [onclick*="toggleSet(0)"]'); await c.corre(20000); await c.anota('antes');
  const foto = await c.page.evaluate(volcado); const espera = ms => new Promise(r => setTimeout(r, ms));
  await espera(3000); await c.page.reload();
  for (let k = 0; k < 4 && (await c.page.evaluate(() => localStorage.getItem('b5-sess'))) !== foto['b5-sess']; k++) { // Chromium a veces pierde lo último guardado
    await c.page.evaluate(f => { localStorage.clear(); for (const q in f) localStorage.setItem(q, f[q]); localStorage.setItem('zz-sembrado', '1'); }, foto);
    await espera(4000); await c.page.reload();
  }
  await c.corre(1000); await c.anota('recarga', { txt: await c.page.locator('#confirm-title').innerText() });
  await c.clic('#confirm-ok'); await c.corre(500); await c.anota('continua'); const hb = await c.hay('#rest-inline [onclick*="skipRest"]'); c.trazo.push({ t: 'banner-al-retomar', v: hb }); if (hb) await c.clic('#rest-inline [onclick*="skipRest"]');
  await c.ejercicio(1); await c.anota('sigue');
}];
// Hoja de edición: nota, equipo y cambio «solo hoy»; y el botón kg/lb
CORRIDAS['hoja'] = ['braulio:base', async c => {
  const p = c.page;
  await c.abreDia(1); for (let i = 0; i < 12 && (await c.st()).pant === 'screen-warmup'; i++) await c.clic('#screen-warmup [onclick*="wuSkip"]');
  await c.clic('#screen-workout [onclick*="openExerciseEditSheetForWorkout"]'); await c.corre(500);
  await p.locator('#exercise-edit-sheet textarea').fill('Nota nueva <b>x</b> & "comillas"');
  await c.clic('#exercise-edit-sheet [onclick*="save"], #exercise-edit-sheet [onclick*="guardar"], #exercise-edit-sheet [onclick*="Save"]'); await c.corre(500);
  c.trazo.push({ t: 'nota', v: await p.evaluate(() => getNotes()['1-1']) });
  if (!(await c.hay('#exercise-edit-sheet [onclick*="onEquipmentItemClick"]'))) await c.clic('#screen-workout [onclick*="openExerciseEditSheetForWorkout"]');
  await c.corre(400);
  const eq = p.locator('#exercise-edit-sheet [onclick*="onEquipmentItemClick"]'); const ne = await eq.count(); c.trazo.push({ t: 'equipos', n: ne });
  if (ne > 1) { await eq.nth(1).click(); await c.corre(600); c.trazo.push({ t: 'equipo', v: await p.evaluate(() => _getEquipmentMap()) }); }
  if (!(await c.hay('#exercise-edit-sheet [onclick*="onSwapItemClick"]'))) await c.clic('#screen-workout [onclick*="openExerciseEditSheetForWorkout"]');
  await c.corre(400);
  const sw = p.locator('#exercise-edit-sheet [onclick*="onSwapItemClick"]'); c.trazo.push({ t: 'cambios', n: await sw.count() });
  await sw.first().click(); await c.corre(400); await c.clic('#exercise-edit-sheet [onclick*="onSwapPuntualClick"]'); await c.corre(600); await c.anota('swap');
  if (await c.hay('#exercise-edit-sheet')) { const x = '#exercise-edit-sheet [onclick*="closeExerciseEditSheet"]'; if (await c.hay(x)) await c.clic(x); }
  await c.corre(400);
  await c.clic('#unit-toggle'); c.trazo.push({ t: 'unidad', v: await p.evaluate(() => localStorage.getItem('b5-unit')), w: await p.locator('#st-w-0').inputValue() });
  await c.clic('#unit-toggle'); await c.ejercicio(0); await c.anota('listo');
}];

const volcado = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'zz-sembrado') o[k] = localStorage.getItem(k); } return o; };

async function correr(browser, etiqueta) {
  const sem = JSON.parse(fs.readFileSync(SEMILLAS, 'utf8'));
  const cola = Object.entries(CORRIDAS).filter(([n]) => !SOLO.length || SOLO.includes(n));
  const out = {}; const t = Date.now();
  await Promise.all([0, 1, 2].map(async () => {
    while (cola.length) {
      const [nombre, [s, fn]] = cola.shift();
      const { ctx, page, errores } = await abrir(browser, sem[s]);
      const c = new Conductor(page); let falla = null;
      try { await fn(c); } catch (e) { falla = e.message; try { await page.screenshot({ path: path.join(DIR, `FALLA-${etiqueta}-${nombre}.png`) }); } catch { } }
      out[nombre] = { trazo: c.trazo, final: await page.evaluate(volcado).catch(() => null), errores, falla };
      if (falla || errores.length) console.log(`✗ ${etiqueta} ${nombre}` + (falla ? '\n    ' + falla.slice(0, 700) : '') + (errores.length ? '\n    ' + errores.slice(0, 3).join('\n    ') : ''));
      await ctx.close();
    }
  }));
  const mal = Object.values(out).filter(o => o.falla || o.errores.length).length;
  console.log(`${etiqueta}: ${Object.keys(out).length} corridas · con problemas: ${mal} · ${Math.round((Date.now() - t) / 1000)} s`);
  return out;
}

const corto = x => { const s = JSON.stringify(x); return s && s.length > 220 ? s.slice(0, 220) + '…' : s; };
function comparar(a, b) {
  let dif = 0, ok = 0;
  for (const n of Object.keys(b)) {
    const A = a[n], B = b[n], d = [];
    if (A.falla || B.falla) d.push(`falla: antes ${corto(A.falla)} · ahora ${corto(B.falla)}`);
    const i = Array.from({ length: Math.max(A.trazo.length, B.trazo.length) }, (_, k) => k).find(k => JSON.stringify(A.trazo[k]) !== JSON.stringify(B.trazo[k]));
    if (i !== undefined) d.push(`evento ${i}:\n      antes ${corto(A.trazo[i])}\n      ahora ${corto(B.trazo[i])}`);
    const fa = A.final || {}, fb = B.final || {};
    for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) if (fa[k] !== fb[k]) d.push(`${k}:\n      antes ${corto(fa[k])}\n      ahora ${corto(fb[k])}`);
    if (B.errores.length > A.errores.length) d.push('errores nuevos: ' + corto(B.errores));
    if (d.length) { dif++; console.log(`✗ ${n}\n    ${d.slice(0, 6).join('\n    ')}`); } else ok++;
  }
  console.log(`Iguales: ${ok} · distintas: ${dif}`);
  console.log(dif ? 'RESULTADO: HAY DIFERENCIAS' : 'RESULTADO: IGUAL (mismos pasos y mismos datos guardados)');
  return dif;
}

const browser = await chromium.launch();
try {
  const guardada = path.join(DIR, `base-${SHA}.json`); // la base se corre una vez y se reusa
  URL_APP = montar('base-' + SHA, git('show', `${SHA}:index.html`));
  if (!fs.existsSync(SEMILLAS)) await semillas(browser);
  let antes = fs.existsSync(guardada) ? JSON.parse(fs.readFileSync(guardada, 'utf8')) : {};
  const faltan = Object.keys(CORRIDAS).filter(n => (!SOLO.length || SOLO.includes(n)) && !antes[n]);
  if (faltan.length) { antes = { ...antes, ...await correr(browser, SHA) }; fs.writeFileSync(guardada, JSON.stringify(antes)); }
  URL_APP = montar('ahora', fs.readFileSync(HTML, 'utf8'));
  process.exitCode = comparar(antes, await correr(browser, 'ahora')) ? 1 : 0;
} finally { await browser.close(); }
