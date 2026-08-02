const canvas = document.getElementById('pong');
const ctx = canvas.getContext('2d');
const scoreLeftEl = document.getElementById('score-left');
const scoreRightEl = document.getElementById('score-right');
const messageEl = document.getElementById('message');
const statusEl = document.getElementById('status');
const timerEl = document.getElementById('timer');
const myNameInput = document.getElementById('my-name');
const winScoreSelect = document.getElementById('win-score');
const playerNameLeftEl = document.getElementById('player-name-left');
const playerNameRightEl = document.getElementById('player-name-right');
const pipArea = document.getElementById('pip-area');
const pipBtn = document.getElementById('pip-btn');

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const PADDLE_WIDTH = 12;
const PADDLE_HEIGHT = 80;
const BALL_SIZE = 10;
const PADDLE_LEFT_X = 24;
const PADDLE_RIGHT_X = WIDTH - 24 - PADDLE_WIDTH;

let mySide = null;
let latestState = null;

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
const ws = new WebSocket(`${protocol}://${location.host}`);

ws.addEventListener('open', () => {
  statusEl.textContent = 'Conectado. Esperando asignación de lado...';
});

ws.addEventListener('close', () => {
  statusEl.textContent = 'Desconectado del servidor.';
});

ws.addEventListener('error', () => {
  statusEl.textContent = 'Error de conexión. ¿Está el servidor arrancado?';
});

function sendName() {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: 'setName', name: myNameInput.value }));
}

myNameInput.addEventListener('blur', sendName);
myNameInput.addEventListener('keydown', (e) => {
  if (e.code === 'Enter') {
    e.preventDefault();
    sendName();
    myNameInput.blur();
  }
});

winScoreSelect.addEventListener('change', () => {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: 'setWinScore', value: parseInt(winScoreSelect.value, 10) }));
});

ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);

  if (msg.type === 'welcome') {
    mySide = msg.side;
    statusEl.textContent = `Eres el jugador ${mySide === 'left' ? 'IZQUIERDO' : 'DERECHO'}`;
  } else if (msg.type === 'full') {
    statusEl.textContent = 'Sala llena (ya hay 2 jugadores). Inténtalo más tarde.';
  } else if (msg.type === 'state') {
    latestState = msg;
    scoreLeftEl.textContent = msg.scoreLeft;
    scoreRightEl.textContent = msg.scoreRight;
    messageEl.textContent = msg.message;

    playerNameLeftEl.textContent = msg.names.left || 'Jugador Izquierdo';
    playerNameRightEl.textContent = msg.names.right || 'Jugador Derecho';
    timerEl.textContent = formatTime(msg.rallyElapsedMs);

    if (document.activeElement !== winScoreSelect) {
      winScoreSelect.value = String(msg.winScore);
    }
    winScoreSelect.disabled = msg.matchStarted;

    if (mySide) {
      const waiting = !msg.playersConnected.left || !msg.playersConnected.right;
      statusEl.textContent = waiting
        ? `Eres el jugador ${mySide === 'left' ? 'IZQUIERDO' : 'DERECHO'} — esperando al otro jugador...`
        : `Eres el jugador ${mySide === 'left' ? 'IZQUIERDO' : 'DERECHO'}`;
    }
  }
});

const keys = {};
let lastUp = null;
let lastDown = null;

function sendMove() {
  if (ws.readyState !== WebSocket.OPEN) return;
  const up = !!(keys['KeyW'] || keys['ArrowUp']);
  const down = !!(keys['KeyS'] || keys['ArrowDown']);
  if (up !== lastUp || down !== lastDown) {
    lastUp = up;
    lastDown = down;
    ws.send(JSON.stringify({ type: 'move', up, down }));
  }
}

function handleKeyDown(e) {
  if (document.activeElement === myNameInput || document.activeElement === winScoreSelect) return;

  keys[e.code] = true;

  if (e.code === 'Space') {
    e.preventDefault();
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'serve' }));
  } else if (e.code === 'KeyP') {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'togglePause' }));
  }

  sendMove();
}

function handleKeyUp(e) {
  if (document.activeElement === myNameInput || document.activeElement === winScoreSelect) return;
  keys[e.code] = false;
  sendMove();
}

document.addEventListener('keydown', handleKeyDown);
document.addEventListener('keyup', handleKeyUp);

let pipWindow = null;

if (!('documentPictureInPicture' in window)) {
  pipBtn.disabled = true;
  pipBtn.title = 'No soportado en este navegador (usa Chrome o Edge)';
}

pipBtn.addEventListener('click', async () => {
  if (pipWindow) {
    pipWindow.close();
    return;
  }

  const pipOriginalParent = pipArea.parentElement;
  const pipOriginalNextSibling = pipArea.nextSibling;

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

  if (latestState) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(PADDLE_LEFT_X, latestState.paddleLeftY, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.fillRect(PADDLE_RIGHT_X, latestState.paddleRightY, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.fillRect(latestState.ballX, latestState.ballY, BALL_SIZE, BALL_SIZE);
  }

  requestAnimationFrame(draw);
}

draw();
