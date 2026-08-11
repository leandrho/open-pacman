# SPEC 02 — Salida de los fantasmas de la pen

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-08-11
> **Objetivo:** Ayudar a los fantasmas a salir de la pen guiándolos por la
> puerta, sin alterar sus personalidades una vez fuera.

## Alcance

**Dentro:**

- Regla permanente y geométrica: un fantasma que esté dentro de la pen
  (celdas `x in [11,16]`, `y in [13,15]`) orienta sus decisiones hacia un
  waypoint encima de la puerta hasta traspasarla.
- Si un fantasma vuelve a entrar por la puerta, la regla vuelve a aplicarse
  y lo saca de nuevo.
- Fuera de la pen, cada fantasma conserva su personalidad de SPEC 01
  (`chaser`, `ambusher`, `flanker`, `shy`) sin ninguna alteración.

**Fuera (spec futura):**

- Salida escalonada con contadores/timers (ya anunciada como futura en
  SPEC 01).
- Modo "ojos" de vuelta a la pen ni comidas de fantasmas.
- Cambiar la geometría de la pen ni la puerta.

## Modelo de datos

`maze.js` — nueva constante con la caja de la pen y el waypoint de salida:

```js
// Caja interior de la pen. La única salida es la puerta de la fila 12.
const PEN_RECT = { x0: 11, y0: 13, x1: 16, y1: 15 };
// Casilla justo encima de la puerta (cols 13-14): hacia aquí se dirige
// un fantasma que esté dentro de la pen.
const PEN_EXIT = { x: 13, y: 11 };
```

`game.js` — nuevo predicado junto a `ghostTarget`:

```js
function inPen( g ) {
  const x = Math.round( g.x );
  const y = Math.round( g.y );
  return x >= PEN_RECT.x0 && x <= PEN_RECT.x1 && y >= PEN_RECT.y0 && y <= PEN_RECT.y1;
}
```

Y `ghostTarget` devuelve el waypoint antes de aplicar la personalidad:

```js
function ghostTarget( game, g ) {
  if ( inPen( g ) ) return { x: PEN_EXIT.x, y: PEN_EXIT.y };
  // ...resto de personalidades de SPEC 01
}
```

No se introduce estado de "liberado" por fantasma: la pen se detecta por
geometría, así la regla es implícitamente permanente y auto-resetea.

## Plan de implementación

1. `maze.js`: exponer `PEN_RECT` y `PEN_EXIT` en `window`. Verificación: el
   juego sigue cargando (los fantasmas aún no salen).
2. `game.js`: añadir `inPen` y el override al inicio de `ghostTarget`.
   Verificación: los 4 fantasmas salen de la pen por la puerta y luego actúan
   con su personalidad normal.

## Criterios de aceptación

- [ ] Al abrir `src/index.html` el juego carga sin errores en la consola.
- [ ] Los 4 fantasmas salen por la puerta en la primera partida aunque Pacman
      se quede quieto en su inicio (posición 13,23, por debajo de la pen).
- [ ] Un fantasma que vuelve a entrar por la puerta (p.ej. al pasar Pacman por
      la fila 11) se vuelve a orientar a la salida y sale de nuevo.
- [ ] Fuera de la pen, cada fantasma sigue su personalidad: el rojo persigue,
      el naranja huye a su esquina si Pacman está a <8 celdas, etc.
- [ ] Con un fantasma en la pen, la posición de Pacman no cambia la decisión
      de ese fantasma: sigue saliendo.

## Decisiones

- **Sí:** regla permanente por geometría, sin flag de "liberado". Evita
  estados que desincronizar ante reinicios y cubre la reentrada gratis.
- **Sí:** waypoint `{ x: 13, y: 11 }` como override del objetivo en
  `ghostTarget`. Reutiliza el decider Manhattan de SPEC 01 sin tocarlo.
- **No:** ruta literal celda a celda hasta la puerta. Más fiel al original
  pero más código y acoplado a una geometría fija.
- **No:** salida escalonada con timers. Spec propia cuando llegue, como quedó
  registrado en SPEC 01.
- **No:** bloquear la puerta contra la reentrada. La regla permanente ya los
  vuelve a sacar; el modo "ojos" de gestión de la pen es otra spec.

## Riesgos

| Riesgo                          | Mitigación                                                     |
| ------------------------------- | -------------------------------------------------------------- |
| Empates en el decider dentro de la pen (zigzag al salir) | La pen es pequeña (3 filas) y el waypoint está sobre la puerta; los empates se rompen por el orden estable de `DIRS`. |
| `PEN_RECT`/`PEN_EXIT` acoplados a la geometría actual | Constantes centralizadas en `maze.js`; un futuro spec que mueva la pen las actualiza en un solo sitio. |

## Lo que **no** entra en esta spec

- Salida escalonada con contadores, modo "ojos", cambio de geometría de la
  pen ni nuevas mecánicas de vuelta a la pen. Cada uno, si llega, va a su
  propia spec.