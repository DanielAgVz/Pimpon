const canvas = document.getElementById('pong');
const ctx = canvas.getContext('2d');
const scoreLeftEl = document.getElementById('score-left');
const scoreRightEl = document.getElementById('score-right');
const messageEl = document.getElementById('message');
const timerEl = document.getElementById('timer');
const menuScreen = document.getElementById('menu-screen');
const gameScreen = document.getElementById('game-screen');
const menuForm = document.getElementById('menu-form');
const nameLeftInput = document.getElementById('name-left');
const nameRightInput = document.getElementById('name-right');
const winScoreSelect = document.getElementById('win-score');
const playerNameLeftEl = document.getElementById('player-name-left');
const playerNameRightEl = document.getElementById('player-name-right');
const menuBtn = document.getElementById('menu-btn');
const pipArea = document.getElementById('pip-area');
const pipBtn = document.getElementById('pip-btn');

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const PADDLE_WIDTH = 12;
const PADDLE_HEIGHT = 80;
const PADDLE_SPEED = 6;
const BALL_SIZE = 10;
const BALL_SPEED_INITIAL = 5;
const BALL_SPEED_MAX = 14;

let winScore = 11;
let nameLeft = 'Jugador 1';
let nameRight = 'Jugador 2';

const paddleLeft = {
  x: 24,
  y: HEIGHT / 2 - PADDLE_HEIGHT / 2,
  width: PADDLE_WIDTH,
  height: PADDLE_HEIGHT,
  dy: 0,
  score: 0,
};

const paddleRight = {
  x: WIDTH - 24 - PADDLE_WIDTH,
  y: HEIGHT / 2 - PADDLE_HEIGHT / 2,
  width: PADDLE_WIDTH,
  height: PADDLE_HEIGHT,
  dy: 0,
  score: 0,
};

const ball = {
  x: WIDTH / 2,
  y: HEIGHT / 2,
  size: BALL_SIZE,
  dx: 0,
  dy: 0,
  speed: BALL_SPEED_INITIAL,
};

let running = false;
let paused = false;
let gameOver = false;
let servingSide = Math.random() < 0.5 ? -1 : 1;
let rallyElapsedMs = 0;
let lastFrameTime = null;

const keys = {};

menuForm.addEventListener('submit', (e) => {
  e.preventDefault();
  nameLeft = nameLeftInput.value.trim() || nameLeftInput.placeholder;
  nameRight = nameRightInput.value.trim() || nameRightInput.placeholder;
  winScore = parseInt(winScoreSelect.value, 10);

  playerNameLeftEl.textContent = nameLeft;
  playerNameRightEl.textContent = nameRight;

  menuScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');

  resetMatch();
});

menuBtn.addEventListener('click', () => {
  if (pipWindow) pipWindow.close();
  gameScreen.classList.add('hidden');
  menuScreen.classList.remove('hidden');
  running = false;
  paused = false;
  gameOver = false;
});

function handleKeyDown(e) {
  if (gameScreen.classList.contains('hidden')) return;

  keys[e.code] = true;

  if (e.code === 'Space') {
    e.preventDefault();
    if (gameOver) {
      resetMatch();
    } else if (!running) {
      serve();
    }
  }

  if (e.code === 'KeyP' && running) {
    paused = !paused;
    messageEl.textContent = paused ? 'PAUSA' : '';
  }
}

function handleKeyUp(e) {
  keys[e.code] = false;
}

document.addEventListener('keydown', handleKeyDown);
document.addEventListener('keyup', handleKeyUp);

let pipWindow = null;
let pipOriginalParent = pipArea.parentElement;
let pipOriginalNextSibling = pipArea.nextSibling;

if (!('documentPictureInPicture' in window)) {
  pipBtn.disabled = true;
  pipBtn.title = 'No soportado en este navegador (usa Chrome o Edge)';
}

pipBtn.addEventListener('click', async () => {
  if (pipWindow) {
    pipWindow.close();
    return;
  }

  pipOriginalParent = pipArea.parentElement;
  pipOriginalNextSibling = pipArea.nextSibling;

  pipWindow = await documentPictureInPicture.requestWindow({ width: 360, height: 320 });

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('style.css', document.location.href).href;
  pipWindow.document.head.append(link);

  pipWindow.document.body.append(pipArea);
  pipWindow.document.addEventListener('keydown', handleKeyDown);
  pipWindow.document.addEventListener('keyup', handleKeyUp);

  pipBtn.textContent = 'Cerrar ventana flotante';

  pipWindow.addEventListener('pagehide', () => {
    if (pipOriginalNextSibling) {
      pipOriginalParent.insertBefore(pipArea, pipOriginalNextSibling);
    } else {
      pipOriginalParent.appendChild(pipArea);
    }
    pipWindow = null;
    pipBtn.textContent = 'Flotar ventana (PiP)';
  }, { once: true });
});

function serve() {
  ball.x = WIDTH / 2;
  ball.y = HEIGHT / 2;
  ball.speed = BALL_SPEED_INITIAL;
  const angle = (Math.random() * 0.6 - 0.3) * Math.PI;
  ball.dx = Math.cos(angle) * ball.speed * servingSide;
  ball.dy = Math.sin(angle) * ball.speed;
  running = true;
  messageEl.textContent = '';
}

function resetMatch() {
  paddleLeft.score = 0;
  paddleRight.score = 0;
  updateScoreboard();
  gameOver = false;
  paddleLeft.y = HEIGHT / 2 - PADDLE_HEIGHT / 2;
  paddleRight.y = HEIGHT / 2 - PADDLE_HEIGHT / 2;
  running = false;
  ball.dx = 0;
  ball.dy = 0;
  ball.x = WIDTH / 2;
  ball.y = HEIGHT / 2;
  messageEl.textContent = 'Pulsa ESPACIO para sacar';
  rallyElapsedMs = 0;
  updateTimer();
}

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function updateTimer() {
  timerEl.textContent = formatTime(rallyElapsedMs);
}

function updateScoreboard() {
  scoreLeftEl.textContent = paddleLeft.score;
  scoreRightEl.textContent = paddleRight.score;
}

function pointScored(side) {
  if (side === 'left') {
    paddleLeft.score += 1;
    servingSide = 1;
  } else {
    paddleRight.score += 1;
    servingSide = -1;
  }
  updateScoreboard();

  if (paddleLeft.score >= winScore || paddleRight.score >= winScore) {
    gameOver = true;
    running = false;
    const winner = paddleLeft.score > paddleRight.score ? nameLeft : nameRight;
    messageEl.textContent = `${winner} gana! Pulsa ESPACIO para reiniciar`;
    return;
  }

  running = false;
  ball.x = WIDTH / 2;
  ball.y = HEIGHT / 2;
  ball.dx = 0;
  ball.dy = 0;
  messageEl.textContent = 'Pulsa ESPACIO para sacar';
  rallyElapsedMs = 0;
  updateTimer();
}

function update() {
  if (!running || paused || gameOver) return;

  if (keys['KeyW']) paddleLeft.dy = -PADDLE_SPEED;
  else if (keys['KeyS']) paddleLeft.dy = PADDLE_SPEED;
  else paddleLeft.dy = 0;

  if (keys['ArrowUp']) paddleRight.dy = -PADDLE_SPEED;
  else if (keys['ArrowDown']) paddleRight.dy = PADDLE_SPEED;
  else paddleRight.dy = 0;

  paddleLeft.y = clamp(paddleLeft.y + paddleLeft.dy, 0, HEIGHT - paddleLeft.height);
  paddleRight.y = clamp(paddleRight.y + paddleRight.dy, 0, HEIGHT - paddleRight.height);

  ball.x += ball.dx;
  ball.y += ball.dy;

  if (ball.y <= 0) {
    ball.y = 0;
    ball.dy *= -1;
  } else if (ball.y + ball.size >= HEIGHT) {
    ball.y = HEIGHT - ball.size;
    ball.dy *= -1;
  }

  if (
    ball.dx < 0 &&
    ball.x <= paddleLeft.x + paddleLeft.width &&
    ball.x + ball.size >= paddleLeft.x &&
    ball.y + ball.size >= paddleLeft.y &&
    ball.y <= paddleLeft.y + paddleLeft.height
  ) {
    ball.x = paddleLeft.x + paddleLeft.width;
    bounceOffPaddle(paddleLeft);
  }

  if (
    ball.dx > 0 &&
    ball.x + ball.size >= paddleRight.x &&
    ball.x <= paddleRight.x + paddleRight.width &&
    ball.y + ball.size >= paddleRight.y &&
    ball.y <= paddleRight.y + paddleRight.height
  ) {
    ball.x = paddleRight.x - ball.size;
    bounceOffPaddle(paddleRight);
  }

  if (ball.x + ball.size < 0) {
    pointScored('right');
  } else if (ball.x > WIDTH) {
    pointScored('left');
  }
}

function bounceOffPaddle(paddle) {
  const relativeIntersect = (ball.y + ball.size / 2 - (paddle.y + paddle.height / 2)) / (paddle.height / 2);
  const bounceAngle = relativeIntersect * (Math.PI / 3);

  ball.speed = Math.min(ball.speed + 0.5, BALL_SPEED_MAX);
  const direction = paddle === paddleLeft ? 1 : -1;

  ball.dx = Math.cos(bounceAngle) * ball.speed * direction;
  ball.dy = Math.sin(bounceAngle) * ball.speed;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.strokeStyle = '#fff';
  ctx.setLineDash([10, 15]);
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2, 0);
  ctx.lineTo(WIDTH / 2, HEIGHT);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#fff';
  ctx.fillRect(paddleLeft.x, paddleLeft.y, paddleLeft.width, paddleLeft.height);
  ctx.fillRect(paddleRight.x, paddleRight.y, paddleRight.width, paddleRight.height);

  ctx.fillRect(ball.x, ball.y, ball.size, ball.size);
}

function loop(now) {
  if (lastFrameTime !== null) {
    const delta = now - lastFrameTime;
    if (running && !paused && !gameOver) {
      rallyElapsedMs += delta;
      updateTimer();
    }
  }
  lastFrameTime = now;

  update();
  draw();
  requestAnimationFrame(loop);
}

updateScoreboard();
updateTimer();
draw();
requestAnimationFrame(loop);
