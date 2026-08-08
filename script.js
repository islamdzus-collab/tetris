// Tetris oyun логикасы: canvas-та негизделген, меню, кыйынчылык, упай, деңгээл жана next piece.

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const nextCanvas = document.getElementById("nextPiece");
const nextCtx = nextCanvas.getContext("2d");

const scoreElement = document.getElementById("score");
const levelElement = document.getElementById("level");
const linesElement = document.getElementById("lines");
const finalScoreElement = document.getElementById("finalScore");

const menuOverlay = document.getElementById("menuOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const difficultyButtons = document.querySelectorAll(".difficulty-btn");

const COLS = 10;
const ROWS = 20;
const CELL_SIZE = 30;
const BASE_SPEEDS = {
  easy: 800,
  medium: 575,
  hard: 350,
};

const TETROMINOES = {
  I: {
    color: "#22d3ee",
    matrix: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  },
  J: {
    color: "#3b82f6",
    matrix: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  L: {
    color: "#f59e0b",
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  O: {
    color: "#facc15",
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  S: {
    color: "#34d399",
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
  },
  T: {
    color: "#a78bfa",
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  Z: {
    color: "#f43f5e",
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
  },
};

let board = createBoard();
let currentPiece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let lines = 0;
let difficulty = "easy";
let dropInterval = BASE_SPEEDS[difficulty];
let gameLoopTimer = null;
let gameRunning = false;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function createPiece(type = null) {
  const keys = Object.keys(TETROMINOES);
  const shapeKey = type || keys[Math.floor(Math.random() * keys.length)];
  const template = TETROMINOES[shapeKey];
  return {
    type: shapeKey,
    color: template.color,
    matrix: template.matrix.map((row) => [...row]),
    x: 0,
    y: 0,
  };
}

function setDifficulty(newDifficulty) {
  difficulty = newDifficulty;
  difficultyButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.difficulty === difficulty);
  });
  if (gameRunning) {
    restartLoop();
  }
}

function startGame() {
  board = createBoard();
  score = 0;
  level = 1;
  lines = 0;
  gameRunning = true;
  updateUI();
  nextPiece = createPiece();
  spawnPiece();
  render();
  showOverlay(menuOverlay, false);
  showOverlay(gameOverOverlay, false);
  restartLoop();
}

function gameOver() {
  gameRunning = false;
  stopLoop();
  finalScoreElement.textContent = score;
  showOverlay(gameOverOverlay, true);
}

function spawnPiece() {
  const incomingPiece = nextPiece || createPiece();
  nextPiece = createPiece();
  currentPiece = incomingPiece;
  currentPiece.x = Math.floor((COLS - currentPiece.matrix[0].length) / 2);
  currentPiece.y = -1;

  if (collides(board, currentPiece, 0, 0)) {
    gameOver();
    return;
  }

  drawNextPiece();
  render();
}

function rotatePiece() {
  if (!gameRunning || !currentPiece) {
    return;
  }

  const rotated = rotateMatrix(currentPiece.matrix);
  const kicks = [0, -1, 1, -2, 2];

  for (const offset of kicks) {
    if (!collides(board, { ...currentPiece, matrix: rotated }, offset, 0)) {
      currentPiece.matrix = rotated;
      currentPiece.x += offset;
      render();
      return;
    }
  }
}

function movePiece(direction) {
  if (!gameRunning || !currentPiece) {
    return;
  }

  if (!collides(board, currentPiece, direction, 0)) {
    currentPiece.x += direction;
    render();
  }
}

function softDrop() {
  if (!gameRunning || !currentPiece) {
    return;
  }

  if (!collides(board, currentPiece, 0, 1)) {
    currentPiece.y += 1;
    render();
    return;
  }

  lockPiece();
}

function hardDrop() {
  if (!gameRunning || !currentPiece) {
    return;
  }

  while (!collides(board, currentPiece, 0, 1)) {
    currentPiece.y += 1;
  }

  lockPiece();
}

function lockPiece() {
  mergePiece(board, currentPiece);
  const cleared = clearCompletedLines();

  if (cleared > 0) {
    score += [0, 100, 300, 500, 800][cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    updateUI();
    restartLoop();
  }

  spawnPiece();
}

function clearCompletedLines() {
  let cleared = 0;

  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every((cell) => cell)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(0));
      cleared += 1;
    }
  }

  return cleared;
}

function restartLoop() {
  stopLoop();
  dropInterval = BASE_SPEEDS[difficulty] - Math.max(0, level - 1) * 50;
  dropInterval = Math.max(140, dropInterval);
  if (gameRunning) {
    gameLoopTimer = window.setInterval(() => {
      softDrop();
    }, dropInterval);
  }
}

function stopLoop() {
  if (gameLoopTimer) {
    clearInterval(gameLoopTimer);
    gameLoopTimer = null;
  }
}

function collides(boardState, piece, offsetX, offsetY) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (!piece.matrix[y][x]) {
        continue;
      }

      const newX = piece.x + x + offsetX;
      const newY = piece.y + y + offsetY;

      if (newX < 0 || newX >= COLS || newY >= ROWS) {
        return true;
      }

      if (newY >= 0 && boardState[newY][newX]) {
        return true;
      }
    }
  }

  return false;
}

function mergePiece(boardState, piece) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (piece.matrix[y][x]) {
        const targetY = piece.y + y;
        const targetX = piece.x + x;
        if (targetY >= 0) {
          boardState[targetY][targetX] = piece.color;
        }
      }
    }
  }
}

function rotateMatrix(matrix) {
  const size = matrix.length;
  const rotated = Array.from({ length: size }, () => Array(size).fill(0));

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      rotated[x][size - 1 - y] = matrix[y][x];
    }
  }

  return rotated;
}

function render() {
  drawBoard();
  drawPiece(currentPiece);
  drawNextPiece();
}

function drawBoard() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#020617";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;

  for (let y = 0; y <= ROWS; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL_SIZE);
    ctx.lineTo(canvas.width, y * CELL_SIZE);
    ctx.stroke();
  }

  for (let x = 0; x <= COLS; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * CELL_SIZE, 0);
    ctx.lineTo(x * CELL_SIZE, canvas.height);
    ctx.stroke();
  }

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (board[y][x]) {
        drawCell(ctx, x, y, board[y][x]);
      }
    }
  }
}

function drawPiece(piece) {
  if (!piece) {
    return;
  }

  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (piece.matrix[y][x]) {
        const drawY = piece.y + y;
        if (drawY >= 0) {
          drawCell(ctx, piece.x + x, drawY, piece.color);
        }
      }
    }
  }
}

function drawNextPiece() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextCtx.fillStyle = "#020617";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

  if (!nextPiece) {
    return;
  }

  const matrix = nextPiece.matrix;
  const previewCellSize = 30;
  const previewWidth = matrix[0].length;
  const previewHeight = matrix.length;
  const offsetX = Math.floor((nextCanvas.width / previewCellSize - previewWidth) / 2);
  const offsetY = Math.floor((nextCanvas.height / previewCellSize - previewHeight) / 2);

  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (matrix[y][x]) {
        drawCell(nextCtx, offsetX + x, offsetY + y, nextPiece.color, previewCellSize);
      }
    }
  }
}

function drawCell(context, x, y, color, size = CELL_SIZE) {
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.strokeStyle = "rgba(255,255,255,0.16)";
  context.strokeRect(x * size + 1, y * size + 1, size - 2, size - 2);
}

function updateUI() {
  scoreElement.textContent = score;
  levelElement.textContent = level;
  linesElement.textContent = lines;
}

function showOverlay(overlay, visible) {
  overlay.classList.toggle("visible", visible);
}

function handleKeydown(event) {
  if (!gameRunning) {
    return;
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    movePiece(-1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    movePiece(1);
  } else if (event.key === "ArrowUp" || event.key === " ") {
    event.preventDefault();
    rotatePiece();
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    softDrop();
  } else if (event.key === "Enter") {
    event.preventDefault();
    hardDrop();
  }
}

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setDifficulty(button.dataset.difficulty);
  });
});

document.addEventListener("keydown", handleKeydown);

showOverlay(menuOverlay, true);
showOverlay(gameOverOverlay, false);
updateUI();
drawNextPiece();
render();
