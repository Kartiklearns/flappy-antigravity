// ─── Flappy Bird: Antigravity Edition ───────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

// ─── Constants ──────────────────────────────────────────────────────
const GRAVITY = 0.35;
const JUMP_FORCE = -6;
const PIPE_WIDTH = 60;
const PIPE_GAP = 150;
const SCROLL_SPEED = 2;
const GROUND_HEIGHT = 60;
const PIPE_SPAWN_INTERVAL = 120; // frames between pipe spawns
const PLAYABLE_HEIGHT = H - GROUND_HEIGHT;
const FRAME_TIME = 1000 / 60;
const MAX_STEPS = 3;
const MAX_PARTICLES = 80;
const CLOUDS = [
    { x: 50, y: 80, r: 30 },
    { x: 200, y: 120, r: 40 },
    { x: 320, y: 60, r: 25 },
    { x: 140, y: 200, r: 35 }
];

// ─── Game State ─────────────────────────────────────────────────────
let gameState = 'menu'; // menu | playing | gameOver
let score = 0;
let highScore = parseInt(localStorage.getItem('flappyAntigravityHigh') || '0');
let frameCount = 0;
let gameSpeed = 1; // increases gradually with score
let pipes = [];
let particles = [];
let screenShake = 0;
let groundOffset = 0;
let cloudOffset = 0;
let starField = [];
let accumulator = 0;
let lastTimestamp = 0;

// ─── Bird ───────────────────────────────────────────────────────────
const bird = {
    x: 100,
    y: 300,
    vy: 0,
    gravityDirection: 1, // 1 = down, -1 = up
    width: 34,
    height: 26,
    flapFrame: 0,
    flapTimer: 0,
    angle: 0,
    trail: []
};

// ─── Audio (Web Audio API) ──────────────────────────────────────────
let audioCtx = null;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playTone(freq, duration, type = 'square', volume = 0.15) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

function sfxFlap() {
    playTone(440, 0.1, 'sine', 0.12);
    playTone(660, 0.08, 'sine', 0.08);
}

function sfxScore() {
    playTone(523, 0.1, 'sine', 0.15);
    setTimeout(() => playTone(784, 0.15, 'sine', 0.12), 80);
}

function sfxHit() {
    playTone(200, 0.3, 'sawtooth', 0.1);
    playTone(100, 0.4, 'square', 0.08);
}

// ─── Star Field (background) ───────────────────────────────────────
function initStars() {
    starField = [];
    for (let i = 0; i < 50; i++) {
        starField.push({
            x: Math.random() * W,
            y: Math.random() * PLAYABLE_HEIGHT,
            size: Math.random() * 2 + 0.5,
            twinkle: Math.random() * Math.PI * 2,
            speed: Math.random() * 0.02 + 0.01
        });
    }
}

// ─── Particles ─────────────────────────────────────────────────────
function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) {
            particles.shift();
        }
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            life: 1,
            decay: Math.random() * 0.03 + 0.02,
            size: Math.random() * 4 + 2,
            color
        });
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) particles.splice(i, 1);
    }
}

function drawParticles() {
    for (const p of particles) {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

// ─── Drawing Helpers ───────────────────────────────────────────────
function drawBackground() {
    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, PLAYABLE_HEIGHT);
    skyGrad.addColorStop(0, '#0b0e2e');
    skyGrad.addColorStop(0.5, '#1a1f4e');
    skyGrad.addColorStop(1, '#2d1b69');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, PLAYABLE_HEIGHT);

    // Stars
    for (const s of starField) {
        s.twinkle += s.speed;
        const alpha = 0.3 + Math.sin(s.twinkle) * 0.3;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Clouds (parallax)
    cloudOffset -= SCROLL_SPEED * 0.3 * (gameState === 'playing' ? gameSpeed : 1);
    drawClouds();
}

function drawClouds() {
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#a0c4ff';
    for (const c of CLOUDS) {
        const cx = ((c.x + cloudOffset) % (W + 80) + W + 80) % (W + 80) - 40;
        ctx.beginPath();
        ctx.arc(cx, c.y, c.r, 0, Math.PI * 2);
        ctx.arc(cx + c.r * 0.7, c.y - c.r * 0.3, c.r * 0.7, 0, Math.PI * 2);
        ctx.arc(cx - c.r * 0.5, c.y + c.r * 0.1, c.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function drawGround() {
    groundOffset = (groundOffset + SCROLL_SPEED * (gameState === 'playing' ? gameSpeed : 1)) % 40;

    // Ground body
    const groundGrad = ctx.createLinearGradient(0, PLAYABLE_HEIGHT, 0, H);
    groundGrad.addColorStop(0, '#3d8b37');
    groundGrad.addColorStop(0.15, '#2d6b2a');
    groundGrad.addColorStop(1, '#1a4018');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, PLAYABLE_HEIGHT, W, GROUND_HEIGHT);

    // Ground top edge (grass)
    const grassGrad = ctx.createLinearGradient(0, PLAYABLE_HEIGHT, 0, PLAYABLE_HEIGHT + 8);
    grassGrad.addColorStop(0, '#5dbb4f');
    grassGrad.addColorStop(1, '#3d8b37');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, PLAYABLE_HEIGHT, W, 8);

    // Ground lines
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    for (let x = -groundOffset; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, PLAYABLE_HEIGHT + 10);
        ctx.lineTo(x + 20, H);
        ctx.stroke();
    }
}

function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    bird.angle = Math.atan2(bird.vy, 5) * bird.gravityDirection;
    ctx.rotate(bird.angle);

    // Body
    const bodyGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
    bodyGrad.addColorStop(0, '#ffe066');
    bodyGrad.addColorStop(0.6, '#ffb347');
    bodyGrad.addColorStop(1, '#ff6b35');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glow
    ctx.shadowColor = bird.gravityDirection === 1 ? '#ff6b35' : '#4ecdc4';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(8, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.arc(9.5, -4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlight
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(10.5, -5.5, 1, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = '#ff4757';
    ctx.beginPath();
    ctx.moveTo(14, -1);
    ctx.lineTo(22, 1);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill();

    // Wing (animated)
    const wingY = Math.sin(bird.flapTimer * 0.3) * 4;
    ctx.fillStyle = '#f0a030';
    ctx.beginPath();
    ctx.ellipse(-4, 4 + wingY, 10, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawBirdTrail() {
    for (let i = 0; i < bird.trail.length; i++) {
        const t = bird.trail[i];
        const alpha = (i / bird.trail.length) * 0.3;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = bird.gravityDirection === 1 ? '#ff6b35' : '#4ecdc4';
        ctx.beginPath();
        ctx.arc(t.x, t.y, 4 * (i / bird.trail.length), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function drawPipe(pipe) {
    const capH = 20;
    const capExtra = 6;

    // Top pipe
    const topGrad = ctx.createLinearGradient(pipe.x, 0, pipe.x + PIPE_WIDTH, 0);
    topGrad.addColorStop(0, '#1a8f5c');
    topGrad.addColorStop(0.3, '#22b573');
    topGrad.addColorStop(0.7, '#22b573');
    topGrad.addColorStop(1, '#15704a');
    ctx.fillStyle = topGrad;
    ctx.fillRect(pipe.x, 0, PIPE_WIDTH, pipe.topHeight);

    // Top pipe cap
    ctx.fillStyle = '#1ec971';
    ctx.fillRect(pipe.x - capExtra, pipe.topHeight - capH, PIPE_WIDTH + capExtra * 2, capH);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pipe.x - capExtra, pipe.topHeight - capH, PIPE_WIDTH + capExtra * 2, capH);

    // Top pipe highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(pipe.x + 6, 0, 6, pipe.topHeight - capH);

    // Bottom pipe
    const bottomY = pipe.topHeight + PIPE_GAP;
    const bottomH = PLAYABLE_HEIGHT - bottomY;
    ctx.fillStyle = topGrad;
    ctx.fillRect(pipe.x, bottomY, PIPE_WIDTH, bottomH);

    // Bottom pipe cap
    ctx.fillStyle = '#1ec971';
    ctx.fillRect(pipe.x - capExtra, bottomY, PIPE_WIDTH + capExtra * 2, capH);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pipe.x - capExtra, bottomY, PIPE_WIDTH + capExtra * 2, capH);

    // Bottom pipe highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(pipe.x + 6, bottomY + capH, 6, bottomH - capH);
}

function drawScore() {
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.font = 'bold 44px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(score, W / 2 + 3, 63);

    // Main text
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 4;
    ctx.font = 'bold 44px "Press Start 2P", monospace';
    ctx.strokeText(score, W / 2, 60);
    ctx.fillText(score, W / 2, 60);
}

function drawBestScore() {
    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillStyle = 'rgba(170, 184, 214, 0.95)';
    ctx.fillText(`BEST ${highScore}`, W - 16, 28);
    ctx.restore();
}

// ─── Screens ───────────────────────────────────────────────────────
function drawMenuBackground() {
    drawBackground();
    drawGround();

    // Floating bird preview (behind the DOM overlay)
    const floatY = 250 + Math.sin(frameCount * 0.05) * 15;
    const savedY = bird.y;
    bird.y = floatY;
    bird.x = W / 2 - 20;
    bird.flapTimer = frameCount;
    drawBird();
    bird.x = 100;
    bird.y = savedY;
}

function drawGameOverBackground() {
    // Semi-transparent overlay behind the DOM game-over panel
    ctx.fillStyle = 'rgba(10, 10, 26, 0.6)';
    ctx.fillRect(0, 0, W, H);
}

function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
}

// ─── Game Logic ────────────────────────────────────────────────────
function resetGame() {
    bird.x = 100;
    bird.y = 300;
    bird.vy = 0;
    bird.gravityDirection = 1;
    bird.flapFrame = 0;
    bird.flapTimer = 0;
    bird.angle = 0;
    bird.trail = [];
    pipes = [];
    particles = [];
    score = 0;
    frameCount = 0;
    screenShake = 0;
    groundOffset = 0;
    cloudOffset = 0;
    gameSpeed = 1;
    accumulator = 0;
    lastTimestamp = 0;
}

function flipGravity() {
    bird.gravityDirection *= -1;
    bird.vy = JUMP_FORCE * bird.gravityDirection;
    sfxFlap();
    spawnParticles(bird.x, bird.y, bird.gravityDirection === 1 ? '#ff6b35' : '#4ecdc4', 6);
}

function spawnPipe() {
    const minTop = 60;
    const maxTop = PLAYABLE_HEIGHT - PIPE_GAP - 60;
    const topHeight = Math.random() * (maxTop - minTop) + minTop;
    pipes.push({
        x: W + 10,
        topHeight,
        scored: false
    });
}

function updateBird() {
    bird.vy += GRAVITY * bird.gravityDirection;
    bird.y += bird.vy;

    // Speed up game gradually
    gameSpeed = 1 + score * 0.05;
    if (gameSpeed > 2.5) gameSpeed = 2.5;
    bird.flapTimer++;

    // Trail
    bird.trail.push({ x: bird.x, y: bird.y });
    if (bird.trail.length > 12) bird.trail.shift();

    // Clamp velocity
    bird.vy = Math.max(-8, Math.min(8, bird.vy));
}

function updatePipes() {
    // Spawn
    if (frameCount % PIPE_SPAWN_INTERVAL === 0 && frameCount > 0) {
        spawnPipe();
    }

    // Move
    for (let i = pipes.length - 1; i >= 0; i--) {
        pipes[i].x -= SCROLL_SPEED * gameSpeed;

        // Score check
        if (!pipes[i].scored && pipes[i].x + PIPE_WIDTH / 2 < bird.x) {
            pipes[i].scored = true;
            score++;
            sfxScore();
            spawnParticles(bird.x, bird.y, '#ffe066', 5);

            if (score > highScore) {
                highScore = score;
                localStorage.setItem('flappyAntigravityHigh', highScore);
            }
        }

        // Remove off-screen
        if (pipes[i].x + PIPE_WIDTH < -10) {
            pipes.splice(i, 1);
        }
    }
}

function checkCollisions() {
    // Bird bounding box
    const bx = bird.x - bird.width / 2;
    const by = bird.y - bird.height / 2;
    const bw = bird.width;
    const bh = bird.height;

    // Ground / ceiling
    if (bird.y - bird.height / 2 < 0 || bird.y + bird.height / 2 > PLAYABLE_HEIGHT) {
        return true;
    }

    // Pipes
    for (const pipe of pipes) {
        // Top pipe
        if (rectsOverlap(bx, by, bw, bh, pipe.x, 0, PIPE_WIDTH, pipe.topHeight)) {
            return true;
        }
        // Bottom pipe
        const bottomY = pipe.topHeight + PIPE_GAP;
        if (rectsOverlap(bx, by, bw, bh, pipe.x, bottomY, PIPE_WIDTH, PLAYABLE_HEIGHT - bottomY)) {
            return true;
        }
    }
    return false;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function triggerGameOver() {
    gameState = 'gameOver';
    sfxHit();
    screenShake = 12;
    spawnParticles(bird.x, bird.y, '#ff4757', 15);

    // Notify the DOM UI controller
    document.dispatchEvent(new CustomEvent('flappyGameOver', {
        detail: { score, highScore }
    }));
}

function updateGameStep() {
    frameCount++;

    if (gameState === 'menu') {
        return;
    }

    if (gameState === 'playing') {
        updateBird();
        updatePipes();
        updateParticles();

        if (checkCollisions()) {
            triggerGameOver();
        }
        return;
    }

    if (gameState === 'gameOver') {
        updateParticles();
    }
}

function renderGame() {
    ctx.clearRect(0, 0, W, H);

    // Screen shake
    let shakeX = 0, shakeY = 0;
    if (screenShake > 0) {
        shakeX = (Math.random() - 0.5) * screenShake;
        shakeY = (Math.random() - 0.5) * screenShake;
        screenShake *= 0.85;
        if (screenShake < 0.5) screenShake = 0;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    if (gameState === 'menu') {
        drawMenuBackground();
        drawBestScore();
    } else if (gameState === 'playing') {
        drawBackground();
        for (const pipe of pipes) drawPipe(pipe);
        drawBirdTrail();
        drawBird();
        drawParticles();
        drawGround();
        drawScore();
        drawBestScore();

        // Gravity indicator
        drawGravityIndicator();
    } else if (gameState === 'gameOver') {
        drawBackground();
        for (const pipe of pipes) drawPipe(pipe);
        drawBirdTrail();
        drawBird();
        drawParticles();
        drawGround();
        drawScore();
        drawBestScore();
        drawGameOverBackground();
    }

    ctx.restore();
}

// ─── Main Loop ─────────────────────────────────────────────────────
function gameLoop(timestamp) {
    if (!lastTimestamp) {
        lastTimestamp = timestamp;
    }

    const delta = Math.min(timestamp - lastTimestamp, FRAME_TIME * MAX_STEPS);
    lastTimestamp = timestamp;
    accumulator += delta;

    let steps = 0;
    while (accumulator >= FRAME_TIME && steps < MAX_STEPS) {
        updateGameStep();
        accumulator -= FRAME_TIME;
        steps++;
    }

    renderGame();
    requestAnimationFrame(gameLoop);
}

function resizeCanvas() {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const maxScale = Math.min(viewportWidth / W, viewportHeight / H);
    const scale = Math.max(0.5, Math.min(maxScale, 1.6));
    const displayWidth = Math.round(W * scale);
    const displayHeight = Math.round(H * scale);

    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;
}

function drawGravityIndicator() {
    const indicatorX = 30;
    const indicatorY = 30;
    const arrow = bird.gravityDirection === 1 ? '▼' : '▲';
    const color = bird.gravityDirection === 1 ? '#ff6b35' : '#4ecdc4';

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(indicatorX, indicatorY, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(arrow, indicatorX, indicatorY);
    ctx.restore();
}

// ─── Input ─────────────────────────────────────────────────────────
function handleInput() {
    initAudio();

    // Only handle input during gameplay — screen transitions are
    // managed by ui-controller.js via DOM overlays
    if (gameState === 'playing') {
        flipGravity();
    }
}

// Keyboard
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        handleInput();
    }
});

// Mouse — only during gameplay
canvas.addEventListener('click', (e) => {
    e.preventDefault();
    handleInput();
});

// Touch (mobile) — only during gameplay
canvas.addEventListener('touchstart', (e) => {
    if (gameState === 'playing') {
        e.preventDefault();
        handleInput();
    }
}, { passive: false });

// ─── Exposed API for UI Controller ─────────────────────────────────
window.startGame = function () {
    initAudio();
    resetGame();
    gameState = 'playing';
    flipGravity();
    bird.gravityDirection = 1;
    bird.vy = JUMP_FORCE;
};

window.getScore = function () {
    return score;
};

window.getHighScore = function () {
    return highScore;
};

window.setGameState = function (state) {
    gameState = state;
};

// ─── Init ──────────────────────────────────────────────────────────
initStars();
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        accumulator = 0;
        lastTimestamp = 0;
    }
});
requestAnimationFrame(gameLoop);
