# SPEC 01 — Cuatro fantasmas con personalidades propias

> **Estado:** Implementado
> **Depende de:** (ninguna)
> **Fecha:** 2026-08-11
> **Objetivo:** Sustituir los dos fantasmas actuales por cuatro con personalidad
> propia (agresivo, emboscador, flanco y tímido), cada uno con su regla de
> decisión y su color.

## Alcance

**Dentro:**

- Cuatro fantasmas simultáneos con reglas de objetivo distintas:
  - `chaser` (rojo): persigue directamente la casilla de Pacman. El agresivo.
  - `ambusher` (rosa): apunta 4 casillas por delante de la dirección de Pacman.
  - `flanker` (cian): apunta al reflejo de un punto 2 casillas por delante de
    Pacman respecto a la posición del `chaser`.
  - `shy` (naranja): huye a la esquina inferior izquierda si Pacman está a
    menos de 8 casillas (distancia euclídea); si no, lo persigue.
- Color ligado a la personalidad (no a la posición en el array).
- Los 4 arrancan dentro de la pen y salen por la puerta en cuanto pueden.

**Fuera (spec futura):**

- Máquina de fases Scatter/Chase.
- Modo Frightened y dót de poder para comer fantasmas.
- Salida escalonada de la pen con contadores.
- Variaciones de velocidad ni modo "ojos" de vuelta a la pen.

## Modelo de datos

`maze.js` — `GHOST_STARTS` pasa a 4 entradas en fila dentro de la pen
(interior: fila 14, columnas 11-16):

```js
const GHOST_STARTS = [
  { x: 12, y: 14, kind: 'chaser' },
  { x: 13, y: 14, kind: 'ambusher' },
  { x: 14, y: 14, kind: 'flanker' },
  { x: 15, y: 14, kind: 'shy' },
];
```

`game.js` — nueva función que devuelve el objetivo por `kind`, y el decider
genérico elige la dirección (no opuesta, transitable) que minimiza la distancia
Manhattan al objetivo. El giro 180° solo queda como fallback en callejón.
Nueva constante `SHY_HOME` (esquina inferior izquierda, p.ej. `{ x: 2, y: 29 }`).
El `flanker`, si no hay `chaser`, usa su propia posición como referencia.

`render.js` — `GHOST_COLORS[ i ]` se sustituye por un mapa por `kind`:
`chaser '#ff0000', ambusher '#ffb8ff', flanker '#00ffff', shy '#ffb852'`.

## Plan de implementación

1. `maze.js`: ampliar `GHOST_STARTS` a las 4 personalidades. El juego sigue
   corriendo (aún deciden igual).
2. `game.js`: refactorizar `decideGhost` — eliminar `hunter`/`random`, añadir
   `ghostTarget( game, g )` por `kind` y el decider por distancia Manhattan.
   Verificación: el rojo termina colisionando con un Pacman quieto.
3. `render.js`: mapear color por `kind` con fallback rojo. Verificación: 4
   colores distintos estables al reiniciar.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola y muestra 4 fantasmas a la vez.
- [ ] Los 4 colores son distintos (rojo, rosa, cian, naranja) y estables al
      reiniciar partida.
- [ ] Con Pacman parado, el rojo reduce su distancia hasta colisionar.
- [ ] Al invertir la dirección de Pacman, el rosa reacciona distinto que el rojo
      (objetivo 4 casillas por delante).
- [ ] Cambiar la trayectoria del rojo cambia la del cian (objetivo reflejado).
- [ ] Colocando a Pacman a <8 casillas del naranja, este se aleja hacia la
      esquina inferior izquierda.
- [ ] Los 4 salen de la pen por la puerta y no hacen giros de 180° salvo en
      callejón sin salida.

## Decisiones

- **Sí:** las 4 personalidades clásicas, con distancia Manhattan al objetivo
  (consistente con el `hunter` actual).
- **Sí:** todos en la pen y salida inmediata. El decider por distancia los
  saca por la puerta de forma natural.
- **Sí:** color por `kind` en `render.js` para identidad visual clara.
- **No:** máquina Scatter/Chase. Sin dót de poder no aporta y duplica la
  lógica; spec propia si llega.
- **No:** salida escalonada con timers ni velocidades por fantasma.

## Riesgos

| Riesgo                                  | Mitigación                                                    |
| --------------------------------------- | ------------------------------------------------------------- |
| Punto objetivo del `ambusher`/`flanker` fuera del laberinto o en túnel | La heurística Manhattan solo orienta la decisión; el giro no se atasca. |
| `flanker` quedar huérfano si se elimina el `chaser` | Fallback documentado: se usa a sí mismo como referencia.      |

## Lo que **no** entra en esta spec

- Fases Scatter/Chase, modo Frightened, dót de poder, salida escalonada,
  velocidades distintas y modo "ojos". Cada uno, si llega, va a su propia spec.