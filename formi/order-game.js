(function () {
  const FILES_URL = "https://teens.make-it.kz/api/files/u-kdcgdyns";
  const COLS = 11;
  const ROWS = 7;
  const walls = new Set([
    "0,0","1,0","2,0","3,0","4,0","5,0","6,0","7,0","8,0","9,0","10,0",
    "0,6","1,6","2,6","3,6","4,6","5,6","6,6","7,6","8,6","9,6","10,6",
    "0,1","0,2","0,3","0,4","0,5","10,1","10,2","10,3","10,4","10,5",
    "3,1","3,2","3,4","3,5","7,1","7,2","7,4","7,5","5,2","5,4"
  ]);
  const starPositions = ["2,1","4,1","6,1","8,1","9,2","1,2","2,3","4,3","5,3","6,3","8,3","9,4","1,4","2,5","4,5","6,5","8,5","9,5"];
  const directions = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
  let board;
  let playerNode;
  let enemyNode;
  let player = { x:1, y:1 };
  let enemy = { x:9, y:1 };
  let stars = new Set();
  let score = 0;
  let moves = 0;
  let finished = false;
  let avatarUrl = "";
  let activeGame = 0;

  function start(snapshots = []) {
    board = document.querySelector("#gameBoard");
    if (!board) return;
    avatarUrl = "";
    const game = ++activeGame;
    bindControls();
    reset();
    loadAvatar(snapshots, game);
  }

  function stop() {
    finished = true;
    activeGame += 1;
    avatarUrl = "";
  }

  function reset() {
    if (!board) return;
    player = { x:1, y:1 };
    enemy = { x:9, y:1 };
    stars = new Set(starPositions);
    score = 0;
    moves = 0;
    finished = false;
    renderBoard();
    setMessage("Выбери игровое поле и управляй стрелками или WASD");
    updateScore();
  }

  function renderBoard() {
    board.replaceChildren();
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const cell = document.createElement("span");
        cell.className = walls.has(key(x,y)) ? "game-wall" : "game-floor";
        cell.style.gridColumn = String(x + 1);
        cell.style.gridRow = String(y + 1);
        if (stars.has(key(x,y))) cell.classList.add("has-star");
        board.append(cell);
      }
    }
    playerNode = document.createElement("div");
    playerNode.className = "game-player";
    playerNode.setAttribute("aria-label", avatarUrl ? "Твоя 3D-модель" : "Персонаж Formi");
    setAvatarContent();
    enemyNode = document.createElement("div");
    enemyNode.className = "game-enemy";
    enemyNode.textContent = "!";
    enemyNode.setAttribute("aria-label", "Красный глюк");
    board.append(playerNode, enemyNode);
    placeTokens();
  }

  function setAvatarContent() {
    if (!playerNode) return;
    playerNode.replaceChildren();
    if (avatarUrl) {
      const image = document.createElement("img");
      image.alt = "";
      image.src = avatarUrl;
      playerNode.append(image);
    } else playerNode.textContent = "F";
  }

  function move(direction) {
    if (finished || !directions[direction]) return;
    const [dx,dy] = directions[direction];
    const next = { x:player.x + dx, y:player.y + dy };
    if (isOpen(next.x,next.y)) player = next;
    collectStar();
    moves += 1;
    if (samePosition(player, enemy)) return lose();
    if (moves % 2 === 0) moveEnemy();
    if (samePosition(player, enemy)) return lose();
    placeTokens();
  }

  function collectStar() {
    const position = key(player.x,player.y);
    if (!stars.delete(position)) return;
    score += 1;
    const cell = [...board.children].find(node => node.style.gridColumn === String(player.x + 1) && node.style.gridRow === String(player.y + 1) && node.classList.contains("game-floor"));
    cell?.classList.remove("has-star");
    playerNode?.classList.add("collected");
    setTimeout(() => playerNode?.classList.remove("collected"), 220);
    updateScore();
    if (stars.size === 0) win();
  }

  function moveEnemy() {
    const options = Object.values(directions)
      .map(([dx,dy]) => ({ x:enemy.x + dx, y:enemy.y + dy }))
      .filter(position => isOpen(position.x,position.y));
    options.sort((a,b) => distance(a,player) - distance(b,player));
    const best = options.filter(position => distance(position,player) === distance(options[0],player));
    enemy = best[Math.floor(Math.random() * best.length)] || enemy;
  }

  function placeTokens() {
    if (!playerNode || !enemyNode) return;
    playerNode.style.gridColumn = String(player.x + 1);
    playerNode.style.gridRow = String(player.y + 1);
    enemyNode.style.gridColumn = String(enemy.x + 1);
    enemyNode.style.gridRow = String(enemy.y + 1);
  }

  function lose() {
    finished = true;
    placeTokens();
    board.classList.add("game-over");
    setMessage("Глюк поймал модель. Попробуй другой путь!");
    setTimeout(() => board.classList.remove("game-over"), 500);
  }

  function win() {
    finished = true;
    board.classList.add("game-win");
    setMessage("Все звёзды собраны! Модель выбралась из лаборатории.");
    setTimeout(() => board.classList.remove("game-win"), 900);
  }

  function bindControls() {
    if (board.dataset.bound) return;
    board.dataset.bound = "true";
    document.querySelectorAll("[data-move]").forEach(button => button.addEventListener("click", () => move(button.dataset.move)));
    document.querySelector("#restartGame")?.addEventListener("click", reset);
    board.addEventListener("keydown", event => {
      const direction = ({ ArrowUp:"up", w:"up", W:"up", ArrowDown:"down", s:"down", S:"down", ArrowLeft:"left", a:"left", A:"left", ArrowRight:"right", d:"right", D:"right" })[event.key];
      if (!direction) return;
      event.preventDefault();
      move(direction);
    });
  }

  async function loadAvatar(snapshots, game) {
    for (const request of snapshots) {
      const snapshot = await request;
      if (game !== activeGame) return;
      const url = safeSharedImage(snapshot?.renderShare);
      if (!url) continue;
      avatarUrl = url;
      setAvatarContent();
      setMessage("Играем твоей готовой 3D-моделью");
      return;
    }
  }

  function safeSharedImage(value) {
    try {
      const url = new URL(String(value || ""));
      const prefix = new URL(FILES_URL).pathname + "/";
      return url.protocol === "https:" && url.hostname === "teens.make-it.kz" && url.pathname.startsWith(prefix) && url.searchParams.get("share") ? url.href : "";
    } catch { return ""; }
  }

  function updateScore() {
    const node = document.querySelector("#gameScore");
    if (node) node.textContent = `${score} / ${starPositions.length}`;
  }
  function setMessage(value) { const node = document.querySelector("#gameMessage"); if (node) node.textContent = value; }
  function isOpen(x,y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS && !walls.has(key(x,y)); }
  function key(x,y) { return `${x},${y}`; }
  function distance(a,b) { return Math.abs(a.x-b.x) + Math.abs(a.y-b.y); }
  function samePosition(a,b) { return a.x === b.x && a.y === b.y; }

  window.FormiGame = { start, stop };
})();
