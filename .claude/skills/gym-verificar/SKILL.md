---
name: gym-verificar
description: Revisa un cambio a la app GYM Braulio antes de entregarlo — sintaxis de index.html y sw.js, versión (APP_BUILD = CACHE_NAME), catálogo y rutinas, reglas del código y simulación del motor de peso. Úsala SIEMPRE antes de mostrar el diff final de un cambio a index.html, sw.js o manifest.json, y cuando pidan verificar, revisar que no se rompió nada o el Resumen para el director.
allowed-tools: Bash(node tools/*)
---

# gym-verificar — revisar antes de entregar

La app es un solo `index.html` sin build ni tests automáticos. Esta skill es la red de seguridad: dos scripts de Node sin dependencias que **solo leen** el repo. Los corre Code antes de entregar y el director para comprobar.

## Cuándo
- Antes de mostrar el diff final de cualquier cambio a `index.html`, `sw.js` o `manifest.json`.
- Cuando el usuario o el director pidan verificar.
- Al armar el **Resumen para el director**: las métricas salen de aquí.

## Cómo (desde la raíz del repo)
1. `node tools/verificar.mjs` — siempre.
2. `node tools/simular-peso.mjs` — además, si el cambio toca peso sugerido, 1RM, fases o deload, doble progresión, swaps, variantes de equipo, discos y barras, o el historial (`history`, `exHistory`, `_savedRecs`).
3. `node tools/simular-prisa.mjs` — además, si el cambio toca `day()`, los pares, la rutina de Braulio o sus marcas `indispensable`, la sesión guardada (`b5-sess`) o `_workoutProgress`.
4. `node tools/simular-guardado.mjs` — además, si el cambio toca lo que se guarda de un entreno (`_persistWorkoutToHistory`, `save`), el tope del historial, el cierre del ciclo o el archivo que se exporta.
5. `node .claude/skills/gym-verificar/flujo.mjs --base main` — además, si el cambio es visual o toca pantallas del entreno: corre 22 entrenos con clics reales en la versión base y en la tuya, y compara cada paso y lo que quedó guardado (unos 6 minutos; con `--solo hoja,braulio-1`, segundos). Requiere Playwright con Chromium: si no está, no lo instales y dilo en el reporte. Solo escribe en la carpeta temporal del sistema.
6. Lee la última línea:
   - `RESULTADO: OK …` (o `IGUAL` en `flujo.mjs`) → entrega y pega el resumen en tu reporte.
   - `RESULTADO: FALLA …` → corrígelo antes de entregar. Para saber si la falla ya estaba antes de tu cambio, corre el mismo script con `--ref HEAD` (revisa el último commit sin tocar tus archivos). Si ya estaba, repórtala como preexistente y no la arregles sin permiso.

## Reglas
- `flujo.mjs` busca los botones por su `onclick` y por los ids de campos y filas: si cambias uno a propósito, actualízalo ahí en el mismo cambio.
- Los scripts no escriben archivos ni usan red. No los cambies para que un chequeo pase.
- Si una regla cambió de verdad (decisión de Braulio o del director), actualiza el chequeo en el mismo cambio y dilo en el reporte.
- Si cambias el modelo de datos (campo o regla nueva), agrega su chequeo a `tools/verificar.mjs`.
- Si cambias a propósito el comportamiento del motor de peso, actualiza los valores esperados de `tools/simular-peso.mjs` en el mismo cambio y explica por qué cambian.
- Versión: si `index.html`, `sw.js` o `manifest.json` cambiaron respecto al último commit, `APP_BUILD.version` y `CACHE_NAME` suben juntos. El chequeo de versión falla si no.
- Para simular un ejercicio hay que abrir su día (`S.dayId`): el motor resuelve el slot con `_slotEntryFromExId`, que depende de `day()`.

## Qué revisa
- **verificar.mjs:** sintaxis · que la app cargue en un DOM de mentira sin `console.error` · versión · catálogo (refs, swaps, variantes, discos, `unsafeFor`, `execLabel`, `primaryMuscle`) · rutinas (slots, supersets, hermanos) · `ORM_DATA` sin 1RM · `COMPOUND_NAMES_EN` · reglas (`var`, `alert`/`confirm`/`prompt`, URLs externas, keys `b5-`) · métricas.
- **simular-peso.mjs:** Press Banca por fases (incluido el bug viejo del deload a 57.5), doble progresión, swaps y variantes sin registros, par de mancuernas, máquina de discos, Smith configurable, bootstrap y "deshacer" del 1RM de Jimena, y un ciclo de 7 semanas en lazo cerrado.

- **simular-prisa.mjs:** «Voy con prisa»: qué ejercicios quedan cada día, pares partidos, qué se guarda, apagarla a medio entreno, cerrar la app, y que Piernas B no arranque con los pesos de Fuerza (6-11 y 6-12).
- **simular-guardado.mjs:** el historial guarda 200 entrenos, el ciclo se cierra con 42 y, sin espacio, el entreno de hoy no se pierde. Además, lo que se guarda para el coach (datos de cada serie, plan, lo que faltó, serie extra, dolor) y el export; con `--csv <carpeta>` escribe uno de prueba para su revisor.

## En el Resumen para el director
Agrega una línea:
`**Verificación:** verificar OK (N chequeos, M avisos) · simular-peso OK (N escenarios) · simular-prisa OK · simular-guardado OK · vNN · L líneas · F fichas · V variantes`
