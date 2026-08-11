// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame
const POWER_SCORE = 50;     // puntos por comer un power pellet (SPEC 04)
const FRIGHT_FRAMES = 360;  // duracion del modo asustado: 6 s a 60 fps
const GHOST_SCORE = [ 200, 400, 800, 1600 ]; // progresion por combo (SPEC 04)

const SHY_HOME = { x: 2, y: 29 }; // esquina del shy

// Retardo de salida en frames (1 s = 60 frames con requestAnimationFrame).
const RELEASE_DELAY = {
  chaser: 0,
  ambusher: 60,
  flanker: 120,
  shy: 180,
};

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 || v === 4 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    frame: 0,
    powerUntil: 0, // frame en que expira el modo comible (SPEC 04)
    ghostCombo: 0, // indice en GHOST_SCORE; se reinicia al comer un pellet
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEED,
      kind: g.kind,
      released: false,
      releaseAt: RELEASE_DELAY[ g.kind ],
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot (10 pts) o power pellet (50 pts, SPEC 04). Ambos cuentan para ganar.
    if ( grid[ p.y ][ p.x ] === 2 || grid[ p.y ][ p.x ] === 4 ) {
      const v = grid[ p.y ][ p.x ];
      grid[ p.y ][ p.x ] = 0;
      game.score += v === 4 ? POWER_SCORE : 10;
      game.dotsRemaining--;
      if ( v === 4 ) activatePower( game );
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

// Activa el modo asustado (SPEC 04): duracion fija, resetea el combo de
// puntuacion e invierte una vez a los fantasmas que esten fuera de la pen.
function activatePower( game ) {
  game.powerUntil = game.frame + FRIGHT_FRAMES;
  game.ghostCombo = 0;
  game.ghosts.forEach( ( g ) => {
    if ( !inPen( g ) ) g.dir = OPPOSITE[ g.dir ];
  } );
}

// Esta un fantasma dentro de la pen? Si, la regla de salida tiene prioridad
// sobre su personalidad y lo orienta hacia la puerta.
function inPen( g ) {
  const x = Math.round( g.x );
  const y = Math.round( g.y );
  return x >= PEN_RECT.x0 && x <= PEN_RECT.x1 && y >= PEN_RECT.y0 && y <= PEN_RECT.y1;
}

// Un fantasma esta en modo asustado (comible) si el poder esta activo y no
// está dentro de la pen (SPEC 04).
function isFrightened( game, g ) {
  return game.frame < game.powerUntil && !inPen( g );
}

// Objetivo de un fantasma segun su personalidad. Devuelve la celda (x,y)
// hacia la que orienta sus decisiones en cada cruce. Tipos:
//   chaser    persigue la casilla de Pacman (el agresivo)
//   ambusher  apunta 4 celdas por delante de la direccion de Pacman
//   flanker   refleja un punto 2 celdas por delante de Pacman respecto al chaser
//   shy       huye a su esquina si Pacman esta cerca (<8); si no, lo persigue
function ghostTarget( game, g ) {
  // Dentro de la pen: sin turno, deambula hacia el centro (jamás cruza la
  // puerta); con turno, se dirige a la salida (SPEC 02).
  if ( inPen( g ) ) {
    if ( !g.released ) return { x: 14, y: 14 };
    return { x: PEN_EXIT.x, y: PEN_EXIT.y };
  }

  const p = game.pacman;
  const px = Math.round( p.x );
  const py = Math.round( p.y );

  if ( g.kind === 'chaser' ) return { x: px, y: py };

  const d = DIRS[ p.dir ];
  if ( g.kind === 'ambusher' ) {
    return { x: px + d.x * 4, y: py + d.y * 4 };
  }

  if ( g.kind === 'flanker' ) {
    const ahead = { x: px + d.x * 2, y: py + d.y * 2 };
    const ref = game.ghosts.find( ( o ) => o.kind === 'chaser' ) || g;
    return { x: ahead.x * 2 - ref.x, y: ahead.y * 2 - ref.y };
  }

  // shy: distancia euclidea en celdas hasta Pacman.
  const dist = Math.hypot( g.x - px, g.y - py );
  if ( dist < 8 ) return { x: SHY_HOME.x, y: SHY_HOME.y };
  return { x: px, y: py };
}

function decideGhost( game, g ) {
  const grid = game.grid;

  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ '' + OPPOSITE[ g.dir ] ];

  // Modo asustado (SPEC 04): deambulo aleatorio uniforme entre las direcciones
  // validas, sin perseguir a nadie.
  if ( isFrightened( game, g ) ) {
    g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
    return;
  }

  // Elegir la direccion que minimiza la distancia Manhattan al objetivo.
  const t = ghostTarget( game, g );
  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    const nx = g.x + d.x;
    const ny = g.y + d.y;
    const dist = Math.abs( nx - t.x ) + Math.abs( ny - t.y );
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  g.dir = best;
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    // Liberacion por tiempo: cuando llega su frame, deja de esperar en la pen.
    if ( !g.released && game.frame >= g.releaseAt ) g.released = true;
    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.frame = 0;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    g.released = false;
    g.releaseAt = RELEASE_DELAY[ g.kind ];
  } );
}

// Come un fantasma asustado (SPEC 04): puntua con la progresion por combo y lo
// reinserta en su celda inicial de la pen para que salga de nuevo (SPEC 03).
function eatGhost( game, g ) {
  const idx = Math.min( game.ghostCombo, GHOST_SCORE.length - 1 );
  game.score += GHOST_SCORE[ idx ];
  game.ghostCombo++;
  const start = GHOST_STARTS.find( ( s ) => s.kind === g.kind ) || GHOST_STARTS[ 0 ];
  g.x = start.x;
  g.y = start.y;
  g.dir = 'up';
  g.released = false;
  g.releaseAt = game.frame + RELEASE_DELAY[ g.kind ];
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  game.frame++;
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  // Comerse un fantasma asustado (SPEC 04); si no lo esta, pierde una vida.
  for ( const g of game.ghosts ) {
    if ( collides( game.pacman, g ) ) {
      if ( isFrightened( game, g ) ) {
        eatGhost( game, g );
        continue;
      }
      game.lives--;
      if ( game.lives <= 0 ) {
        game.state = 'lost';
        return;
      }
      resetPositions( game );
      break;
    }
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
window.isFrightened = isFrightened;
