# SPEC 03 — Salida escalonada de los fantasmas

> **Estado:** Implementada
> **Depende de:** SPEC 02
> **Fecha:** 2026-08-11
> **Objetivo:** Escalonar la salida de la pen para que cada fantasma se libere
> con su retardo fijo, deambulando dentro de la pen mientras espera su turno.

## Alcance

**Dentro:**

- Retardos fijos por personalidad, base 1 s a 60 fps (el bucle usa
  `requestAnimationFrame`, 1 s = 60 frames): `chaser` 0, `ambusher` 60,
  `flanker` 120, `shy` 180.
- Un fantasma en la pen que aún no tiene el turno deja de apuntar a la salida
  (SPEC 02) y deambula por el interior sin traspasar la puerta.
- La liberación es por tiempo: en cuanto se cumple su retardo pasa a
  comportarse exactamente como SPEC 02 (sale por la puerta y mantiene su
  personalidad fuera).
- El escalonamiento se reinicia cada vez que `resetPositions` devuelve a los
  fantasmas a la pen (vida perdida) o al crear partida.

**Fuera (spec futura):**

- Liberación por dót comidos (alternativa clásica, candado con la futura spec
  de dót de poder).
- Retardos que cambian con el nivel o la dificultad.
- Modo "ojos" de vuelta a la pen tras ser comido.

## Modelo de datos

`game.js` — nueva constante con el retardo por personalidad:

```js
// Retardo de salida en frames (1 s = 60 frames con requestAnimationFrame).
const RELEASE_DELAY = {
  chaser: 0, ambusher: 60, flanker: 120, shy: 180,
};
```

`createGame` — contador de frames y estado de liberación por fantasma:

```js
const game = {
  frame: 0,
  ghosts: [ /* ...{ kind, released: false, releaseAt: RELEASE_DELAY[ kind ] } */ ],
};
```

`ghostTarget` — el override de SPEC 02 queda condicionado al turno:

```js
function ghostTarget( game, g ) {
  if ( inPen( g ) ) {
    if ( !g.released ) return { x: 14, y: 14 }; // deambula dentro de la pen
    return { x: PEN_EXIT.x, y: PEN_EXIT.y };
  }
  // ...personalidades de SPEC 01
}
```

El centro `{ x: 14, y: 14 }` está dentro de la pen; el decider por distancia
Manhattan lo mantiene dentro (cualquier paso hacia la puerta aleja del centro
y pierde la votación), así garantiza que no cruza antes de tiempo con la lógica
existente.

## Plan de implementación

1. `game.js`: añadir `RELEASE_DELAY`, `game.frame` (incremento en `update`),
   `released`/`releaseAt` por fantasma en `createGame` y su liberación por
   tiempo en `moveGhost`; `resetPositions` resetea `frame`, `released` y
   `releaseAt`. Verificación: comportamiento idéntico a SPEC 02 (aún no hay
   gating, todo sale al instante).
2. `game.js`: condicionar `ghostTarget` — sin turno dentro de la pen, objetivo
   centro (deambula sin salir); con turno, salida de SPEC 02. Verificación:
   simulación devuelve chaser ~frame 0, ambusher ~60, flanker ~120, shy ~180,
   ninguno cruza la puerta antes de su turno y tras reset se repite.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola (`node --check` limpio).
- [ ] Cada ciclo de relección sale chaser ~frame 0, ambusher ~60 (±15),
      flanker ~120 (±15) y shy ~180 (±15), medido con Pacman quieto abajo.
- [ ] Un fantasma sin turno se mantiene dentro de la pen (no traspasa la
      puerta) y se mueve (deambula, no está detenido).
- [ ] La posición de Pacman no adelanta la liberación: con Pacman parado en su
      inicio el escalonado se cumple igual.
- [ ] Tras perder una vida los fantasmas vuelven a la pen y el escalonamiento
      se repite desde el inicio.
- [ ] Un fantasma ya liberado sale por la puerta y conserva su personalidad
      fuera de la pen (SPEC 02 intacto).

## Decisiones

- **Sí:** retardos fijos base 1 s por personalidad. Predecibles y fáciles de
  verificar en simulación.
- **Sí:** gating dentro de `ghostTarget` reutilizando el centro de la pen como
  objetivo de deambulo. Encaja con el decider Manhattan y no añade trazado.
- **Sí:** reinicio del escalonado en cada vida; basta resetear `game.frame` y
  los flags en `resetPositions`, que ya se llama al perder vida.
- **No:** liberación por dót comidos. Depende del progreso y choca con la
  futura spec de dót de poder; más estado para algo que no pedimos.
- **No:** retardos por nivel o dificultad (no hay niveles aún).
- **No:** modo "ojos" de vuelta a la pen (spec futura de comidas/vidas).

## Riesgos

| Riesgo                            | Mitigación                                                     |
| --------------------------------- | -------------------------------------------------------------- |
| FPS variable (rAF no es 60 exactos) | Los retardos están aislados en `RELEASE_DELAY`; ajustar la base no toca la lógica. |
| Empates al deambular hacia el centro (órbitas) | El centro está dentro de la pen; una órbita es válida y se comprueba con la simulación del paso 2. |

## Lo que **no** entra en esta spec

- Liberación por dót comidos, retardos escalados por nivel, modo "ojos" ni
  ninguna mecánica de vuelta a la pen tras ser comido. Cada uno va a su propia
  spec si llega.