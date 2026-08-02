const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const WebSocket = require('ws');

const PORT = process.env.PORT || 3001;

const WIDTH = 800;
const HEIGHT = 500;
const PADDLE_WIDTH = 12;
const PADDLE_HEIGHT = 80;
const PADDLE_SPEED = 6;
const BALL_SIZE = 10;
const BALL_SPEED_INITIAL = 5;
const BALL_SPEED_MAX = 14;
const PADDLE_LEFT_X = 24;
const PADDLE_RIGHT_X = WIDTH - 24 - PADDLE_WIDTH;
const MIN_WIN_SCORE = 1;
const MAX_WIN_SCORE = 50;

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
};

const options = {
    key: fs.readFileSync(path.join(__dirname, "certs", "localhost+1-key.pem")),
    cert: fs.readFileSync(path.join(__dirname, "certs", "localhost+1.pem"))
};

const server = https.createServer(options, (req, res) => {
  const filePath = path.join(__dirname, req.url === '/' ? '/online.html' : req.url);
  const ext = path.extname(filePath);

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocket.Server({ server });

const players = {};
const names = { left: null, right: null };
let winScore = 11;
let matchStarted = false;

function freeSide() {
  if (!players.left) return 'left';
  if (!players.right) return 'right';
  return null;
}

function bothConnected() {
  return !!players.left && !!players.right;
}

function bothNamed() {
  return !!names.left && !!names.right;
}

function createState() {
  return {
    paddleLeft: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, dy: 0, score: 0 },
    paddleRight: { y: HEIGHT / 2 - PADDLE_HEIGHT / 2, dy: 0, score: 0 },
    ball: { x: WIDTH / 2, y: HEIGHT / 2, dx: 0, dy: 0, speed: BALL_SPEED_INITIAL },
    running: false,
    paused: false,
    gameOver: false,
    winnerName: null,
    servingSide: Math.random() < 0.5 ? -1 : 1,
    rallyElapsedMs: 0,
  };
}

let state = createState();

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function currentMessage() {
  if (!bothConnected()) return 'Esperando al otro jugador...';
  if (!bothNamed()) return 'Esperando a que ambos jugadores pongan su nombre...';
  if (state.gameOver) return `${state.winnerName} gana! Pulsa ESPACIO para reiniciar`;
  if (state.paused) return 'PAUSA';
  if (!state.running) return 'Pulsa ESPACIO para sacar';
  return '';
}

function serveBall() {
  state.ball.x = WIDTH / 2;
  state.ball.y = HEIGHT / 2;
  state.ball.speed = BALL_SPEED_INITIAL;
  const angle = (Math.random() * 0.6 - 0.3) * Math.PI;
  state.ball.dx = Math.cos(angle) * state.ball.speed * state.servingSide;
  state.ball.dy = Math.sin(angle) * state.ball.speed;
  state.running = true;
  state.rallyElapsedMs = 0;
  matchStarted = true;
}

function resetMatch() {
  state = createState();
  matchStarted = false;
}

function pointScored(side) {
  if (side === 'left') {
    state.paddleLeft.score += 1;
    state.servingSide = 1;
  } else {
    state.paddleRight.score += 1;
    state.servingSide = -1;
  }

  if (state.paddleLeft.score >= winScore || state.paddleRight.score >= winScore) {
    state.gameOver = true;
    state.running = false;
    state.winnerName = state.paddleLeft.score > state.paddleRight.score ? names.left : names.right;
    return;
  }

  state.running = false;
  state.ball.x = WIDTH / 2;
  state.ball.y = HEIGHT / 2;
  state.ball.dx = 0;
  state.ball.dy = 0;
  state.rallyElapsedMs = 0;
}

function bounceOffPaddle(paddle, isLeft) {
  const relativeIntersect = (state.ball.y + BALL_SIZE / 2 - (paddle.y + PADDLE_HEIGHT / 2)) / (PADDLE_HEIGHT / 2);
  const bounceAngle = relativeIntersect * (Math.PI / 3);
  state.ball.speed = Math.min(state.ball.speed + 0.5, BALL_SPEED_MAX);
  const direction = isLeft ? 1 : -1;
  state.ball.dx = Math.cos(bounceAngle) * state.ball.speed * direction;
  state.ball.dy = Math.sin(bounceAngle) * state.ball.speed;
}

function update(dtMs) {
  if (!bothConnected()) return;
  if (!state.running || state.paused || state.gameOver) return;

  state.rallyElapsedMs += dtMs;

  state.paddleLeft.y = clamp(state.paddleLeft.y + state.paddleLeft.dy, 0, HEIGHT - PADDLE_HEIGHT);
  state.paddleRight.y = clamp(state.paddleRight.y + state.paddleRight.dy, 0, HEIGHT - PADDLE_HEIGHT);

  state.ball.x += state.ball.dx;
  state.ball.y += state.ball.dy;

  if (state.ball.y <= 0) {
    state.ball.y = 0;
    state.ball.dy *= -1;
  } else if (state.ball.y + BALL_SIZE >= HEIGHT) {
    state.ball.y = HEIGHT - BALL_SIZE;
    state.ball.dy *= -1;
  }

  if (
    state.ball.dx < 0 &&
    state.ball.x <= PADDLE_LEFT_X + PADDLE_WIDTH &&
    state.ball.x + BALL_SIZE >= PADDLE_LEFT_X &&
    state.ball.y + BALL_SIZE >= state.paddleLeft.y &&
    state.ball.y <= state.paddleLeft.y + PADDLE_HEIGHT
  ) {
    state.ball.x = PADDLE_LEFT_X + PADDLE_WIDTH;
    bounceOffPaddle(state.paddleLeft, true);
  }

  if (
    state.ball.dx > 0 &&
    state.ball.x + BALL_SIZE >= PADDLE_RIGHT_X &&
    state.ball.x <= PADDLE_RIGHT_X + PADDLE_WIDTH &&
    state.ball.y + BALL_SIZE >= state.paddleRight.y &&
    state.ball.y <= state.paddleRight.y + PADDLE_HEIGHT
  ) {
    state.ball.x = PADDLE_RIGHT_X - BALL_SIZE;
    bounceOffPaddle(state.paddleRight, false);
  }

  if (state.ball.x + BALL_SIZE < 0) {
    pointScored('right');
  } else if (state.ball.x > WIDTH) {
    pointScored('left');
  }
}

function broadcast() {
  const payload = JSON.stringify({
    type: 'state',
    paddleLeftY: state.paddleLeft.y,
    paddleRightY: state.paddleRight.y,
    scoreLeft: state.paddleLeft.score,
    scoreRight: state.paddleRight.score,
    ballX: state.ball.x,
    ballY: state.ball.y,
    running: state.running,
    paused: state.paused,
    gameOver: state.gameOver,
    rallyElapsedMs: state.rallyElapsedMs,
    message: currentMessage(),
    names,
    winScore,
    matchStarted,
    playersConnected: { left: !!players.left, right: !!players.right },
  });

  for (const side of ['left', 'right']) {
    if (players[side] && players[side].readyState === WebSocket.OPEN) {
      players[side].send(payload);
    }
  }
}

let lastTickTime = Date.now();

setInterval(() => {
  const now = Date.now();
  const dtMs = now - lastTickTime;
  lastTickTime = now;

  update(dtMs);
  broadcast();
}, 1000 / 60);

wss.on('connection', (ws) => {
  const side = freeSide();

  if (!side) {
    ws.send(JSON.stringify({ type: 'full' }));
    ws.close();
    return;
  }

  players[side] = ws;
  ws.side = side;
  ws.send(JSON.stringify({ type: 'welcome', side }));

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    const paddle = ws.side === 'left' ? state.paddleLeft : state.paddleRight;

    if (msg.type === 'move') {
      paddle.dy = msg.up ? -PADDLE_SPEED : msg.down ? PADDLE_SPEED : 0;
    } else if (msg.type === 'setName') {
      const trimmed = (typeof msg.name === 'string' ? msg.name : '').trim().slice(0, 20);
      names[ws.side] = trimmed || (ws.side === 'left' ? 'Jugador Izquierdo' : 'Jugador Derecho');
    } else if (msg.type === 'setWinScore') {
      if (!matchStarted) {
        const value = parseInt(msg.value, 10);
        if (Number.isFinite(value) && value >= MIN_WIN_SCORE && value <= MAX_WIN_SCORE) {
          winScore = value;
        }
      }
    } else if (msg.type === 'serve') {
      if (state.gameOver) {
        resetMatch();
      } else if (!state.running && bothConnected() && bothNamed()) {
        serveBall();
      }
    } else if (msg.type === 'togglePause') {
      if (state.running) state.paused = !state.paused;
    }
  });

  ws.on('close', () => {
    if (players[side] === ws) {
      delete players[side];
    }
    names[side] = null;
    state = createState();
    matchStarted = false;
  });
});

server.listen(PORT, () => {
  const nets = os.networkInterfaces();
  console.log('Servidor Pong escuchando en el puerto', PORT);
  console.log('Comparte una de estas direcciones con tu companero (misma red WiFi/LAN):');
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  https://${net.address}:${PORT}`);
      }
    }
  }
  console.log(`Tu mismo puedes abrir: https://localhost:${PORT}`);
});
