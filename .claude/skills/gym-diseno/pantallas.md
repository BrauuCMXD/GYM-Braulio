# Pantallas y orden del rediseño (4.3)

Capturas de la maqueta en `maqueta/` (390×844, DPR 2):
- `inicio-*`, `entreno-*` y `superset-*`.
- `timer-listo-*` y `timer-corriendo-*`.

Cada una existe en `-oscuro` y en `-claro`. Los datos de las capturas son de ejemplo.

## Orden
Va un prompt por paso. Cada paso sube versión y deja la app usable en los dos temas. **Hechos los 7 (v16 a v28).** Faltan las imágenes de ejercicios (4.4, al final).

1. ✅ v16. **Base, en toda la app y sin mover nada de lugar.** La paleta cambia y ningún elemento cambia de sitio.
   - Tokens nuevos en `:root` y `TEMAS`.
   - Acento por tema en `_applyAccentVars`: todos los rellenos de acento pasan a `--acc-fill` con `--acc-on`.
   - Pilas `--font-text` y `--font-num`.
   - `color-scheme` y `<meta name="theme-color">` según el tema.
   - Los colores fijos que rompen el tema claro (A5 de la auditoría: la tarjeta «Ciclo no iniciado», el ✓ sin marcar, la nota ámbar y el tag de PR) pasan a tokens.
2. **Entreno, serie por serie**, en tres prompts:
   - **2a** (✅ v17): `ICONOS`/`_icon`, tarjeta de fase, tabla de series (también la compacta del superset) y la tabla arriba de la nota y de «Forma y errores».
   - **2b** (✅ v18): encabezado de 2 filas, título y cifras, y la barra inferior (sin `.bnav-compact`).
   - **2c** (✅ v19): discos, indicación y músculos, nota, «Forma y errores», banner de descanso y botón «Siguiente ejercicio».
3. ✅ v20. **Superset y biserie.**
4. ✅ v21. **Timers:** `renderWorkoutHold`, `renderPhaseTimer` y `renderHoldTracker`, con `renderTimeAndWeightTable` en el mismo lenguaje. El encabezado de 2 filas pasa también a calentamiento y enfriamiento, que se rehicieron completos.
   - **v22, ajustes de la revisión del entreno:** el ejercicio nuevo abre desde arriba; al empezar el descanso, la serie que sigue queda a la vista; un doble toque en el último ✓ ya no cambia de ejercicio, y la tabla cabe en 320 px.
5. ✅ v23. **Inicio.**
6. ✅ v24. **Config:** seis secciones, «Borrar todo» y los selectores de tema y acento.
7. **Las pantallas que la maqueta no trae**, diseñadas por el director con este sistema, en tres prompts:
   - **7a** (✅ v25): la pantalla del día, cardio, el final del entreno y «Análisis de la sesión».
   - **7b** (✅ v26): historial y detalle, calendario, panel de la semana y récords.
   - **7c** (✅ v27): hoja de edición, diálogos, avisos y limpieza final.
   - **v28, ajustes de la revisión:** con una hoja abierta ya no se mueve la pantalla de atrás; la selección del Historial se cancela al salir; «Récord nuevo» sale solo si de verdad se superó, y con letra grande el teclado ya no tapa «Guardar» en iOS viejo.

La maqueta proponía un paso 0 sin cambio visual: pasar los 815 `style=` a clases. Se hace dentro de cada paso: cada pantalla pasa sus estilos a clases cuando se rehace, así cada estilo se toca una sola vez.

## Inicio (paso 5, hecho: v23)
Maqueta: `inicio-oscuro.png` y `inicio-claro.png`. Funciones: `renderHome`, `renderProgressionBanner`, `_tarjetaDiaHtml`, `_casillaDiaHtml` y `_semanaInicio`. Abre desde arriba.

**Encabezado:**
- Rutina en 13/18 600 `--t3`, en frase: «Rutina PPL × 2» o «Tu rutina».
- Nombre del perfil en 28/34 800.
- Sin la línea de peso y grasa: sigue en Config.
- Versión tocable en 13/18 `--t3` con 44 de alto: «v15 del 24 oct», de `APP_BUILD`. Al tocarla, `buscarActualizacion()`.
- A la derecha, calendario y récords (`.ic-btn` sobre `--s1`).
- Los borrados viven en Config → Datos.

**Tarjeta del ciclo** (tarjeta grande):
- «Ciclo de progresión» en 13/18 600 `--t3` y «Semana 3 de 7» en 13/18 `--t2`.
- La fase en 22/28 700 y «8–10 reps al 75–80 % de tu 1RM» en 15/20 `--t2`.
- Barra de 7 segmentos agrupados por fase (cuadrícula `2fr 3fr 1fr 1fr` con 6 de separación). Cada segmento mide 8 de alto con radio 4 y 4 de separación:
  - Hechos en `--acc` y pendientes en `--track`.
  - La semana actual se llena en proporción a los días hechos.
  - Debajo, el nombre de cada fase en 11/14: la actual en `--t1` 700 y las demás en `--t3`.
- Sin ciclo iniciado, la tarjeta invita a iniciarlo (`.btn-pri`); terminado, a empezar otro. En curso lleva abajo lo que sigue («Sigue Fuerza…») y «Reiniciar» (`resetCycle`), de 44 de alto.

**Tarjeta «Siguiente»** (tarjeta grande):
- Disco del día de 44, «Siguiente, día 4» en 13/18 600 `--t3` y el nombre del día en 22/28 700.
- Resumen en 15/20 `--t2`: «Hombros, pecho y tríceps. 7 ejercicios con 2 supersets y cardio al final.».
- Botón principal «Abrir el día 4», que abre el día como hoy.
- Si hoy ya entrenaste, la tarjeta dice «Hecho hoy» y lo que hiciste.

**Esta semana:**
- «Esta semana» en 13/18 600 `--t3` y «3 de 6 hechos» en 13/18 `--t2`.
- Cuadrícula de 2 columnas con 10 de separación. Cada casilla es un `<button>` sobre `--s1` con radio 14, relleno de 12 y 72 de alto mínimo.
  - Primera línea: disco de 24, nombre en 17/22 600 y, si está hecho, ✓ de 18 en `--acc`. Un nombre largo baja de renglón, no se corta; si el perfil trae nombres largos, toda la cuadrícula va a 15/20 (`.nombres-largos`).
  - Segunda línea, en 13/18 `--t2`: «12,450 kg el lunes» si está hecho («Marcado como hecho» si fue a mano); si no, el número de ejercicios.
  - El siguiente lleva aro `inset 0 0 0 2px var(--acc)` y el chip de acento «Sigue».
  - El foco del día ya no sale aquí.
- Con letra grande o a 320 px, una sola columna.

**Estados:**
- Ciclo sin iniciar, en curso (semanas 1 a 7) y en deload.
- Días hechos, saltados (marca manual) y pendientes.
- Día vacío, que bloquea «Entrenar».
- Perfil Jimena.
- Letra grande.

## Entreno, serie por serie (paso 2, hecho: v17 a v19)
Maqueta: `entreno-oscuro.png` y `entreno-claro.png`.
Funciones: `renderWorkout`, `renderSetTable`, `_pintarEncabezado`, `_phaseCardHtml`, `_renderPlateCalcFor`, `_execChipHtml`, `buildFormInline`, `_restTextos` y `_pintarSiguiente`, y el HTML de `#screen-workout` y `#bottom-nav`.

Orden de arriba abajo:
1. Encabezado de 2 filas.
2. Título y nombre en inglés.
3. Cifras.
4. Tarjeta de fase.
5. **Tabla de series.**
6. Discos.
7. Indicación y músculos.
8. Nota.
9. «Forma y errores».
10. Abajo, fijos: el banner de descanso o «Siguiente ejercicio», y la barra inferior.

Detalles:
- El título ya no toma el color del día.
- El ✓ hecho ya no se rellena con el color del día, y el aro del descanso tampoco: los dos usan el acento.
- Badges (`#wo-swap-badge`, `#wo-equip-badge`): chips neutros de 13/18 en una fila bajo el nombre, tocables en 44. Dicen «Puntual», «Nuevo · anota tu peso» o el nombre del equipo; el de riesgo lleva la letra en `--danger`. Los pintan `renderSwapBadgeInline` y `renderEquipmentBadgeInline`.
- El tag de PR: chip de celebración (aquí sí va el emoji ⭐), legible en los dos temas.
- «Rec. anterior» (`#wo-prev-rec`) no sale en la maqueta. No lo quites: va como una línea de 13/18 `--t2` justo debajo de la tarjeta de fase (`sistema.md` §8).
- El recordatorio de agua y el aviso de cambio están en el paso 7c.

**Estados:**
- Ejercicio con peso; primera vez (sin registros: campo vacío y «primera vez»).
- Con discos: barra, Smith y máquina de discos.
- Par de mancuernas («kg total» o «kg (par)»), peso corporal y AMRAP (Jimena 5-5).
- Lados con peso (Jimena 1-3 y 6-3, búlgara) y peso más tiempo (Braulio 5-8, caminata de granjero).
- Deload y reinicio.
- Swap activo y variante riesgosa.
- Con y sin nota.
- Descanso corriendo y terminado.
- Todas las series hechas («Siguiente ejercicio»).

## Superset y biserie (paso 3, hecho: v20)
Maqueta: `superset-oscuro.png` y `superset-claro.png`. Funciones: `renderSupersetWorkout`, `buildSSTable`, `_ssBloqueHtml` y `_rondaPar`.

**Arriba:** ícono «superset» de 20 en `--t2`, con dos líneas:
- «Superset, ronda 2 de 4» en 15/20 600.
- Las reglas de descanso en 13/18 `--t2`, sacadas de `getSupersetConfig`:
  - Superset: «15 s entre A y B, 60 s entre rondas».
  - Biserie: «Sin descanso entre A y B, 45 s entre rondas».
  - Son los segundos que de verdad corren (en deload cambian). Al terminar: «Superset completo» o «Biserie completa».

**Bloques A y B:** tarjeta grande con relleno de 12.
- La letra va en un cuadro de 28 con radio 8, sobre `--s2`, en 15/800.
- El nombre va en 17/22 700.
- Debajo, «4 series de 15–20 reps» y la indicación (ícono de 14 en `--acc` y etiqueta en `--t1`).
- A la derecha, el lápiz (`.ic-btn`, `aria-label="Editar <nombre>"`).
- Después, el peso sugerido en una línea de 13/18 `--t2` («Sugerido 45–47.5 kg por brazo, 75–80 % de tu 1RM estimado…», que salta en las comas) y la tabla compacta: con par de mancuernas, el encabezado dice «kg (par)».
- Se resalta una sola fila, la que toca en el par. La del otro ejercicio se puede marcar igual.
- Filas con tiempo: columnas «Meta» y «Tiempo». La que toca lleva −15 s · Iniciar · +15 s; al correr, el reloj toma el lugar de «Iniciar» y «Reiniciar» sale arriba.
- «Forma y errores» trae dentro el nombre en inglés y los músculos, y sigue abierta al repintar.

**Banner:** «Descanso entre rondas» o «Descanso» según toque, y «Sigue A, serie 2 de 4».

Reglas:
- Sin la caja «MI NOTA · Tap para agregar» cuando no hay nota.
- Sin el nombre en inglés del ejercicio anterior.
- La leyenda de riesgo sigue bajo el nombre (`_ssRiskNoteHtml`).
- La tarjeta de discos va debajo de B y lleva siempre la letra del ejercicio al que tocan.

**Estados:**
- Superset normal: 15 s y 60 s.
- Biserie: 0 s y 45 s.
- Par no adyacente (3-4 con 3-7, 6-5 con 6-7).
- Biserie con tiempo y lados (6-8 con 6-9, plancha lateral).
- Discos dentro del superset.
- La última ronda.

## Timers, calentamiento y enfriamiento (paso 4, hecho: v21)
Maqueta: `timer-listo-*` y `timer-corriendo-*`. Funciones: `renderWorkoutHold` (plancha y holds del entreno), `renderPhaseTimer` y `renderHoldTracker` (calentamiento y enfriamiento), y `renderTimeAndWeightTable`. El timer es uno solo: `_timerHtml` y `_moverTimer`.

- Orden de arriba abajo:
  1. Encabezado.
  2. Título, con la indicación junto al nombre en inglés.
  3. Cifras: «3 × 2 · series y lados», «30–40 s · por serie» y «0:45 · descanso».
  4. Cuadrícula de series por lado.
  5. El timer: «Serie 3, lado derecho», aro de 184, −15 s y +15 s, «Iniciar» o «Reiniciar», y la línea de ayuda. No queda pegado abajo como en la maqueta: después van los músculos y «Forma y errores».
- Cuenta regresiva 3-2-1 (`#countdown-overlay`): fondo `--bg` casi opaco, «Prepárate» en 17/22 600 `--t2`, el número en num de 160 y «¡Ya!» en `--acc`.
- `renderTimeAndWeightTable` (peso más tiempo) usa los mismos campos y el mismo timer; cada serie hecha lleva su «Deshacer».
- **Calentamiento y enfriamiento** (sin maqueta; `_pintarPaso`), de arriba abajo: encabezado, título, chip «Isométrico…», instrucción en 15/20, dato en 13/18 `--t3`, la acción (el timer, o una tarjeta grande con las reps en num 28/34), «Sin banda», músculos, nota y «Forma y errores», que aquí sale abierta. Fijo abajo, el botón de avance.
- **Estados:** listo, corriendo y terminado; con y sin lados; paso de calentamiento con tiempo y sin él (reps); deload (tiempo al 70 %).

## Config (paso 6, hecho: v24)
Sin maqueta. HTML de `#screen-config`; lo llenan `_loadProfileSection`, `loadApariencia`, `loadConfigGrupo2`, `loadConfigGrupo3`, `_pintarMuestras` y `_pintarDatos`.
- Encabezado `.cab` y seis secciones en tarjeta grande, cerradas al entrar: Perfil (dice cuál está activo sin abrirla), Entrenamiento, Descansos y sonido, Apariencia, Datos y App. La que se abre queda a la vista.
- Cada fila (`.cfg-row`): nombre en 15/20 600, explicación en 13/18 `--t2` y su control (opciones, interruptor o campo), siempre de 44 o más.
- Tema: una miniatura de la app por opción. Acento: círculos con el relleno (`--acc-fill`) de su fila en el tema activo.
- Datos: exportar, «Borrar los registros de <perfil>» (`resetAllData`; apagado con un entreno en curso, y dice por qué) y «Borrar todo» (`confirmarReset`).
- No cambia qué se guarda.

## Día, cardio, final y análisis (paso 7a, hecho: v25)
Sin maqueta. Funciones: `openDay`, `_filaExDiaHtml`, `_pintarPasosDia`, `_notaPaso`, `_setupCardioModalForPhase`, `_paintCardioInterval`, `finishWorkout`, `_recordsDeHoy` y `showNutrition`.
- **Día** (`#screen-day`): disco de 48 con nombre, músculos y «Última vez»; tarjeta de fase (la que de verdad aplica); calentamiento y enfriamiento plegados; los ejercicios en una lista con series, reps, el descanso que de verdad corre y su pareja de superset; «Empezar» fijo abajo.
- **Cardio:** hoja con opciones de 64 (`.cm-op`) y el aviso de deload con el ícono «info». El timer es el grande del sistema (`_timerHtml`, `_moverTimer`) y la intensidad va en texto («Pulso de 120–130 por minuto»).
- **Final** (`#done-sc`): el 🏆 se queda porque celebra. Día con su disco, cifras, récords del entreno y recomendaciones en `.fin-lista`; los botones, fijos abajo.
- **Análisis** (`#screen-nutrition`): tarjetas con la duración y los incrementos sugeridos. La regla de doble progresión sale una sola vez.

## Historial, calendario y récords (paso 7b, hecho: v26)
Sin maqueta. Funciones: `renderHistory`, `_pintarSeleccion`, `showWorkoutDetail`, `_serieTxt`, `renderCalendar`, `buildMonthGrid`, `_renderWeekPanel`, `openWeekOverrideMenu` y `renderPRs`.
- Abren desde arriba (`showScreen`). Al volver de un detalle, la lista sigue donde estaba.
- **Historial:** `.cab` con «Seleccionar», dos cifras (`.cifras-2`) y filas de 64 (`.hist-fila`): disco de 44, nombre, fecha y duración, y el volumen a la derecha.
  - La fase es el título de cada grupo: «Hipertrofia, semana 3», «Deload, elegida en Config» o, en registros viejos, «Sin fase guardada».
  - «Parcial · 82 %» en chip neutro.
  - Al seleccionar, toda la fila marca su casilla y «Borrar seleccionados» queda fijo abajo.
- **Detalle** (`#workout-detail-modal`): disco de 48, fecha y fase, dos cifras y una tarjeta por ejercicio, con sus series en renglones: «1 · 45 kg × 10», «40 s», «40 s con 60 kg», «12 reps» o «15 reps (AMRAP)».
- **Calendario:** tres cifras, «¿Qué llevo esta semana?», el mes en curso, el anterior y, al final, el color de cada día.
  - Celdas de 44. Día entrenado: fondo `--s2`, número en `--t1` 700 y un punto de 8 con el color de su día. Hoy: aro de 2 px `--acc`.
- **Semana** (`#week-panel-modal`) y **marcar un día** (`#week-override-menu`): hojas con filas de 56 y opciones de 64 que dicen qué hacen.
- **Récords:** una tarjeta `.fin-lista` con nombre y peso × reps. La fecha del récord no se guarda.

## Hoja de edición, diálogos y avisos (paso 7c, hecho: v27)
Sin maqueta. Funciones: `openExerciseEditSheet`, `renderEquipmentItemHTML`, `renderSwapSectionInSheet`, `renderSwapItemHTML`, `_hojaSobreTeclado`, `showConfirm`, `showInfoRevertModal` y `_showSwapToast`.
- **Hoja de edición** (`#exercise-edit-sheet`): `.hoja` con el nombre y ✕ de 44. Secciones «Equipo», «Nota» y «Cambiar ejercicio», con título en 15/20 600. Abre siempre desde arriba.
  - Opciones en tarjetas de 56 o más (`.ees-op`) sobre `--s2`. La activa lleva aro de 2 px `--acc` y ✓. La leyenda de riesgo va en `--danger`, con su ⚠️.
  - Al tocar un ejercicio se abre ahí mismo, con la nota del coach y sus botones, uno junto al otro: «Solo hoy» y «En mi rutina». Con un entreno en curso queda uno solo, «Cambiar solo hoy».
  - Nota: el campo, «Guardar» (`.btn-pri`) y, si hay algo guardado, «Borrar nota» (`.btn-peligro`). Con el teclado abierto, la hoja ocupa lo que se ve y deja «Guardar» a la vista.
- **Diálogos** (`showConfirm` e `#info-revert-modal`): `.dialogo` con ícono de 28, título en 17/22 700, texto en 15/20 `--t2` que respeta los saltos de línea y botones de 52.
  - Cada llamada manda su emoji y `CONFIRM_ICONOS` lo cambia por su ícono de línea. Solo 💪 se queda como emoji, porque celebra.
  - El botón de aceptar va en acento. Va en rojo (`.dlg-peligro`, letra `--danger-on`) si su texto dice borrar o descartar (`CONFIRM_PELIGRO`).
- **Avisos** (`#swap-toast`, `.toast`): arriba, con fondo `--t1`, letra `--bg` e ícono; el de riesgo, en `--danger`.
- **Agua** (`#water-reminder`): tarjeta con el ícono «agua» y «Listo».
## Pendiente
- La barra de estado del iPhone en tema claro: `apple-mobile-web-app-status-bar-style` solo se lee al abrir la app.

## Imágenes de ejercicios (paso 4.4, cuando lleguen)
- Miniatura de 56×56 con radio 12 a la izquierda del título en Entreno, Timer, Calentamiento y Enfriamiento.
- De 44×44 en cada bloque del superset, con su letra encima.
- De 40×40 en las listas de cambio de ejercicio y de equipo.
- Al tocarla se abre «Forma y errores» con la imagen a todo lo ancho.
- **Sin imagen no queda hueco:** la pantalla se ve como en la maqueta.
- Archivos en `img/ex/<id>.webp`, lista `EX_FOTOS` y la imagen del ejercicio resuelto (respeta los swaps).
- Caché propia en el SW (`gym-braulio-img`), que no se borra al subir de versión.
- Lo integra un prompt propio, después del piloto.
