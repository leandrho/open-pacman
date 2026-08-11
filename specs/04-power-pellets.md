# SPEC 04 — Power pellets y fantasmas comibles

> **Estado:** Implementado
> **Depende de:** SPEC 03
> **Fecha:** 2026-08-11
> **Objetivo:** Añadir 4 power pellets en las esquinas que, al comerlos, pongan a
> los fantasmas en modo asustado (azul, invertido y errático) durante 6 s para
> que Pac-Man pueda comérselos.

## Alcance

**Dentro:**

- 4 power pellets en las esquinas, reemplazando el dot de 10 pts de esas celdas:
  `(1,3)`, `(26,3)`, `(1,23)`, `(26,23)`. Dan **50 pts** y cuentan en
  `dotsRemaining` para ganar.
- Al comer un pellet, todos los fantasmas **fuera de la pen** invierten su
  dirección una vez.
- Modo asustado global de **6 s = 360 frames** (`FRIGHT_FRAMES`): los fantasmas
  fuera de la pen se pintan azules y se mueven erráticamente (elección aleatoria
  de dirección, sin perseguir).
- Comer un fantasma puntúa con la progresión clásica **200 → 400 → 800 → 1600**
  (combo reiniciado al comer el siguiente pellet).
- Un fantasma comido se **reinserta en su celda inicial de la pen** y sale de
  nuevo con la lógica de SPEC 03.
- Dentro de la pen, el escalonamiento y la salida de SPEC 02/03 **no cambian**;
  un fantasma en la pen jamás es comible ni azul.

**Fuera (spec futura):**

- Modo "ojos" animado de vuelta a la pen (ya anunciado en SPEC 01/02/03) y su
  temporizador de espera al reinsertarse.
- Velocidad reducida de fantasmas asustados (variaciones de velocidad, fuera
  desde SPEC 01).
- Puntuación mostrada como texto flotante, parpadeo tipo "garabato", efectos de
  sonido, ni pausa del temporizador.

## Modelo de datos

Nueva celda en `maze.js` — `parseTile( 'o' ) → 4`. Se cambian las 4 esquinas de
`MAZE_STR` (filas 3 y 23, cols 1 y 26) de `.` a `o`.

`game.js` — nuevas constantes y estado:

```js
// game.js
const FRIGHT_FRAMES = 360; // 6 s a 60 fps
const POWER_SCORE = 50;
const GHOST_SCORE = [ 200, 400, 800, 1600 ];

// createGame añade
powerUntil: 0,   // frame en que expira el modo comible
ghostCombo: 0,   // índice en GHOST_SCORE; se reinicia al comer un pellet
```

Reglas derivadas (sin estado extra por fantasma):

- `powerActive = game.frame < game.powerUntil`.
- Un fantasma es comible si `powerActive && !inPen( g )`.
- Al comer pellet: `powerUntil = frame + FRIGHT_FRAMES`, `ghostCombo = 0`, y cada
  fantasma con `!inPen` hace `g.dir = OPPOSITE[ g.dir ]`.
- Al comer fantasma: `score += GHOST_SCORE[ Math.min( ghostCombo, 3 ) ]`,
  `ghostCombo++`, y se reinserta: misma celda inicial de `GHOST_STARTS` (por
  `kind`), `dir = 'up'`, `released = false`, `releaseAt = frame + RELEASE_DELAY[ kind ]`.

## Plan de implementación

1. `maze.js` (celda `4`), `game.js` (comer `4`: +50 pts y `dotsRemaining--`) y
   `render.js` (pellet grande parpadeante). Verificación: los 4 pellets
   parpadean en las esquinas, se comen dando 50 pts y el juego sigue siendo
   ganable.
2. `game.js`: `FRIGHT_FRAMES`, `POWER_SCORE`, `GHOST_SCORE`, `powerUntil`/
   `ghostCombo` y la activación al comer pellet (inversión de los fuera de la
   pen). Verificación: tras comer un pellet los fantasmas fuera invierten; aún no
   cambian de aspecto.
3. `game.js` (`decideGhost` ramifica a elección aleatoria uniforme entre
   direcciones válidas sin 180°, igual que el fallback actual) y `render.js`
   (color azul para comibles). Verificación: los fantasmas comibles son azules y
   se mueven erráticos, no persiguen.
4. `game.js`: colisión en `update` — si `powerActive && !inPen( g )` se come al
   fantasma (puntuación por combo + reinserción en la pen); si no, pierde vida
   como ahora. Verificación: secuencia 200/400/800/1600 y reaparición del
   fantasma en la pen; sin power se sigue perdiendo vida.

## Criterios de aceptación

- [ ] `node --check` limpio en `maze.js`, `game.js` y `render.js`; el juego carga
      sin errores en la consola.
- [ ] Las 4 esquinas (filas 3 y 23, cols 1 y 26) muestran un pellet grande
      parpadeante.
- [ ] Comer un pellet suma 50 puntos y reduce `dotsRemaining`.
- [ ] Al comer un pellet, cada fantasma fuera de la pen invierte su dirección
      exactamente una vez.
- [ ] Durante el power (≤360 frames) los fantasmas fuera de la pen son azules y
      su trayectoria no coincide con la de perseguir a Pacman (erráticos).
- [ ] Colisionar con un fantasma comible otorga 200, 400, 800 y 1600 puntos en el
      mismo power, en ese orden.
- [ ] Un fantasma comido reaparece en su celda inicial de la pen y vuelve a salir
      por la puerta tras su retardo.
- [ ] A los 360 frames (~6 s) los fantasmas recuperan color y personalidad normal
      y vuelven a quitar vida al colisionar.
- [ ] Comer un segundo pellet reinicia la progresión de puntuación a 200.
- [ ] Un fantasma dentro de la pen, con power activo, no es azul ni comible y
      sigue la lógica de salida de SPEC 03.
- [ ] Sin power activo, la colisión con un fantasma resta una vida y resetea
      posiciones como hasta ahora.

## Decisiones

- **Sí:** celda `4` en la grilla con char `o`. Reutiliza el render y el conteo de
  `dotsRemaining` sin estructuras paralelas.
- **Sí:** poder global `powerUntil` en frames. Simple de verificar en simulación
  y aislado de la lógica de la pen.
- **Sí:** deambulo aleatorio uniforme respetando el bloqueo de 180° existente.
  `decideGhost` solo cambia la elección, no el movimiento.
- **Sí:** inversión única al activarse (sin flag persistente). No hay otra causa
  de inversión durante el poder.
- **Sí:** progresión 200/400/800/1600 con `ghostCombo` reiniciado por pellet.
  Clásica y verificable.
- **Sí:** reinserción a la pen con `releaseAt = frame + RELEASE_DELAY[ kind ]`,
  reutilizando el escalonado de SPEC 03 sin tocar su lógica de salida.
- **No:** modo "ojos" y espera al reinsertarse. Depende del sistema de vidas/pen
  futuro; un fantasma comido reaparece al instante en la pen.
- **No:** velocidad lenta asustada. Variaciones de velocidad están fuera desde
  SPEC 01.
- **No:** texto flotante de puntos, sonido, ni pausa del temporizador.

## Riesgos

| Riesgo                                                              | Mitigación                                                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Reinserción durante el power: un `chaser` (retardo 0) sale al instante y podría volver a ser comido en bucle | Comportamiento aceptado para el MVP; la spec futura de "ojos" añadirá la espera y el viaje animado. |
| FPS variable: los 6 s no son exactos con rAF                        | `FRIGHT_FRAMES` aislado; ajustar la base no toca la lógica.                                 |
| Empates o series raras en el deambulo aleatorio                     | Se reutiliza el orden estable de `DIRS` y el bloqueo de 180°, mismas garantías que el resto del movimiento. |

## Lo que **no** entra en esta spec

- Modo "ojos" animado, espera al reinsertarse, velocidad reducida asustada, texto
  flotante de puntos, sonidos, parpadeo de "garabato" ni pausa del temporizador
  del power. Cada uno, si llega, va a su propia spec.