const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const levelEl = document.getElementById("level");
const overlayEl = document.getElementById("overlay");
const messageEl = document.getElementById("message");
const subMessageEl = document.getElementById("sub-message");
const pauseButtonEl = document.getElementById("pause-button");
const controlButtons = document.querySelectorAll("[data-direction]");

const gridSize = 20;
const tileCount = canvas.width / gridSize;
const initialTickMs = 140;
const speedStepMs = 6;
const maxSpeedMs = 70;
const bestScoreKey = "snake-best-score";

const states = {
  idle: "idle",
  running: "running",
  paused: "paused",
  over: "over",
};

const directionMap = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

let snake;
let direction;
let nextDirection;
let food;
let score;
let level;
let tickMs;
let bestScore = Number(localStorage.getItem(bestScoreKey) || 0);
let gameLoop = null;
let gameState = states.idle;
let touchStartX = 0;
let touchStartY = 0;

bestScoreEl.textContent = bestScore;

function updateHud() {
  scoreEl.textContent = score;
  bestScoreEl.textContent = bestScore;
  levelEl.textContent = level;
  pauseButtonEl.textContent = gameState === states.paused ? "继续" : "暂停";
}

function resetGame() {
  snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ];
  direction = { x: 1, y: 0 };
  nextDirection = { ...direction };
  score = 0;
  level = 1;
  tickMs = initialTickMs;
  food = spawnFood();
  updateHud();
  draw();
}

function spawnFood() {
  let nextFood;

  do {
    nextFood = {
      x: Math.floor(Math.random() * tileCount),
      y: Math.floor(Math.random() * tileCount),
    };
  } while (snake.some((segment) => segment.x === nextFood.x && segment.y === nextFood.y));

  return nextFood;
}

function startLoop() {
  clearInterval(gameLoop);
  gameLoop = setInterval(step, tickMs);
}

function showOverlay(title, subtitle) {
  messageEl.textContent = title;
  subMessageEl.textContent = subtitle;
  overlayEl.classList.remove("hidden");
}

function hideOverlay() {
  overlayEl.classList.add("hidden");
}

function startGame() {
  resetGame();
  gameState = states.running;
  hideOverlay();
  updateHud();
  startLoop();
}

function pauseGame() {
  if (gameState !== states.running) {
    return;
  }

  gameState = states.paused;
  clearInterval(gameLoop);
  updateHud();
  showOverlay("已暂停", "按 P 或点击暂停按钮继续。");
}

function resumeGame() {
  if (gameState !== states.paused) {
    return;
  }

  gameState = states.running;
  updateHud();
  hideOverlay();
  startLoop();
}

function endGame() {
  gameState = states.over;
  clearInterval(gameLoop);

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(bestScoreKey, String(bestScore));
  }

  updateHud();
  showOverlay(`游戏结束，得分 ${score}`, "按空格再来一局。");
}

function maybeLevelUp() {
  const nextLevel = Math.floor(score / 5) + 1;
  if (nextLevel === level) {
    return;
  }

  level = nextLevel;
  tickMs = Math.max(maxSpeedMs, initialTickMs - (level - 1) * speedStepMs);
  updateHud();

  if (gameState === states.running) {
    startLoop();
  }
}

function updateDirection(next) {
  const reversing = next.x + direction.x === 0 && next.y + direction.y === 0;
  if (!reversing) {
    nextDirection = next;
  }
}

function handleDirectionInput(input) {
  const next = directionMap[input];
  if (!next || gameState !== states.running) {
    return;
  }

  updateDirection(next);
}

function step() {
  direction = nextDirection;
  const head = {
    x: snake[0].x + direction.x,
    y: snake[0].y + direction.y,
  };

  const hitWall = head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount;
  const hitSelf = snake.some((segment) => segment.x === head.x && segment.y === head.y);

  if (hitWall || hitSelf) {
    endGame();
    return;
  }

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    score += 1;
    food = spawnFood();
    maybeLevelUp();
    updateHud();
  } else {
    snake.pop();
  }

  draw();
}

function drawGrid() {
  ctx.strokeStyle = "rgba(113, 91, 62, 0.14)";
  ctx.lineWidth = 1;

  for (let i = 0; i <= tileCount; i += 1) {
    const offset = i * gridSize;

    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset, canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, offset);
    ctx.lineTo(canvas.width, offset);
    ctx.stroke();
  }
}

function drawCell(x, y, color, inset = 2, radius = 6) {
  const size = gridSize - inset * 2;
  const offsetX = x * gridSize + inset;
  const offsetY = y * gridSize + inset;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(offsetX, offsetY, size, size, radius);
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawCell(food.x, food.y, "#d94f3d", 4, 999);

  snake.forEach((segment, index) => {
    drawCell(segment.x, segment.y, index === 0 ? "#1d5a35" : "#2f7d4c");
  });
}

function togglePause() {
  if (gameState === states.running) {
    pauseGame();
    return;
  }

  if (gameState === states.paused) {
    resumeGame();
  }
}

function directionFromKey(key) {
  const keyMap = {
    ArrowUp: "up",
    w: "up",
    W: "up",
    ArrowDown: "down",
    s: "down",
    S: "down",
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right",
  };

  return keyMap[key];
}

document.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    startGame();
    return;
  }

  if (event.key === "p" || event.key === "P") {
    event.preventDefault();
    togglePause();
    return;
  }

  const nextDirectionKey = directionFromKey(event.key);
  if (nextDirectionKey) {
    event.preventDefault();
    handleDirectionInput(nextDirectionKey);
  }
});

pauseButtonEl.addEventListener("click", () => {
  if (gameState === states.idle || gameState === states.over) {
    startGame();
    return;
  }

  togglePause();
});

controlButtons.forEach((button) => {
  button.addEventListener("click", () => {
    handleDirectionInput(button.dataset.direction);
  });
});

canvas.addEventListener("touchstart", (event) => {
  const touch = event.touches[0];
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
}, { passive: true });

canvas.addEventListener("touchend", (event) => {
  const touch = event.changedTouches[0];
  const deltaX = touch.clientX - touchStartX;
  const deltaY = touch.clientY - touchStartY;
  const threshold = 20;

  if (Math.abs(deltaX) < threshold && Math.abs(deltaY) < threshold) {
    return;
  }

  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    handleDirectionInput(deltaX > 0 ? "right" : "left");
    return;
  }

  handleDirectionInput(deltaY > 0 ? "down" : "up");
}, { passive: true });

resetGame();
showOverlay("按空格开始游戏", "支持键盘和触屏操作。");
