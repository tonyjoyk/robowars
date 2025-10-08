(function () {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const startBtn = document.getElementById('start-btn');
  const gameoverEl = document.getElementById('gameover');
  const finalScoreEl = document.getElementById('final-score');
  const restartBtn = document.getElementById('restart-btn');
  const scoreEl = document.getElementById('score');

  // World
  const gravity = 2200; // px/s^2
  const groundY = canvas.height - 40; // baseline
  const thrustUp = -4200; // stronger upward thrust when holding Space
  const playerX = 120;

  // Player
  const player = {
    x: playerX,
    y: groundY - 48,
    width: 34,
    height: 48,
    vy: 0,
    isOnGround: true,
    isDucking: false,
  };

  // Robots (enemies)
  const robots = [];
  let nextSpawnTime = 0;
  let score = 0;
  let isGameOver = false;
  let started = false;

  // Input
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!started) return;
      tryJump();
    } else if (e.code === 'ArrowDown') {
      e.preventDefault();
      if (!started) return;
      player.isDucking = true;
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      if (isGameOver) restart();
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowDown') {
      player.isDucking = false;
    }
    keys.delete(e.code);
  });

  startBtn.addEventListener('click', start);
  restartBtn.addEventListener('click', restart);

  function start() {
    if (started) return;
    overlay.classList.add('hidden');
    overlay.classList.remove('visible');
    started = true;
    isGameOver = false;
    score = 0;
    robots.length = 0;
    nextSpawnTime = performance.now() + 800;
  }

  function restart() {
    gameoverEl.classList.add('hidden');
    gameoverEl.classList.remove('visible');
    player.x = playerX;
    player.y = groundY - 48;
    player.vy = 0;
    player.isOnGround = true;
    player.isDucking = false;
    robots.length = 0;
    score = 0;
    isGameOver = false;
    started = true;
    nextSpawnTime = performance.now() + 800;
  }

  function gameOver() {
    isGameOver = true;
    started = false;
    finalScoreEl.textContent = `Score: ${Math.floor(score)}`;
    gameoverEl.classList.remove('hidden');
    gameoverEl.classList.add('visible');
  }

  function tryJump() {
    // Initial impulse helps start the ascent quickly when grounded,
    // but continuous thrust allows mid-air control.
    if (player.isOnGround) {
      player.vy = -900; // jump impulse
      player.isOnGround = false;
    }
  }

  function spawnRobot(now) {
    const baseHeight = 28 + Math.floor(Math.random() * 16); // 28-43px base height
    const width = 26 + Math.floor(Math.random() * 14); // 26-39px width variation
    const speed = 360 + Math.random() * 140; // px/s
    const willJump = Math.random() < 0.45; // some robots jump
    let jumpVy = 0;
    if (willJump) {
      // random jump strength, influences max height
      jumpVy = - (500 + Math.random() * 700); // -500 to -1200 px/s
    }
    robots.push({
      x: canvas.width + 20,
      y: groundY - baseHeight,
      width,
      height: baseHeight,
      vx: -speed,
      vy: 0,
      jumpVy,
      onGround: true,
      nextJumpAt: willJump ? now + 300 + Math.random() * 900 : Infinity,
    });

    // Next spawn between 600ms and 1600ms, shorter as score increases
    const difficulty = Math.max(0.2, 1 - Math.min(score / 2000, 0.8));
    const minDelay = 350 * difficulty;
    const maxDelay = 1100 * difficulty + 300;
    nextSpawnTime = now + minDelay + Math.random() * (maxDelay - minDelay);
  }

  function update(dt, now) {
    if (!started || isGameOver) return;

    // Player physics
    const targetHeight = player.isDucking && player.isOnGround ? 30 : 48;
    if (player.height !== targetHeight) {
      player.height += Math.sign(targetHeight - player.height) * Math.min(60 * dt, Math.abs(targetHeight - player.height));
    }

    // Apply gravity and upward thrust if Space is held
    let ay = gravity;
    if (keys.has('Space')) {
      ay += thrustUp;
    }
    player.vy += ay * dt;
    // Limit max upward speed to keep control reasonable
    if (player.vy < -1600) player.vy = -1600;
    player.y += player.vy * dt;
    // Ceiling clamp
    if (player.y < 2) {
      player.y = 2;
      if (player.vy < 0) player.vy = 0;
    }
    if (player.y + player.height >= groundY) {
      player.y = groundY - player.height;
      player.vy = 0;
      player.isOnGround = true;
    } else {
      player.isOnGround = false;
    }

    // Spawn robots
    if (now >= nextSpawnTime) spawnRobot(now);

    // Update robots
    for (let i = robots.length - 1; i >= 0; i--) {
      const r = robots[i];
      r.x += r.vx * dt;

      // Handle robot jumping timing
      if (now >= r.nextJumpAt && r.onGround && r.jumpVy !== 0) {
        r.vy = r.jumpVy;
        r.onGround = false;
        // after jumping once, maybe jump again later for trickiness
        const again = Math.random() < 0.3;
        r.nextJumpAt = again ? now + 400 + Math.random() * 1000 : Infinity;
      }

      // Gravity for robots
      r.vy += gravity * dt;
      r.y += r.vy * dt;
      if (r.y + r.height >= groundY) {
        r.y = groundY - r.height;
        r.vy = 0;
        r.onGround = true;
      }

      // Remove offscreen
      if (r.x + r.width < -20) {
        robots.splice(i, 1);
        score += 10;
      }
    }

    // Collisions (AABB)
    for (let i = 0; i < robots.length; i++) {
      const r = robots[i];
      if (rectsOverlap(player, r)) {
        gameOver();
        break;
      }
    }

    // Score increments over time
    score += dt * 2;
    scoreEl.textContent = `${Math.floor(score)}`;
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  function draw() {
    // Clear
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ground line
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY + 0.5);
    ctx.lineTo(canvas.width, groundY + 0.5);
    ctx.stroke();

    // Player (human): black rectangle
    ctx.fillStyle = '#000000';
    ctx.fillRect(Math.round(player.x), Math.round(player.y), Math.round(player.width), Math.round(player.height));

    // Robots: outline rectangles to contrast
    ctx.strokeStyle = '#000000';
    robots.forEach(r => {
      ctx.strokeRect(Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height));
    });

    if (isGameOver) {
      // Dim effect
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt, now);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();


