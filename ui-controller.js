// ─── UI Controller ─────────────────────────────────────────────────
// Manages the local-only menu and game-over overlays.

let els = {};

function cacheDom() {
    els = {
        menuOverlay: document.getElementById('menuOverlay'),
        gameOverOverlay: document.getElementById('gameOverOverlay'),
        btnStartGame: document.getElementById('btnStartGame'),
        menuBestScore: document.getElementById('menuBestScore'),
        goScore: document.getElementById('goScore'),
        goBest: document.getElementById('goBest'),
        goNewBest: document.getElementById('goNewBest'),
        goSummary: document.getElementById('goSummary'),
        btnPlayAgain: document.getElementById('btnPlayAgain'),
        btnBackToMenu: document.getElementById('btnBackToMenu')
    };
}

function hideAllOverlays() {
    els.menuOverlay.classList.add('hidden');
    els.gameOverOverlay.classList.add('hidden');
}

function showMenu() {
    hideAllOverlays();
    els.menuOverlay.classList.remove('hidden');
    if (window.getHighScore) {
        els.menuBestScore.textContent = window.getHighScore();
    }
    if (window.setGameState) window.setGameState('menu');
}

function showPlaying() {
    hideAllOverlays();
}

function showGameOver(score, highScore) {
    hideAllOverlays();
    els.gameOverOverlay.classList.remove('hidden');
    els.goScore.textContent = score;
    els.goBest.textContent = highScore;
    if (score === 0) {
        els.goSummary.textContent = 'No points this time. Start earlier and keep the flip rhythm tight.';
    } else if (score >= highScore) {
        els.goSummary.textContent = 'That was your sharpest run yet. The pace is climbing with you now.';
    } else {
        els.goSummary.textContent = `You finished ${Math.max(highScore - score, 0)} short of your best.`;
    }

    if (score === highScore && score > 0) {
        els.goNewBest.classList.remove('hidden');
    } else {
        els.goNewBest.classList.add('hidden');
    }
}

function startPlaying() {
    showPlaying();
    if (window.startGame) window.startGame();
}

function initUI() {
    cacheDom();

    els.btnStartGame.addEventListener('click', startPlaying);
    els.btnPlayAgain.addEventListener('click', startPlaying);
    els.btnBackToMenu.addEventListener('click', showMenu);

    document.addEventListener('flappyGameOver', (e) => {
        showGameOver(e.detail.score, e.detail.highScore);
    });

    showMenu();
}

document.addEventListener('DOMContentLoaded', initUI);
