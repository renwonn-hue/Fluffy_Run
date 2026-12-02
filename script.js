"use strict";

/* ================= KONFIGURASI ================= */
// Skala perbesaran background (1.85x / 185%) sesuai tampilan yang sudah pas
const BG_SCALE = 1.85;

// Rasio area bergelombang paling bawah yang ditenggelamkan ke bawah batas layar (0.125)
// agar tertutupi persis oleh dashboard/taskbar bawah sesuai tampilan sebelumnya
const BG_SINK_RATIO = 0.125;

// Rasio ketinggian pijakan karakter & obstacle dari dasar layar:
// Ditinggikan ke 0.110 (~140px pada viewport 700px) agar karakter, kaki/bayangan,
// serta seluruh bagian obstacle tampak utuh secara keseluruhan tanpa terpotong
const ROAD_SURFACE_OFFSET_RATIO = 0.110;
const DINO_X = 80;

function getBgRenderedHeight() {
    const boardH = (board && board.clientHeight) ? board.clientHeight : (window.innerHeight || 720);
    return boardH * BG_SCALE;
}

function getBgSink() {
    return Math.round(getBgRenderedHeight() * BG_SINK_RATIO);
}

function getGroundOffset() {
    return Math.round(getBgRenderedHeight() * ROAD_SURFACE_OFFSET_RATIO);
}

function syncGroundOffset() {
    const sink = getBgSink();
    const offset = getGroundOffset();
    if (board) {
        board.style.setProperty("--bg-scale", Math.round(BG_SCALE * 100) + "%");
        board.style.setProperty("--bg-sink", sink + "px");
        board.style.setProperty("--ground-offset", offset + "px");
    }
    if (dinoElement) dinoElement.style.bottom = (offset + (S ? S.y : 0)) + "px";
    if (dinoShadowEl) dinoShadowEl.style.bottom = (offset + 2) + "px";
}
const DINO_SIZE = 110;
const JUMP_V = 980;
const GRAVITY = 2500;
const BASE_SPEED = 340;
const MAX_SPEED = 620;

// Definisi Bioma & Level
const BIOMES = [
    { name: "Gurun (Desert)",      img: "bg-desert.jpg",    color: "#d9a441", br: 1.0,  weather: "sand" },
    { name: "Salju (Snow)",        img: "bg-snow.jpg",      color: "#a9c7e0", br: 1.05, weather: "snow" },
    { name: "Kuburan (Graveyard)", img: "bg-graveyard.jpg", color: "#3a3350", br: 0.88, weather: "embers" },
    { name: "Gunung (Mountain)",   img: "bg-mountain.jpg",  color: "#6f8fa8", br: 0.98, weather: "wind" }
];

// Definisi Karakter Hewan dengan Bonus Kemampuan Unik
const CHARACTERS = [
    {
        id: "classic", name: "Rex Klasik", emoji: "🦖",
        title: "Pemula", tagClass: "badge-classic", skinClass: "skin-classic",
        perkDesc: "Kontrol seimbang & lincah",
        shieldBonus: 0, slowBonus: 0, smashBonus: 100, coinBonus: 50,
        maxJumps: 2, price: 0
    },
    {
        id: "chicken", name: "Ayam Pemberani", emoji: "🐔",
        title: "Pejuang", tagClass: "badge-chicken", skinClass: "skin-chicken",
        perkDesc: "Lompatan +15%, Koin +60m",
        shieldBonus: 0, slowBonus: 0, smashBonus: 100, coinBonus: 60,
        maxJumps: 2, jumpBonus: 0.15, price: 500
    },
    {
        id: "rabbit", name: "Kelinci Cepat", emoji: "🐰",
        title: "Speedster", tagClass: "badge-rabbit", skinClass: "skin-rabbit",
        perkDesc: "Slow-Mo +2s, Koin +55m",
        shieldBonus: 0, slowBonus: 2.0, smashBonus: 100, coinBonus: 55,
        maxJumps: 2, price: 800
    },
    {
        id: "cat", name: "Kucing Ninja", emoji: "🐱",
        title: "Stealth", tagClass: "badge-cat", skinClass: "skin-cat",
        perkDesc: "Perisai +2s, Smash +130m",
        shieldBonus: 2, slowBonus: 0, smashBonus: 130, coinBonus: 50,
        maxJumps: 2, price: 1200
    },
    {
        id: "fox", name: "Rubah Licik", emoji: "🦊",
        title: "Trickster", tagClass: "badge-fox", skinClass: "skin-fox",
        perkDesc: "Slow-Mo +2.5s, Koin +75m",
        shieldBonus: 0, slowBonus: 2.5, smashBonus: 100, coinBonus: 75,
        maxJumps: 2, price: 1600
    },
    {
        id: "frog", name: "Katak Sakti", emoji: "🐸",
        title: "Legendaris", tagClass: "badge-frog", skinClass: "skin-frog",
        perkDesc: "TRIPLE JUMP! Smash +120m",
        shieldBonus: 0, slowBonus: 0, smashBonus: 120, coinBonus: 50,
        maxJumps: 3, price: 2200
    },
    {
        id: "panda", name: "Panda Gemoy", emoji: "🐼",
        title: "Tanker", tagClass: "badge-panda", skinClass: "skin-panda",
        perkDesc: "Perisai +3s, Smash +160m",
        shieldBonus: 3.0, slowBonus: 0, smashBonus: 160, coinBonus: 50,
        maxJumps: 2, price: 2800
    },
    {
        id: "duck", name: "Bebek Super", emoji: "🦆",
        title: "Mythic", tagClass: "badge-duck", skinClass: "skin-duck",
        perkDesc: "Lompat +25%, Koin +100m, TRIPLE JUMP!",
        shieldBonus: 1.0, slowBonus: 1.0, smashBonus: 140, coinBonus: 100,
        maxJumps: 3, jumpBonus: 0.25, price: 3500
    }
];

/* ================= ELEMEN DOM ================= */
const board = document.getElementById("board");
const area = document.getElementById("area");
const dinoElement = document.getElementById("dino");
const dinoShadowEl = document.getElementById("dino-shadow");
const airWarningIndicator = document.getElementById("air-warning-indicator");
const scoreEl = document.getElementById("score");
const coinEl = document.getElementById("coin");
const levelEl = document.getElementById("level");
const hudHighScoreEl = document.getElementById("hud-high-score");
const hudSpeedEl = document.getElementById("hud-speed");
const bannerEl = document.getElementById("banner");
const layers = [document.getElementById("bg-a"), document.getElementById("bg-b")];

// Partikel Cuaca & Overlay Skill
const weatherCanvas = document.getElementById("weather-canvas");
const weatherCtx = weatherCanvas.getContext("2d");
const speedLinesCanvas = document.getElementById("speed-lines-canvas");
const speedLinesCtx = speedLinesCanvas ? speedLinesCanvas.getContext("2d") : null;
const parallaxCloudsEl = document.getElementById("parallax-clouds");
const shieldAuraOverlay = document.getElementById("shield-aura-overlay");
const timeWarpOverlay = document.getElementById("time-warp-overlay");
const magnetAuraOverlay = document.getElementById("magnet-aura-overlay");
const coinFlyContainer = document.getElementById("coin-fly-container");
const skillActiveBadge = document.getElementById("skill-active-badge");

// Elemen Tombol Skill
const skillsBar = document.getElementById("skills-bar");
const skillShieldBtn = document.getElementById("skill-shield-btn");
const skillSlowBtn = document.getElementById("skill-slow-btn");
const shieldStatusEl = document.getElementById("shield-status");
const slowStatusEl = document.getElementById("slow-status");
const shieldBarFill = document.getElementById("shield-bar-fill");
const slowBarFill = document.getElementById("slow-bar-fill");

// Navigasi & Modal
const mainMenuEl = document.getElementById("main-menu");
const characterModalEl = document.getElementById("character-modal");
const guideModalEl = document.getElementById("guide-modal");
const pauseModalEl = document.getElementById("pause-modal");
const gameOverEl = document.getElementById("game-over");
const shopModalEl = document.getElementById("shop-modal");
const achievementModalEl = document.getElementById("achievement-modal");
const leaderboardModalEl = document.getElementById("leaderboard-modal");
const upgradeModalEl = document.getElementById("upgrade-modal");
const giftModalEl = document.getElementById("gift-modal");
const settingsModalEl = document.getElementById("settings-modal");

const btnMenuPlay = document.getElementById("btn-menu-play");
const btnMenuChar = document.getElementById("btn-menu-char");
const btnMenuGuide = document.getElementById("btn-menu-guide");
const btnMenuShop = document.getElementById("btn-menu-shop");
const btnMenuAchievement = document.getElementById("btn-menu-achievement");
const btnMenuLeaderboard = document.getElementById("btn-menu-leaderboard");
const btnMenuUpgrades = document.getElementById("btn-menu-upgrades");
const btnMenuSettings = document.getElementById("btn-menu-settings");
const btnSettingsToggle = document.getElementById("btn-settings-toggle");
const btnDailyGift = document.getElementById("btn-daily-gift");
const giftStatusText = document.getElementById("gift-status-text");

const menuBtnQuickChar = document.getElementById("menu-btn-quick-char");
const menuActiveCharName = document.getElementById("menu-active-char-name");
const menuHighScoreEl = document.getElementById("menu_high_score");
const menuWalletDisplay = document.getElementById("menu-wallet-display");

const charGrid = document.getElementById("char-grid");
const btnCloseChar = document.getElementById("btn-close-char");
const btnCharConfirm = document.getElementById("btn-char-confirm");

const btnCloseGuide = document.getElementById("btn-close-guide");
const btnGuidePlay = document.getElementById("btn-guide-play");

const btnPause = document.getElementById("btn-pause");
const btnPauseResume = document.getElementById("btn-pause-resume");
const btnPauseRestart = document.getElementById("btn-pause-restart");
const btnPauseMenu = document.getElementById("btn-pause-menu");

const retryBtn = document.getElementById("retry-button");
const gameoverMenuBtn = document.getElementById("gameover-menu-button");
const finalCharNameEl = document.getElementById("final_char_name");
const finalScoreEl = document.getElementById("final_score");
const finalCoinsEl = document.getElementById("final_coins");
const finalTotalEl = document.getElementById("final_total");
const finalHighScoreEl = document.getElementById("final_high_score");
const finalComboMaxEl = document.getElementById("final_combo_max");
const newRecordBadge = document.getElementById("new-record-badge");

const btnSoundToggle = document.getElementById("btn-sound-toggle");

// Upgrade Modal Elements
const upgradeGrid = document.getElementById("upgrade-grid");
const upgradeWalletAmount = document.getElementById("upgrade-wallet-amount");
const btnCloseUpgrade = document.getElementById("btn-close-upgrade");
const btnUpgradeBack = document.getElementById("btn-upgrade-back");

// Gift Modal Elements
const btnCloseGift = document.getElementById("btn-close-gift");
const btnClaimGift = document.getElementById("btn-claim-gift");
const giftResultTitle = document.getElementById("gift-result-title");
const giftResultDesc = document.getElementById("gift-result-desc");
const giftBoxAnim = document.getElementById("gift-box-anim");

// Settings Modal Elements
const btnCloseSettings = document.getElementById("btn-close-settings");
const btnSettingsBack = document.getElementById("btn-settings-back");
const settingSfx = document.getElementById("setting-sfx");
const settingBgm = document.getElementById("setting-bgm");
const settingSpeedlines = document.getElementById("setting-speedlines");
const settingParallax = document.getElementById("setting-parallax");

// Leaderboard Tabs
const tabLbLocal = document.getElementById("tab-lb-local");
const tabLbGlobal = document.getElementById("tab-lb-global");
const lbDesc = document.getElementById("lb-desc");
let currentLbTab = "local";

// New DOM Elements
const shopGrid = document.getElementById("shop-grid");
const walletAmountEl = document.getElementById("wallet-amount");
const btnCloseShop = document.getElementById("btn-close-shop");
const btnShopBack = document.getElementById("btn-shop-back");

const achievementGrid = document.getElementById("achievement-grid");
const btnCloseAchievement = document.getElementById("btn-close-achievement");
const btnAchievementBack = document.getElementById("btn-achievement-back");

const leaderboardBody = document.getElementById("leaderboard-body");
const btnCloseLeaderboard = document.getElementById("btn-close-leaderboard");
const btnLeaderboardBack = document.getElementById("btn-leaderboard-back");

const comboHud = document.getElementById("combo-hud");
const comboCountEl = document.getElementById("combo-count");
const comboMultEl = document.getElementById("combo-mult");

const dailyChallengeDesc = document.getElementById("daily-challenge-desc");
const dailyChallengeProgress = document.getElementById("daily-challenge-progress");

const btnShareWa = document.getElementById("btn-share-wa");
const btnShareTw = document.getElementById("btn-share-tw");

const mobileControls = document.getElementById("mobile-controls");
const btnMobileDuck = document.getElementById("btn-mobile-duck");
const menuWalletCoins = document.getElementById("menu-wallet-coins");

/* ================= AUDIO & SUARA ================= */
function getGameSettings() {
    try {
        const raw = localStorage.getItem("dino_run_settings");
        return raw ? JSON.parse(raw) : { sfx: true, bgm: true, speedLines: true, parallax: true };
    } catch(e) { return { sfx: true, bgm: true, speedLines: true, parallax: true }; }
}
function saveGameSettings(s) {
    try { localStorage.setItem("dino_run_settings", JSON.stringify(s)); } catch(e){}
}
let gameSettings = getGameSettings();

let isMuted = localStorage.getItem("dino_run_muted") === "true";
btnSoundToggle.textContent = isMuted ? "🔇" : "🔊";

function toggleSound() {
    isMuted = !isMuted;
    localStorage.setItem("dino_run_muted", String(isMuted));
    btnSoundToggle.textContent = isMuted ? "🔇" : "🔊";
    if (isMuted) stopBGM();
    else if (gameState === "PLAYING" && S && gameSettings.bgm) startBGM(S.bgKey || 0);
}

let audioCtx = null;
function getAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume();
    }
    return audioCtx;
}

function playSynthTone(freq, type, duration, gainVal = 0.2) {
    if (isMuted || !gameSettings.sfx) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(gainVal, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.05);
    } catch (e) {}
}

function playSynthMagnet() {
    if (isMuted || !gameSettings.sfx) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        [440, 554, 659, 880, 1108].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.05);
            gain.gain.setValueAtTime(0.18, now + idx * 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.2);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.05);
            osc.stop(now + idx * 0.05 + 0.22);
        });
    } catch (e) {}
}

function playSynthShield() {
    if (isMuted) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        [440, 554, 659, 880].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(freq, now + idx * 0.06);
            gain.gain.setValueAtTime(0.2, now + idx * 0.06);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.06);
            osc.stop(now + idx * 0.06 + 0.28);
        });
    } catch (e) {}
}

function playSynthSmash() {
    if (isMuted) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.25);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);
    } catch (e) {}
}

function playSynthSlow() {
    if (isMuted) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.45);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.48);
    } catch (e) {}
}

function playSynthRecharge() {
    if (isMuted) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        [523.25, 659.25].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.1);
            gain.gain.setValueAtTime(0.18, now + idx * 0.1);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.25);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.1);
            osc.stop(now + idx * 0.1 + 0.28);
        });
    } catch (e) {}
}

function playSynthSelect() {
    playSynthTone(587.33, "triangle", 0.18, 0.25);
}

function playAnimalSound(charId) {
    if (isMuted) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (charId === "chicken") {
            [680, 840, 1020].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, now + idx * 0.05);
                gain.gain.setValueAtTime(0.18, now + idx * 0.05);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.08);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.05);
                osc.stop(now + idx * 0.05 + 0.1);
            });
        } else if (charId === "rabbit") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(320, now);
            osc.frequency.exponentialRampToValueAtTime(780, now + 0.18);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.22);
        } else if (charId === "cat") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(880, now);
            osc.frequency.exponentialRampToValueAtTime(620, now + 0.26);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.3);
        } else if (charId === "fox") {
            [550, 720].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = "triangle";
                osc.frequency.setValueAtTime(freq, now + idx * 0.09);
                gain.gain.setValueAtTime(0.2, now + idx * 0.09);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.12);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.09);
                osc.stop(now + idx * 0.09 + 0.14);
            });
        } else if (charId === "frog") {
            [170, 230].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = "sawtooth";
                osc.frequency.setValueAtTime(freq, now + idx * 0.1);
                gain.gain.setValueAtTime(0.18, now + idx * 0.1);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.12);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.1);
                osc.stop(now + idx * 0.1 + 0.14);
            });
        } else if (charId === "panda") {
            [260, 390].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = "triangle";
                osc.frequency.setValueAtTime(freq, now + idx * 0.1);
                gain.gain.setValueAtTime(0.22, now + idx * 0.1);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.25);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.1);
                osc.stop(now + idx * 0.1 + 0.28);
            });
        } else if (charId === "duck") {
            [440, 520].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = "sawtooth";
                osc.frequency.setValueAtTime(freq, now + idx * 0.08);
                gain.gain.setValueAtTime(0.16, now + idx * 0.08);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.16);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.08);
                osc.stop(now + idx * 0.08 + 0.18);
            });
        } else {
            playSynthTone(587.33, "triangle", 0.18, 0.25);
        }
    } catch (e) {}
}

/* ================= SVG GENERATOR UNTUK KARAKTER HEWAN ================= */
function getCharacterSVG(charId, mode = "run") {
    if (charId === "chicken") {
        return `<svg class="animal-avatar animal-chicken" viewBox="0 0 110 110" width="100%" height="100%">
  <!-- Ekor Bulu Ayam Kuning & Emas -->
  <g class="tail-feathers">
    <path d="M22 55 C12 45, 10 32, 24 35 C16 25, 26 18, 36 28 C30 18, 42 16, 46 32 Z" fill="#FFCA28" stroke="#FFA000" stroke-width="2"/>
  </g>
  <!-- Kaki Belakang Oranye Alami -->
  <g class="leg-back">
    <path d="M48 76 L44 95 L34 97 M44 95 L44 99 M44 95 L52 97" fill="none" stroke="#E65100" stroke-width="3.5" stroke-linecap="round"/>
  </g>
  <!-- Badan Ayam Kuning Alami -->
  <ellipse cx="52" cy="60" rx="30" ry="24" fill="#FFD54F" stroke="#FFB300" stroke-width="2.5"/>
  <!-- Highlight Perut Kuning Lembut -->
  <path d="M35 68 C45 78, 65 76, 74 65 C68 76, 48 82, 35 68 Z" fill="#FFF176"/>
  <!-- Kaki Depan Oranye Alami -->
  <g class="leg-front">
    <path d="M60 76 L64 95 L54 97 M64 95 L64 99 M64 95 L72 97" fill="none" stroke="#FB8C00" stroke-width="3.5" stroke-linecap="round"/>
  </g>
  <!-- Sayap Kepak Kuning Emas -->
  <g class="wing-flap">
    <path d="M42 54 C46 44, 64 46, 68 56 C64 68, 44 68, 42 54 Z" fill="#FFCA28" stroke="#FFB300" stroke-width="2"/>
    <path d="M48 56 C52 50, 60 52, 62 58" fill="none" stroke="#FFF9C4" stroke-width="1.8" stroke-linecap="round"/>
  </g>
  <!-- Kepala Ayam Kuning dengan Jengger & Gelambir Merah Alami -->
  <g class="head-bob">
    <path d="M84 62 C84 67, 78 69, 78 64 Z" fill="#E53935"/>
    <circle cx="75" cy="42" r="16" fill="#FFD54F" stroke="#FFB300" stroke-width="2.5"/>
    <path d="M66 30 C64 22, 70 20, 72 26 C74 18, 80 18, 82 25 C84 20, 90 22, 88 30 Z" fill="#E53935" stroke="#C62828" stroke-width="1.5"/>
    <circle cx="78" cy="40" r="4.5" fill="#212121"/>
    <circle cx="79.5" cy="38.5" r="1.8" fill="#FFFFFF"/>
    <polygon points="86,42 98,46 86,52" fill="#FF9800" stroke="#E65100" stroke-width="1.5"/>
    <ellipse cx="73" cy="48" rx="3.5" ry="2" fill="#FF8A80" opacity="0.6"/>
  </g>
</svg>`;
    }
    if (charId === "rabbit") {
        return `<svg class="animal-avatar animal-rabbit" viewBox="0 0 110 110" width="100%" height="100%">
  <!-- Ekor Putih Fluffy -->
  <circle class="tail-wiggle" cx="22" cy="62" r="9" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="2"/>
  <!-- Kaki Belakang Putih -->
  <g class="leg-back">
    <ellipse cx="38" cy="74" rx="14" ry="10" fill="#F5F5F5" stroke="#BDBDBD" stroke-width="2"/>
    <ellipse cx="34" cy="94" rx="11" ry="5" fill="#FFFFFF" stroke="#BDBDBD" stroke-width="2"/>
  </g>
  <!-- Tubuh Kelinci Putih Bersih Alami -->
  <ellipse cx="50" cy="62" rx="28" ry="22" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="2.5"/>
  <ellipse cx="54" cy="64" rx="18" ry="14" fill="#FAFAFA"/>
  <!-- Kaki Depan Putih -->
  <g class="leg-front">
    <ellipse cx="68" cy="74" rx="8" ry="12" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="2"/>
    <ellipse cx="70" cy="94" rx="9" ry="5" fill="#FFFFFF" stroke="#BDBDBD" stroke-width="2"/>
  </g>
  <!-- Kepala & Telinga Pink Alami -->
  <g class="head-bob">
    <g class="ear-bounce">
      <path d="M62 30 C56 12, 60 4, 68 6 C74 8, 72 20, 70 30 Z" fill="#F5F5F5" stroke="#BDBDBD" stroke-width="2"/>
      <path d="M64 26 C60 14, 62 8, 67 9 C71 10, 69 18, 68 26 Z" fill="#FF80AB" opacity="0.75"/>
      <path d="M72 30 C70 10, 76 2, 84 5 C90 8, 86 20, 80 30 Z" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="2"/>
      <path d="M74 26 C73 12, 78 6, 83 8 C87 10, 83 18, 78 26 Z" fill="#FF80AB" opacity="0.85"/>
    </g>
    <circle cx="76" cy="44" r="16" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="2.5"/>
    <circle cx="81" cy="42" r="4.5" fill="#3E2723"/>
    <circle cx="82.5" cy="40.5" r="1.8" fill="#FFFFFF"/>
    <polygon points="89,45 93,48 89,51" fill="#FF4081"/>
    <line x1="86" y1="48" x2="98" y2="46" stroke="#BDBDBD" stroke-width="1.2"/>
    <line x1="86" y1="50" x2="97" y2="52" stroke="#BDBDBD" stroke-width="1.2"/>
    <ellipse cx="76" cy="49" rx="4" ry="2.5" fill="#FF80AB" opacity="0.45"/>
  </g>
</svg>`;
    }
    if (charId === "cat") {
        return `<svg class="animal-avatar animal-cat" viewBox="0 0 110 110" width="100%" height="100%">
  <!-- Ekor Kucing Belang Oren Alami -->
  <g class="tail-swish">
    <path d="M24 64 C12 60, 6 42, 14 30 C18 24, 26 26, 24 32 C18 40, 18 52, 28 58 Z" fill="#FB8C00" stroke="#E65100" stroke-width="2"/>
    <path d="M12 36 Q18 34 20 40" stroke="#D84315" stroke-width="2" fill="none"/>
    <path d="M14 46 Q22 44 22 50" stroke="#D84315" stroke-width="2" fill="none"/>
  </g>
  <!-- Kaki Belakang Kucing Oren -->
  <g class="leg-back">
    <path d="M38 68 C34 76, 32 86, 30 95 L38 97" fill="none" stroke="#F57C00" stroke-width="5" stroke-linecap="round"/>
  </g>
  <!-- Badan Kucing Oren dengan Corak Belang Tabby -->
  <ellipse cx="52" cy="62" rx="28" ry="19" fill="#FFA726" stroke="#E65100" stroke-width="2.5"/>
  <ellipse cx="54" cy="66" rx="18" ry="11" fill="#FFF8E1"/>
  <path d="M44 45 Q48 52 44 56 M54 44 Q58 52 54 56 M64 45 Q66 52 64 56" stroke="#D84315" stroke-width="2.5" stroke-linecap="round" fill="none"/>
  <!-- Kaki Depan Kucing Oren -->
  <g class="leg-front">
    <path d="M68 68 C72 76, 74 86, 76 95 L84 96" fill="none" stroke="#FB8C00" stroke-width="5" stroke-linecap="round"/>
  </g>
  <!-- Kepala Kucing Oren dengan Telinga & Mata Hijau Kucing Asli -->
  <g class="head-bob">
    <polygon points="66,32 72,16 80,26" fill="#FB8C00" stroke="#E65100" stroke-width="2"/>
    <polygon points="68,30 73,20 78,26" fill="#FF80AB"/>
    <polygon points="76,30 84,14 92,26" fill="#FFA726" stroke="#E65100" stroke-width="2"/>
    <polygon points="78,28 84,18 89,26" fill="#FF80AB"/>
    <circle cx="78" cy="44" r="16" fill="#FFA726" stroke="#E65100" stroke-width="2.5"/>
    <ellipse cx="78" cy="48" rx="8" ry="5" fill="#FFF8E1"/>
    <!-- Mata hijau emerald khas kucing asli -->
    <ellipse cx="82" cy="40" rx="4" ry="5" fill="#43A047"/>
    <ellipse cx="83" cy="40" rx="1.6" ry="4.2" fill="#212121"/>
    <circle cx="83.8" cy="38" r="1.3" fill="#FFFFFF"/>
    <!-- Hidung pink & kumis -->
    <polygon points="87,46 89,48 85,48" fill="#FF4081"/>
    <path d="M85 48 Q87 52 89 48" fill="none" stroke="#E65100" stroke-width="1.2"/>
    <line x1="84" y1="46" x2="98" y2="44" stroke="#FFF3E0" stroke-width="1.4"/>
    <line x1="84" y1="49" x2="97" y2="51" stroke="#FFF3E0" stroke-width="1.4"/>
  </g>
</svg>`;
    }
    if (charId === "fox") {
        return `<svg class="animal-avatar animal-fox" viewBox="0 0 110 110" width="100%" height="100%">
  <!-- Ekor Rubah Merah Lebat dengan Ujung Putih Khas -->
  <g class="tail-swish">
    <path d="M26 62 C10 56, -4 38, 2 24 C8 12, 24 16, 26 28 C28 40, 32 52, 34 58 Z" fill="#E64A19" stroke="#BF360C" stroke-width="2.5"/>
    <path d="M2 24 C8 12, 24 16, 22 24 C14 28, 8 32, 2 24 Z" fill="#FFFFFF" stroke="#EEEEEE" stroke-width="1.5"/>
  </g>
  <!-- Kaki Belakang Hitam Khas Rubah (Black Stockings) -->
  <g class="leg-back">
    <path d="M40 70 L34 88 L26 95" fill="none" stroke="#263238" stroke-width="4.5" stroke-linecap="round"/>
  </g>
  <!-- Tubuh Rubah Merah Alami -->
  <ellipse cx="54" cy="62" rx="28" ry="18" fill="#E64A19" stroke="#BF360C" stroke-width="2.5"/>
  <!-- Dada & Perut Putih Bersih -->
  <path d="M50 56 C60 56, 72 62, 70 74 C58 78, 44 72, 50 56 Z" fill="#FFFFFF"/>
  <!-- Kaki Depan Hitam Khas Rubah -->
  <g class="leg-front">
    <path d="M70 70 L76 88 L84 95" fill="none" stroke="#37474F" stroke-width="4.5" stroke-linecap="round"/>
  </g>
  <!-- Kepala Rubah Merah, Pipi Putih & Moncong Runcing -->
  <g class="head-bob">
    <polygon points="68,28 72,10 82,22" fill="#D84315" stroke="#BF360C" stroke-width="2"/>
    <polygon points="70,14 72,10 76,16" fill="#212121"/>
    <polygon points="78,28 84,8 94,22" fill="#E64A19" stroke="#BF360C" stroke-width="2"/>
    <polygon points="81,14 84,8 89,16" fill="#212121"/>
    <polygon points="82,24 85,16 90,22" fill="#FFFFFF"/>
    <polygon points="68,40 82,30 96,44 82,54" fill="#E64A19" stroke="#BF360C" stroke-width="2"/>
    <polygon points="78,44 96,44 86,54" fill="#FFFFFF"/>
    <ellipse cx="83" cy="38" rx="3.5" ry="4.5" fill="#212121"/>
    <circle cx="84" cy="36.5" r="1.5" fill="#FFFFFF"/>
    <circle cx="96" cy="44" r="2.5" fill="#212121"/>
  </g>
</svg>`;
    }
    if (charId === "frog") {
        return `<svg class="animal-avatar animal-frog" viewBox="0 0 110 110" width="100%" height="100%">
  <!-- Kaki Belakang Katak Hijau Alami -->
  <g class="leg-back">
    <path d="M34 66 C22 66, 18 82, 26 88 L20 95 M26 88 L28 95" fill="none" stroke="#388E3C" stroke-width="5" stroke-linecap="round"/>
  </g>
  <!-- Badan Katak Hijau Alami -->
  <ellipse cx="54" cy="62" rx="28" ry="20" fill="#4CAF50" stroke="#388E3C" stroke-width="2.5"/>
  <!-- Perut Kuning Krem Alami -->
  <ellipse cx="58" cy="66" rx="18" ry="12" fill="#FFF9C4"/>
  <!-- Bintik-bintik Katak Alami -->
  <circle cx="44" cy="52" r="3" fill="#2E7D32" opacity="0.6"/>
  <circle cx="56" cy="50" r="2.5" fill="#2E7D32" opacity="0.6"/>
  <circle cx="40" cy="60" r="2" fill="#2E7D32" opacity="0.6"/>
  <!-- Kaki Depan Katak Hijau -->
  <g class="leg-front">
    <path d="M68 68 L74 86 L82 95 M74 86 L74 95" fill="none" stroke="#43A047" stroke-width="5" stroke-linecap="round"/>
  </g>
  <!-- Kepala Katak dengan Mata Besar & Mahkota Emas -->
  <g class="head-bob">
    <circle cx="68" cy="32" r="9" fill="#4CAF50" stroke="#388E3C" stroke-width="2"/>
    <circle cx="68" cy="32" r="6" fill="#FFEB3B"/>
    <circle cx="69" cy="32" r="3.5" fill="#212121"/>
    <circle cx="82" cy="32" r="10" fill="#4CAF50" stroke="#388E3C" stroke-width="2"/>
    <circle cx="82" cy="32" r="7" fill="#FFEB3B"/>
    <circle cx="83" cy="32" r="4" fill="#212121"/>
    <circle cx="84.5" cy="30" r="1.8" fill="#FFFFFF"/>
    <!-- Mahkota Emas Kerajaan -->
    <polygon points="72,22 75,10 78,16 82,8 86,16 89,10 92,22" fill="#FFD700" stroke="#FFA000" stroke-width="1.5"/>
    <circle cx="82" cy="18" r="1.8" fill="#E91E63"/>
    <path d="M64 48 Q78 58 92 46" fill="none" stroke="#1B5E20" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="70" cy="46" r="4" fill="#FF80AB" opacity="0.5"/>
    <circle cx="88" cy="46" r="4" fill="#FF80AB" opacity="0.5"/>
  </g>
</svg>`;
    }
    if (charId === "panda") {
        return `<svg class="animal-avatar animal-panda" viewBox="0 0 110 110" width="100%" height="100%">
  <!-- Ekor Panda Alami -->
  <circle cx="24" cy="62" r="6" fill="#212121"/>
  <!-- Kaki Belakang Hitam -->
  <g class="leg-back">
    <ellipse cx="38" cy="78" rx="9" ry="15" fill="#212121"/>
    <ellipse cx="36" cy="94" rx="10" ry="5" fill="#212121"/>
  </g>
  <!-- Badan Panda Putih Bersih Alami -->
  <ellipse cx="54" cy="62" rx="28" ry="22" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="2.5"/>
  <!-- Rompi Hitam Khas Panda di Dada & Bahu -->
  <path d="M42 46 C52 44, 62 44, 70 50 C68 64, 40 64, 42 46 Z" fill="#212121"/>
  <!-- Kaki Depan Hitam -->
  <g class="leg-front">
    <ellipse cx="68" cy="76" rx="9" ry="15" fill="#212121"/>
    <ellipse cx="72" cy="94" rx="10" ry="5" fill="#212121"/>
  </g>
  <!-- Daun Bambu Camilan Panda Hijau Segar -->
  <g class="tail-swish">
    <path d="M64 46 C54 44, 40 38, 30 42 C24 44, 26 36, 36 34 C46 32, 58 38, 66 42 Z" fill="#43A047" stroke="#2E7D32" stroke-width="1.2"/>
  </g>
  <!-- Kepala Panda Putih dengan Telinga & Lingkar Mata Hitam Ikonik -->
  <g class="head-bob">
    <circle cx="66" cy="22" r="8" fill="#212121"/>
    <circle cx="86" cy="22" r="8" fill="#212121"/>
    <circle cx="76" cy="38" r="18" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="2"/>
    <ellipse cx="72" cy="36" rx="5" ry="6" fill="#212121" transform="rotate(-15 72 36)"/>
    <circle cx="72.5" cy="36" r="2" fill="#FFFFFF"/>
    <ellipse cx="84" cy="36" rx="5" ry="6" fill="#212121" transform="rotate(15 84 36)"/>
    <circle cx="83.5" cy="36" r="2" fill="#FFFFFF"/>
    <ellipse cx="78" cy="44" rx="3" ry="2" fill="#212121"/>
    <path d="M76 46 Q78 49 80 46" fill="none" stroke="#212121" stroke-width="1.5"/>
    <circle cx="68" cy="44" r="3" fill="#FF80AB" opacity="0.45"/>
    <circle cx="86" cy="44" r="3" fill="#FF80AB" opacity="0.45"/>
  </g>
</svg>`;
    }
    if (charId === "duck") {
        return `<svg class="animal-avatar animal-duck" viewBox="0 0 110 110" width="100%" height="100%">
  <!-- Ekor Bebek Kuning Alami -->
  <g class="tail-swish">
    <path d="M52 46 C34 40, 16 34, 4 38 C-2 40, 0 30, 14 26 C28 22, 46 32, 56 40 Z" fill="#FDD835" stroke="#FBC02D" stroke-width="1.5"/>
  </g>
  <!-- Kaki Belakang Bebek Oranye Berselaput -->
  <g class="leg-back">
    <path d="M44 76 L40 92 L30 96 L48 96 Z" fill="#FF9800" stroke="#E65100" stroke-width="1.5"/>
  </g>
  <!-- Badan Bebek Kuning Cerah Alami -->
  <ellipse cx="54" cy="62" rx="28" ry="22" fill="#FFEB3B" stroke="#FBC02D" stroke-width="2.5"/>
  <!-- Kaki Depan Bebek Oranye Berselaput -->
  <g class="leg-front">
    <path d="M62 76 L66 92 L56 96 L74 96 Z" fill="#FFA726" stroke="#E65100" stroke-width="1.5"/>
  </g>
  <!-- Sayap Bebek Kuning -->
  <g class="wing-flap">
    <ellipse cx="50" cy="58" rx="14" ry="10" fill="#FDD835" stroke="#FBC02D" stroke-width="2"/>
    <path d="M42 58 C46 52, 54 52, 58 58" fill="none" stroke="#FFF9C4" stroke-width="2"/>
  </g>
  <!-- Kepala Bebek Kuning dengan Paruh Oranye Lebar Alami -->
  <g class="head-bob">
    <circle cx="74" cy="40" r="16" fill="#FFEB3B" stroke="#FBC02D" stroke-width="2.5"/>
    <circle cx="76" cy="36" r="4" fill="#212121"/>
    <circle cx="77.5" cy="34.5" r="1.6" fill="#FFFFFF"/>
    <path d="M84 40 Q98 40 102 46 Q92 52 82 48 Z" fill="#FF9800" stroke="#E65100" stroke-width="2"/>
    <circle cx="72" cy="46" r="3" fill="#FF8A80" opacity="0.6"/>
  </g>
</svg>`;
    }
    // Default / Classic preview
    return `<svg class="animal-avatar animal-dino" viewBox="0 0 110 110" width="100%" height="100%">
  <g class="tail-swish">
    <path d="M26 68 C14 74, 4 68, 0 60 C8 58, 20 60, 28 62 Z" fill="#43A047" stroke="#2E7D32" stroke-width="2"/>
  </g>
  <g class="leg-back">
    <path d="M42 76 L36 94 L26 96" fill="none" stroke="#2E7D32" stroke-width="5" stroke-linecap="round"/>
  </g>
  <ellipse cx="50" cy="62" rx="26" ry="18" fill="#4CAF50" stroke="#2E7D32" stroke-width="2.5"/>
  <ellipse cx="52" cy="66" rx="16" ry="11" fill="#C8E6C9"/>
  <polygon points="36,50 38,44 42,48" fill="#2E7D32"/>
  <polygon points="44,48 48,42 52,47" fill="#2E7D32"/>
  <polygon points="54,48 58,42 62,48" fill="#2E7D32"/>
  <g class="leg-front">
    <path d="M62 76 L68 94 L78 96" fill="none" stroke="#388E3C" stroke-width="5" stroke-linecap="round"/>
  </g>
  <path d="M66 62 L74 64 L72 68" fill="none" stroke="#2E7D32" stroke-width="3" stroke-linecap="round"/>
  <g class="head-bob">
    <path d="M60 46 L76 30 L98 32 L100 48 L80 54 Z" fill="#4CAF50" stroke="#2E7D32" stroke-width="2.5"/>
    <circle cx="82" cy="38" r="4.5" fill="#212121"/>
    <circle cx="83.5" cy="36.5" r="1.8" fill="#FFFFFF"/>
    <polygon points="86,48 88,44 90,48" fill="#FFFFFF"/>
    <polygon points="92,48 94,44 96,48" fill="#FFFFFF"/>
  </g>
</svg>`;
}

function playSynthCombo() {
    if (isMuted) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const baseFreq = 440 + (combo * 30);
        [baseFreq, baseFreq * 1.25].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "square";
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);
            gain.gain.setValueAtTime(0.12, now + idx * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.15);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.18);
        });
    } catch (e) {}
}

const audio_jump = new Audio("audio/jump.wav");
const audio_coin = new Audio("audio/coin.wav");
const audio_explosion = new Audio("audio/explosion.ogg");
const audio_lose = new Audio("audio/lose.wav");

function playAudio(audio) {
    if (!audio || isMuted || !gameSettings.sfx) return;
    try {
        audio.currentTime = 0;
        const promise = audio.play();
        if (promise && promise.catch) promise.catch(() => {});
    } catch (e) {}
}

/* ================= BGM (PROCEDURAL MUSIC) ================= */
let bgmInterval = null;
let bgmGainNode = null;
let bgmOscNodes = [];

const BGM_PATTERNS = {
    0: { notes: [293.66, 329.63, 369.99, 440, 493.88, 440, 369.99, 329.63], tempo: 200, type: "sine" },
    1: { notes: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33], tempo: 380, type: "triangle" },
    2: { notes: [220, 261.63, 220, 293.66, 261.63, 220, 196, 220], tempo: 280, type: "square" },
    3: { notes: [329.63, 392, 440, 523.25, 440, 392, 329.63, 392], tempo: 220, type: "triangle" }
};

function startBGM(biomeIdx) {
    stopBGM();
    if (isMuted || !gameSettings.bgm) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const pattern = BGM_PATTERNS[biomeIdx] || BGM_PATTERNS[0];
    let noteIdx = 0;

    bgmGainNode = ctx.createGain();
    bgmGainNode.gain.setValueAtTime(0.08, ctx.currentTime);
    bgmGainNode.connect(ctx.destination);

    bgmInterval = setInterval(() => {
        if (isMuted || gameState !== "PLAYING") return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const noteGain = ctx.createGain();
            osc.type = pattern.type;
            osc.frequency.setValueAtTime(pattern.notes[noteIdx % pattern.notes.length], now);
            noteGain.gain.setValueAtTime(0.08, now);
            noteGain.gain.exponentialRampToValueAtTime(0.001, now + (pattern.tempo / 1000) * 0.9);
            osc.connect(noteGain);
            noteGain.connect(bgmGainNode);
            osc.start(now);
            osc.stop(now + (pattern.tempo / 1000));
            noteIdx++;
        } catch (e) {}
    }, pattern.tempo);
}

function stopBGM() {
    if (bgmInterval) { clearInterval(bgmInterval); bgmInterval = null; }
    bgmOscNodes.forEach(n => { try { n.stop(); } catch (e) {} });
    bgmOscNodes = [];
}

/* ================= PRELOAD ASSET ================= */
const ASSETS_TO_PRELOAD = [
    "images/default/run1.png", "images/default/run2.png", "images/default/run3.png", "images/default/run4.png",
    "images/default/run5.png", "images/default/run6.png", "images/default/run7.png", "images/default/run8.png",
    "images/obstacle/redbox.png", "images/obstacle/air-mine.png",
    "images/obstacle/gravestone.png", "images/obstacle/skeleton.jpg",
    "images/coin/coin.png", "images/effect/explode.png",
    "images/background/bg-desert.jpg", "images/background/bg-snow.jpg",
    "images/background/bg-graveyard.jpg", "images/background/bg-mountain.jpg"
];
ASSETS_TO_PRELOAD.forEach(src => { const img = new Image(); img.src = src; });

/* ================= STORAGE HELPERS ================= */
function getStoredHighScore() {
    try { return parseInt(localStorage.getItem("dino_run_highscore") || "0", 10) || 0; } catch (e) { return 0; }
}
function setStoredHighScore(val) {
    try { localStorage.setItem("dino_run_highscore", String(val)); } catch (e) {}
}

// Wallet (koin persisten)
function getWallet() {
    try { return parseInt(localStorage.getItem("dino_run_wallet") || "0", 10) || 0; } catch (e) { return 0; }
}
function addToWallet(amount) {
    const total = getWallet() + amount;
    try { localStorage.setItem("dino_run_wallet", String(total)); } catch (e) {}
    return total;
}
function spendFromWallet(amount) {
    const current = getWallet();
    if (current < amount) return false;
    try { localStorage.setItem("dino_run_wallet", String(current - amount)); } catch (e) {}
    return true;
}

// Owned Characters
function getOwnedCharacters() {
    try {
        const raw = localStorage.getItem("dino_run_owned_chars");
        return raw ? JSON.parse(raw) : ["classic"];
    } catch (e) { return ["classic"]; }
}
function addOwnedCharacter(charId) {
    const owned = getOwnedCharacters();
    if (!owned.includes(charId)) {
        owned.push(charId);
        try { localStorage.setItem("dino_run_owned_chars", JSON.stringify(owned)); } catch (e) {}
    }
}
function isCharOwned(charId) {
    return getOwnedCharacters().includes(charId);
}

// Game Stats (persistent)
function getGameStats() {
    try {
        const raw = localStorage.getItem("dino_run_stats");
        return raw ? JSON.parse(raw) : { totalGames: 0, totalCoins: 0, totalSmash: 0, maxCombo: 0, maxScore: 0 };
    } catch (e) { return { totalGames: 0, totalCoins: 0, totalSmash: 0, maxCombo: 0, maxScore: 0 }; }
}
function saveGameStats(stats) {
    try { localStorage.setItem("dino_run_stats", JSON.stringify(stats)); } catch (e) {}
}

// Leaderboard
function getLeaderboard() {
    try {
        const raw = localStorage.getItem("dino_run_leaderboard");
        return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
}
function addToLeaderboard(score, coins, charName) {
    const lb = getLeaderboard();
    lb.push({ score, coins, character: charName, date: new Date().toLocaleDateString("id-ID") });
    lb.sort((a, b) => b.score - a.score);
    const trimmed = lb.slice(0, 10);
    try { localStorage.setItem("dino_run_leaderboard", JSON.stringify(trimmed)); } catch (e) {}
}

// Global / Community Leaderboard Data
const GLOBAL_LEADERBOARD_DATA = [
    { rank: 1, name: "RexMaster99", score: 18450, character: "Rex Klasik 🦖", coins: 142, date: "Hari Ini" },
    { rank: 2, name: "SpeedyDuck", score: 15320, character: "Bebek Super 🦆", coins: 188, date: "Kemarin" },
    { rank: 3, name: "NinjaKitten", score: 13910, character: "Kucing Ninja 🐱", coins: 95, date: "Kemarin" },
    { rank: 4, name: "LompatSakti", score: 11840, character: "Katak Sakti 🐸", coins: 110, date: "3 hari lalu" },
    { rank: 5, name: "FoxRunner", score: 10450, character: "Rubah Licik 🦊", coins: 86, date: "4 hari lalu" },
    { rank: 6, name: "PandaGamer", score: 9820, character: "Panda Gemoy 🐼", coins: 74, date: "Minggu ini" },
    { rank: 7, name: "DinoRunnerID", score: 9150, character: "Rex Klasik 🦖", coins: 65, date: "Minggu ini" },
    { rank: 8, name: "AyamGacor", score: 8740, character: "Ayam Pemberani 🐔", coins: 70, date: "Minggu ini" }
];

// Upgrades System
const UPGRADE_CONFIG = {
    magnet: {
        name: "Durasi Magnet 🧲",
        desc: "Menarik koin otomatis di sekitarmu",
        base: 6.0,
        perLevel: 1.2,
        unit: "detik",
        costs: [100, 250, 500, 1000, 2000],
        icon: "🧲"
    },
    shield: {
        name: "Durasi Perisai 🛡️",
        desc: "Memperpanjang kekebalan saat skill aktif",
        base: 5.5,
        perLevel: 0.8,
        unit: "detik",
        costs: [150, 300, 600, 1200, 2500],
        icon: "🛡️"
    },
    coinValue: {
        name: "Nilai Koin 🪙",
        desc: "Bonus jarak tempuh setiap mengambil koin",
        base: 0,
        perLevel: 15,
        unit: "m skor",
        costs: [100, 200, 450, 900, 1800],
        icon: "🪙"
    }
};

function getUpgrades() {
    try {
        const raw = localStorage.getItem("dino_run_upgrades");
        return raw ? JSON.parse(raw) : { magnet: 0, shield: 0, coinValue: 0 };
    } catch (e) { return { magnet: 0, shield: 0, coinValue: 0 }; }
}

function saveUpgrades(u) {
    try { localStorage.setItem("dino_run_upgrades", JSON.stringify(u)); } catch (e) {}
}

function doUpgrade(type) {
    const upgrades = getUpgrades();
    const curLevel = upgrades[type] || 0;
    const cfg = UPGRADE_CONFIG[type];
    if (!cfg || curLevel >= cfg.costs.length) return false;
    const cost = cfg.costs[curLevel];
    if (spendFromWallet(cost)) {
        upgrades[type] = curLevel + 1;
        saveUpgrades(upgrades);
        playSynthRecharge();
        banner("⚡ " + cfg.name + " LEVEL " + upgrades[type] + "!");
        updateWalletDisplays();
        renderUpgradeGrid();
        return true;
    }
    return false;
}

// Daily Mystery Gift
function getLastGiftTime() {
    try { return parseInt(localStorage.getItem("dino_run_last_gift") || "0", 10) || 0; } catch (e) { return 0; }
}
function setLastGiftTime(t) {
    try { localStorage.setItem("dino_run_last_gift", String(t)); } catch (e) {}
}
function isGiftAvailable() {
    const last = getLastGiftTime();
    return (Date.now() - last) >= 86400000; // 24 jam
}
function updateGiftButtonUI() {
    if (!btnDailyGift || !giftStatusText) return;
    if (isGiftAvailable()) {
        giftStatusText.textContent = "Klaim Gratis! ✨";
        giftStatusText.style.color = "#76ff03";
        btnDailyGift.classList.add("available");
    } else {
        const leftMs = 86400000 - (Date.now() - getLastGiftTime());
        const leftHours = Math.ceil(leftMs / (1000 * 60 * 60));
        giftStatusText.textContent = "Kembali dlm " + leftHours + "j";
        giftStatusText.style.color = "#fffde7";
        btnDailyGift.classList.remove("available");
    }
}

// Achievements
const ACHIEVEMENTS = [
    { id: "first_run",    icon: "🏃", name: "Pelari Pemula",     desc: "Main untuk pertama kali" },
    { id: "score_1000",   icon: "🌟", name: "Petualang",         desc: "Capai skor 1000m" },
    { id: "score_5000",   icon: "🏆", name: "Sang Legenda",      desc: "Capai skor 5000m" },
    { id: "coins_100",    icon: "💰", name: "Kolektor Koin",     desc: "Kumpulkan 100 koin total" },
    { id: "smash_10",     icon: "💥", name: "Penghancur",        desc: "Hancurkan 10 rintangan total" },
    { id: "combo_10",     icon: "🔥", name: "Combo Master",      desc: "Raih combo x10 dalam 1 sesi" },
    { id: "all_biomes",   icon: "🌍", name: "Penjelajah Dunia",  desc: "Kunjungi semua 4 bioma" },
    { id: "buy_char",     icon: "🛒", name: "Shopaholic",        desc: "Beli 1 karakter dari toko" },
    { id: "all_chars",    icon: "👑", name: "Kolektor Lengkap",  desc: "Miliki semua karakter" },
    { id: "no_skill",     icon: "🎭", name: "Tanpa Bantuan",     desc: "Capai 1000m tanpa skill" }
];

function getEarnedAchievements() {
    try {
        const raw = localStorage.getItem("dino_run_achievements");
        return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
}
function earnAchievement(id) {
    const earned = getEarnedAchievements();
    if (!earned.includes(id)) {
        earned.push(id);
        try { localStorage.setItem("dino_run_achievements", JSON.stringify(earned)); } catch (e) {}
        const ach = ACHIEVEMENTS.find(a => a.id === id);
        if (ach) banner("🏆 " + ach.name + "!");
        return true;
    }
    return false;
}

function checkAchievements(sessionStats) {
    const stats = getGameStats();
    const earned = getEarnedAchievements();

    if (!earned.includes("first_run")) earnAchievement("first_run");
    if (sessionStats.score >= 1000 && !earned.includes("score_1000")) earnAchievement("score_1000");
    if (sessionStats.score >= 5000 && !earned.includes("score_5000")) earnAchievement("score_5000");
    if (stats.totalCoins >= 100 && !earned.includes("coins_100")) earnAchievement("coins_100");
    if (stats.totalSmash >= 10 && !earned.includes("smash_10")) earnAchievement("smash_10");
    if (sessionStats.maxCombo >= 10 && !earned.includes("combo_10")) earnAchievement("combo_10");
    if (sessionStats.biomesVisited >= 4 && !earned.includes("all_biomes")) earnAchievement("all_biomes");
    if (getOwnedCharacters().length > 1 && !earned.includes("buy_char")) earnAchievement("buy_char");
    if (getOwnedCharacters().length >= CHARACTERS.length && !earned.includes("all_chars")) earnAchievement("all_chars");
    if (sessionStats.score >= 1000 && !sessionStats.skillsUsed && !earned.includes("no_skill")) earnAchievement("no_skill");
}

// Daily Challenge
const DAILY_CHALLENGES = [
    { desc: "Capai skor 1500m", type: "score", target: 1500, reward: 100 },
    { desc: "Kumpulkan 20 koin dalam 1 sesi", type: "coins", target: 20, reward: 80 },
    { desc: "Hancurkan 3 rintangan", type: "smash", target: 3, reward: 120 },
    { desc: "Raih combo x5", type: "combo", target: 5, reward: 100 },
    { desc: "Capai Level Salju (5000m)", type: "score", target: 5000, reward: 60 },
    { desc: "Kumpulkan 30 koin dalam 1 sesi", type: "coins", target: 30, reward: 150 },
    { desc: "Capai skor 3000m", type: "score", target: 3000, reward: 200 }
];

function getDailyChallenge() {
    const dayIdx = Math.floor(Date.now() / 86400000) % DAILY_CHALLENGES.length;
    return DAILY_CHALLENGES[dayIdx];
}
function getDailyChallengeKey() {
    return "dino_daily_" + Math.floor(Date.now() / 86400000);
}
function isDailyChallengeCompleted() {
    try { return localStorage.getItem(getDailyChallengeKey()) === "done"; } catch (e) { return false; }
}
function completeDailyChallenge() {
    if (isDailyChallengeCompleted()) return;
    try { localStorage.setItem(getDailyChallengeKey(), "done"); } catch (e) {}
    const ch = getDailyChallenge();
    addToWallet(ch.reward);
    banner("📋 TANTANGAN SELESAI! +" + ch.reward + " KOIN!");
}

let highScore = getStoredHighScore();
hudHighScoreEl.textContent = highScore + " m";
menuHighScoreEl.textContent = highScore;

/* ================= SISTEM KARAKTER / SKIN ================= */
let selectedCharId = localStorage.getItem("dino_run_character_id") || "classic";
let activeChar = CHARACTERS.find(c => c.id === selectedCharId) || CHARACTERS[0];
// If selected char is not owned, fall back to classic
if (!isCharOwned(activeChar.id)) { activeChar = CHARACTERS[0]; selectedCharId = "classic"; }

function applyCharacterSkin(charObj) {
    if (!isCharOwned(charObj.id)) return;
    activeChar = charObj;
    selectedCharId = charObj.id;
    localStorage.setItem("dino_run_character_id", charObj.id);

    CHARACTERS.forEach(c => dinoElement.classList.remove(c.skinClass));
    dinoElement.classList.add(charObj.skinClass);

    if (charObj.id === "classic") {
        dinoElement.classList.add("is-classic");
        dinoElement.innerHTML = "";
    } else {
        dinoElement.classList.remove("is-classic");
        dinoElement.innerHTML = getCharacterSVG(charObj.id, "run");
    }

    menuActiveCharName.textContent = charObj.emoji + " " + charObj.name;
    finalCharNameEl.textContent = charObj.emoji + " " + charObj.name;

    renderCharacterGrid();
}

function renderCharacterGrid() {
    charGrid.innerHTML = "";
    const owned = getOwnedCharacters();
    CHARACTERS.forEach(char => {
        const isSelected = char.id === activeChar.id;
        const isOwned = owned.includes(char.id);
        const card = document.createElement("div");
        card.className = "char-card " + (isSelected ? "selected" : "") + (!isOwned ? " locked" : "");
        const previewHtml = char.id === "classic"
            ? `<div class="char-sprite-preview is-classic"></div>`
            : `<div class="char-sprite-preview">${getCharacterSVG(char.id, "preview")}</div>`;

        card.innerHTML = `
            <span class="char-badge-tag ${char.tagClass}">${char.title}</span>
            <div class="char-emoji">${char.emoji}</div>
            ${previewHtml}
            <div class="char-name">${char.name}</div>
            <div class="char-perk">${char.perkDesc}</div>
            ${isOwned
                ? `<div class="char-check">✓ TERPILIH</div>`
                : `<div class="char-lock-overlay">🔒</div><div class="char-lock-text">Beli di Toko (${char.price} 💰)</div>`
            }
        `;
        if (isOwned) {
            card.addEventListener("click", () => {
                applyCharacterSkin(char);
                playAnimalSound(char.id);
            });
        }
        charGrid.appendChild(card);
    });
}

/* ================= SHOP SYSTEM ================= */
function renderShopGrid() {
    if (!shopGrid) return;
    shopGrid.innerHTML = "";
    const owned = getOwnedCharacters();
    const wallet = getWallet();

    CHARACTERS.forEach(char => {
        const isOwned = owned.includes(char.id);
        const canAfford = wallet >= char.price;
        const card = document.createElement("div");
        card.className = "shop-card" + (isOwned ? " owned" : "");
        const previewHtml = char.id === "classic"
            ? `<div class="char-sprite-preview is-classic" style="width:60px;height:60px;"></div>`
            : `<div class="char-sprite-preview" style="width:60px;height:60px;">${getCharacterSVG(char.id, "preview")}</div>`;

        card.innerHTML = `
            <div class="char-emoji" style="font-size:2.2rem;">${char.emoji}</div>
            ${previewHtml}
            <div class="char-name">${char.name}</div>
            <div class="char-perk">${char.perkDesc}</div>
            <div class="shop-price ${char.price === 0 ? 'free' : ''}">${char.price === 0 ? 'GRATIS' : '💰 ' + char.price}</div>
            ${isOwned
                ? `<button class="btn-buy is-owned">✓ DIMILIKI</button>`
                : (canAfford
                    ? `<button class="btn-buy can-buy" data-char-id="${char.id}">BELI</button>`
                    : `<button class="btn-buy cannot-buy">KOIN KURANG</button>`)
            }
        `;
        shopGrid.appendChild(card);
    });

    // Attach buy listeners
    shopGrid.querySelectorAll(".btn-buy.can-buy").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const charId = btn.getAttribute("data-char-id");
            purchaseCharacter(charId);
        });
    });
}

function purchaseCharacter(charId) {
    const char = CHARACTERS.find(c => c.id === charId);
    if (!char || isCharOwned(charId)) return;
    if (!spendFromWallet(char.price)) return;

    addOwnedCharacter(charId);
    playAnimalSound(charId);
    banner("🎉 " + char.emoji + " " + char.name + " TERBUKA!");
    renderShopGrid();
    updateWalletDisplays();
}

function updateWalletDisplays() {
    const w = getWallet();
    if (menuWalletDisplay) menuWalletDisplay.textContent = w;
    if (walletAmountEl) walletAmountEl.textContent = w;
    if (menuWalletCoins) menuWalletCoins.textContent = w;
    if (upgradeWalletAmount) upgradeWalletAmount.textContent = w;
}

/* ================= RENDER UPGRADES ================= */
function renderUpgradeGrid() {
    if (!upgradeGrid) return;
    upgradeGrid.innerHTML = "";
    const wallet = getWallet();
    const upgrades = getUpgrades();
    if (upgradeWalletAmount) upgradeWalletAmount.textContent = wallet;

    Object.keys(UPGRADE_CONFIG).forEach(type => {
        const cfg = UPGRADE_CONFIG[type];
        const curLevel = upgrades[type] || 0;
        const maxLevel = cfg.costs.length;
        const isMax = curLevel >= maxLevel;
        const nextCost = isMax ? 0 : cfg.costs[curLevel];
        const canAfford = wallet >= nextCost;

        const curVal = cfg.base + (curLevel * cfg.perLevel);

        let dotsHtml = "";
        for (let i = 0; i < maxLevel; i++) {
            dotsHtml += `<div class="upgrade-dot ${i < curLevel ? 'filled' : ''}"></div>`;
        }

        const card = document.createElement("div");
        card.className = "upgrade-card";
        card.innerHTML = `
            <div class="upgrade-left">
                <div class="upgrade-icon">${cfg.icon}</div>
                <div class="upgrade-info">
                    <h4>${cfg.name} (Lv. ${curLevel}/${maxLevel})</h4>
                    <p>${cfg.desc}: <b>${curVal.toFixed(1)} ${cfg.unit}</b> ${!isMax ? '→ <span style="color:#76ff03">+' + cfg.perLevel + ' ' + cfg.unit + '</span>' : ''}</p>
                    <div class="upgrade-level-dots">${dotsHtml}</div>
                </div>
            </div>
            <div class="upgrade-right">
                ${isMax 
                    ? `<button class="btn-do-upgrade maxed">✓ MAKSIMAL</button>`
                    : `<button class="btn-do-upgrade ${canAfford ? '' : 'disabled'}" data-upgrade-type="${type}">
                        ${canAfford ? 'UPGRADE (💰 ' + nextCost + ')' : '💰 ' + nextCost}
                       </button>`
                }
            </div>
        `;
        upgradeGrid.appendChild(card);
    });

    upgradeGrid.querySelectorAll(".btn-do-upgrade:not(.maxed):not(.disabled)").forEach(btn => {
        btn.addEventListener("click", e => {
            e.stopPropagation();
            const type = btn.getAttribute("data-upgrade-type");
            doUpgrade(type);
        });
    });
}

/* ================= RENDER ACHIEVEMENTS ================= */
function renderAchievementGrid() {
    if (!achievementGrid) return;
    achievementGrid.innerHTML = "";
    const earned = getEarnedAchievements();

    ACHIEVEMENTS.forEach(ach => {
        const isEarned = earned.includes(ach.id);
        const item = document.createElement("div");
        item.className = "achievement-item " + (isEarned ? "earned" : "locked");
        item.innerHTML = `
            <div class="achievement-icon">${ach.icon}</div>
            <div class="achievement-info">
                <div class="achievement-name">${ach.name}</div>
                <div class="achievement-desc">${ach.desc}</div>
                ${isEarned ? '<div class="achievement-earned-badge">✓ TERCAPAI</div>' : ''}
            </div>
        `;
        achievementGrid.appendChild(item);
    });
}

/* ================= RENDER LEADERBOARD ================= */
function renderLeaderboard() {
    if (!leaderboardBody) return;
    if (currentLbTab === "global") {
        if (lbDesc) lbDesc.textContent = "10 Juara Dunia Komunitas Dino Run!";
        leaderboardBody.innerHTML = "";
        GLOBAL_LEADERBOARD_DATA.forEach(entry => {
            const tr = document.createElement("tr");
            const rankEmoji = entry.rank === 1 ? "🥇" : entry.rank === 2 ? "🥈" : entry.rank === 3 ? "🥉" : entry.rank;
            tr.innerHTML = `
                <td>${rankEmoji}</td>
                <td><b>${entry.score} m</b></td>
                <td>${entry.character}</td>
                <td>🪙 ${entry.coins}</td>
                <td>${entry.name}</td>
            `;
            leaderboardBody.appendChild(tr);
        });
        return;
    }
    if (lbDesc) lbDesc.textContent = "10 skor tertinggimu di perangkat ini!";
    const lb = getLeaderboard();
    if (lb.length === 0) {
        leaderboardBody.innerHTML = '<tr><td colspan="5" class="leaderboard-empty">Belum ada skor. Ayo main!</td></tr>';
        return;
    }
    leaderboardBody.innerHTML = "";
    lb.forEach((entry, idx) => {
        const tr = document.createElement("tr");
        const rankEmoji = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : (idx + 1);
        tr.innerHTML = `
            <td>${rankEmoji}</td>
            <td>${entry.score} m</td>
            <td>${entry.character || "-"}</td>
            <td>🪙 ${entry.coins}</td>
            <td>${entry.date || "-"}</td>
        `;
        leaderboardBody.appendChild(tr);
    });
}

/* ================= STATE GAME ================= */
let gameState = "MENU";
let S;
let lastTime = 0;
let jumpBufferTimer = 0;
let canRestart = false;

// Combo System
let combo = 0;
let maxCombo = 0;
let comboMultiplier = 1;
let lastObstaclePassTime = 0;

// Duck System
let isDucking = false;

// Smash count
let smashCount = 0;
let skillsUsed = false;
let biomesVisitedSet = new Set();
let obstacleSpawnStep = 0;

// State Sistem Skill
const SKILL_COOLDOWN = 16.0;

let skillShield = { active: false, timer: 0, cooldown: 0, charges: 1 };
let skillSlow = { active: false, timer: 0, cooldown: 0, charges: 1 };
let skillMagnet = { active: false, timer: 0 };
let coinsSinceLastRecharge = 0;

const rand = (a, b) => a + Math.random() * (b - a);
const W = () => area.clientWidth || window.innerWidth;

function currentSpeed() {
    if (!S) return BASE_SPEED;
    const boost = Math.min(S.score / 15, MAX_SPEED - BASE_SPEED);
    const normalSp = BASE_SPEED + boost;
    return skillSlow.active ? normalSp * 0.5 : normalSp;
}

function resetState() {
    S = {
        score: 0, coins: 0, level: 0,
        y: 0, vy: 0, air: false, jumpCount: 0,
        objs: [], dist: 0,
        nextGap: BASE_SPEED * 1.5,
        bgX: 0, groundX: 0, bgKey: null, activeLayer: 0,
        currentPlatform: null
    };
    jumpBufferTimer = 0;
    combo = 0; maxCombo = 0; comboMultiplier = 1; lastObstaclePassTime = 0;
    isDucking = false; smashCount = 0; skillsUsed = false;
    biomesVisitedSet = new Set();
    obstacleSpawnStep = 0;
    if (airWarningIndicator) airWarningIndicator.style.display = "none";

    skillShield = { active: false, timer: 0, cooldown: 0, charges: 1 };
    skillSlow = { active: false, timer: 0, cooldown: 0, charges: 1 };
    skillMagnet = { active: false, timer: 0 };
    coinsSinceLastRecharge = 0;

    shieldAuraOverlay.classList.remove("active");
    timeWarpOverlay.classList.remove("active");
    if (magnetAuraOverlay) magnetAuraOverlay.classList.remove("active");
    dinoElement.classList.remove("shielded", "slowed", "ducking", "magnetized");
    skillActiveBadge.style.display = "none";
    if (comboHud) comboHud.style.display = "none";
    syncGroundOffset();
    updateSkillUI();
}

/* ================= CANVAS ENGINE CUACA (PARTIKEL RINGAN) ================= */
let particles = [];

function resizeWeatherCanvas() {
    weatherCanvas.width = window.innerWidth;
    weatherCanvas.height = window.innerHeight;
}
function handleWindowResize() {
    resizeWeatherCanvas();
    resizeSpeedCanvas();
    syncGroundOffset();
    if (typeof placeObj === "function" && S && S.objs) {
        S.objs.forEach(o => placeObj(o));
    }
}
window.addEventListener("resize", handleWindowResize);
resizeWeatherCanvas();
resizeSpeedCanvas();

function initParticles(weatherType) {
    particles = [];
    const count = weatherType === "snow" ? 60 : 35;
    for (let i = 0; i < count; i++) {
        particles.push(createParticle(weatherType, true));
    }
}

function createParticle(weatherType, randomY = false) {
    const w = weatherCanvas.width;
    const h = weatherCanvas.height;
    const p = {
        x: Math.random() * w, y: randomY ? Math.random() * h : -10,
        size: 2, vx: 0, vy: 0, alpha: Math.random() * 0.6 + 0.35,
        type: weatherType, swayAngle: Math.random() * Math.PI * 2, swaySpeed: rand(0.02, 0.05)
    };
    if (weatherType === "snow") {
        p.size = rand(2.5, 5.5); p.vy = rand(1.2, 3.0); p.vx = rand(-1.4, -0.4); p.alpha = rand(0.5, 0.95);
    } else if (weatherType === "sand") {
        p.y = randomY ? Math.random() * h : Math.random() * h;
        p.x = randomY ? Math.random() * w : w + 10;
        p.size = rand(1.5, 3.2); p.vx = rand(-4.2, -2.2); p.vy = rand(0.1, 0.5); p.alpha = rand(0.25, 0.55);
    } else if (weatherType === "embers") {
        p.y = randomY ? Math.random() * h : h + 10;
        p.size = rand(2.5, 4.5); p.vx = rand(-1.0, 0.8); p.vy = rand(-1.6, -0.6); p.alpha = rand(0.35, 0.75);
    } else if (weatherType === "wind") {
        p.x = randomY ? Math.random() * w : w + 20;
        p.size = rand(3, 7); p.vx = rand(-7.5, -4.0); p.vy = rand(-0.2, 0.2); p.alpha = rand(0.2, 0.45);
    }
    return p;
}

function updateAndDrawParticles(dt, weatherType) {
    weatherCtx.clearRect(0, 0, weatherCanvas.width, weatherCanvas.height);
    const w = weatherCanvas.width;
    const h = weatherCanvas.height;
    const timeScale = skillSlow.active ? 0.5 : 1.0;
    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.swayAngle += p.swaySpeed * timeScale;
        if (weatherType === "snow") {
            p.x += (p.vx + Math.sin(p.swayAngle) * 0.8) * timeScale;
            p.y += p.vy * timeScale;
            weatherCtx.beginPath(); weatherCtx.arc(p.x, p.y, p.size * 1.4, 0, Math.PI * 2);
            weatherCtx.fillStyle = "rgba(255, 255, 255, " + (p.alpha * 0.25) + ")"; weatherCtx.fill();
            weatherCtx.beginPath(); weatherCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            weatherCtx.fillStyle = "rgba(255, 255, 255, " + p.alpha + ")"; weatherCtx.fill();
        } else if (weatherType === "sand") {
            p.x += p.vx * timeScale; p.y += p.vy * timeScale;
            weatherCtx.beginPath(); weatherCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            weatherCtx.fillStyle = "rgba(235, 195, 120, " + p.alpha + ")"; weatherCtx.fill();
        } else if (weatherType === "embers") {
            p.x += (p.vx + Math.cos(p.swayAngle) * 0.5) * timeScale; p.y += p.vy * timeScale;
            weatherCtx.beginPath(); weatherCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            weatherCtx.fillStyle = "rgba(186, 104, 200, " + p.alpha + ")"; weatherCtx.fill();
        } else if (weatherType === "wind") {
            p.x += p.vx * timeScale; p.y += p.vy * timeScale;
            weatherCtx.beginPath(); weatherCtx.rect(p.x, p.y, p.size * 5, p.size * 0.4);
            weatherCtx.fillStyle = "rgba(220, 240, 255, " + p.alpha + ")"; weatherCtx.fill();
        }
        if (p.y > h + 15 || p.x < -30 || p.y < -30) {
            particles[i] = createParticle(weatherType, false);
        }
    }
}

/* ================= BACKGROUND CROSSFADE ================= */
function updateBackground(dt) {
    const sp = currentSpeed();
    S.bgX -= sp * dt * 0.55;
    const sink = getBgSink();
    layers.forEach(l => {
        l.style.backgroundPosition = S.bgX + "px calc(100% + " + sink + "px)";
    });

    let key = S.level; // Gunakan level yang sudah di-set saat startGame (random)
    
    // Background tetap sama sesuai level yang dipilih, tidak berubah berdasarkan skor
    // Transisi hanya terjadi jika belum ada bgKey
    if (S.bgKey === null) {
        const bg = BIOMES[key];
        const next = 0;
        layers[next].style.backgroundColor = bg.color;
        layers[next].style.backgroundImage = "url('images/background/" + bg.img + "')";
        layers[next].classList.add("show");
        initParticles(bg.weather);
        startBGM(key);
        S.activeLayer = next;
        board.style.filter = "brightness(" + bg.br + ")";
        board.classList.remove("biome-desert", "biome-snow", "biome-graveyard", "biome-mountain");
        board.classList.add(["biome-desert", "biome-snow", "biome-graveyard", "biome-mountain"][key]);
        S.bgKey = key;
        biomesVisitedSet.add(key);
    }
    syncGroundOffset();
    const currentBiome = BIOMES[S.bgKey !== null ? S.bgKey : 0];
    updateAndDrawParticles(dt, currentBiome.weather);
}


/* ================= SKILL ACTIVATION & LOGIC ================= */
function getSkillDuration(base, bonus) {
    return base + (bonus || 0);
}

function activateShieldSkill() {
    if (gameState !== "PLAYING") return;
    if (skillShield.active) return;
    if (skillShield.charges <= 0 && skillShield.cooldown > 0) return;
    if (skillShield.charges > 0) skillShield.charges--;
    skillShield.active = true;
    const upgrades = getUpgrades();
    const bonusFromUpgrade = (upgrades.shield || 0) * 0.8;
    skillShield.timer = getSkillDuration(5.5, activeChar.shieldBonus) + bonusFromUpgrade;
    skillShield.cooldown = SKILL_COOLDOWN;
    skillsUsed = true;
    shieldAuraOverlay.classList.add("active");
    dinoElement.classList.add("shielded");
    playSynthShield();
    popText("🛡️ IMMORTAL!", DINO_X, S.y + 40);
    banner("PERISAI KEBAL DIAKTIFKAN (" + skillShield.timer.toFixed(1) + "s)!");
    updateSkillUI();
}

function activateSlowSkill() {
    if (gameState !== "PLAYING") return;
    if (skillSlow.active) return;
    if (skillSlow.charges <= 0 && skillSlow.cooldown > 0) return;
    if (skillSlow.charges > 0) skillSlow.charges--;
    skillSlow.active = true;
    skillSlow.timer = getSkillDuration(5.5, activeChar.slowBonus);
    skillSlow.cooldown = SKILL_COOLDOWN;
    skillsUsed = true;
    timeWarpOverlay.classList.add("active");
    dinoElement.classList.add("slowed");
    playSynthSlow();
    popText("⏳ SLOW-MO!", DINO_X, S.y + 40);
    banner("SLOW MOTION DIAKTIFKAN!");
    updateSkillUI();
}

function activateMagnetPowerup() {
    if (gameState !== "PLAYING") return;
    const upgrades = getUpgrades();
    const dur = 6.0 + ((upgrades.magnet || 0) * 1.2);
    skillMagnet.active = true;
    skillMagnet.timer = dur;
    if (magnetAuraOverlay) magnetAuraOverlay.classList.add("active");
    dinoElement.classList.add("magnetized");
    playSynthMagnet();
    popText("🧲 MAGNET AKTIF!", DINO_X, S.y + 40);
    banner("🧲 MAGNET KOIN AKTIF (" + dur.toFixed(1) + "s)!");
}

function updateSkills(dt) {
    let activeTexts = [];
    if (skillShield.active) {
        skillShield.timer -= dt;
        activeTexts.push("🛡️ KEBAL: " + Math.max(0, skillShield.timer).toFixed(1) + "s");
        if (skillShield.timer <= 0) {
            skillShield.active = false;
            shieldAuraOverlay.classList.remove("active");
            dinoElement.classList.remove("shielded");
        }
    } else if (skillShield.cooldown > 0) {
        skillShield.cooldown -= dt;
        if (skillShield.cooldown <= 0) {
            skillShield.cooldown = 0;
            skillShield.charges = Math.max(1, skillShield.charges);
            playSynthRecharge();
        }
    }
    if (skillSlow.active) {
        skillSlow.timer -= dt;
        activeTexts.push("⏳ SLOW-MO: " + Math.max(0, skillSlow.timer).toFixed(1) + "s");
        if (skillSlow.timer <= 0) {
            skillSlow.active = false;
            timeWarpOverlay.classList.remove("active");
            dinoElement.classList.remove("slowed");
        }
    } else if (skillSlow.cooldown > 0) {
        skillSlow.cooldown -= dt;
        if (skillSlow.cooldown <= 0) {
            skillSlow.cooldown = 0;
            skillSlow.charges = Math.max(1, skillSlow.charges);
            playSynthRecharge();
        }
    }
    if (skillMagnet.active) {
        skillMagnet.timer -= dt;
        activeTexts.push("🧲 MAGNET: " + Math.max(0, skillMagnet.timer).toFixed(1) + "s");
        if (skillMagnet.timer <= 0) {
            skillMagnet.active = false;
            if (magnetAuraOverlay) magnetAuraOverlay.classList.remove("active");
            dinoElement.classList.remove("magnetized");
        }
    }
    if (activeTexts.length > 0) {
        skillActiveBadge.style.display = "inline-block";
        skillActiveBadge.textContent = activeTexts.join(" | ");
    } else {
        skillActiveBadge.style.display = "none";
    }
    updateSkillUI();
}

function updateSkillUI() {
    const totalShieldDur = getSkillDuration(5.5, activeChar.shieldBonus);
    if (skillShield.active) {
        shieldStatusEl.textContent = skillShield.timer.toFixed(1) + "s AKTIF";
        shieldStatusEl.style.color = "#ffd700";
        skillShieldBtn.classList.add("active"); skillShieldBtn.classList.remove("cooldown");
        shieldBarFill.style.width = ((skillShield.timer / totalShieldDur) * 100) + "%";
    } else if (skillShield.cooldown > 0 && skillShield.charges === 0) {
        shieldStatusEl.textContent = "Tunggu " + Math.ceil(skillShield.cooldown) + "s";
        shieldStatusEl.style.color = "#aaa";
        skillShieldBtn.classList.remove("active"); skillShieldBtn.classList.add("cooldown");
        shieldBarFill.style.width = (((SKILL_COOLDOWN - skillShield.cooldown) / SKILL_COOLDOWN) * 100) + "%";
    } else {
        shieldStatusEl.textContent = skillShield.charges + " Siap";
        shieldStatusEl.style.color = "#69f0ae";
        skillShieldBtn.classList.remove("active", "cooldown");
        shieldBarFill.style.width = "100%";
    }
    const totalSlowDur = getSkillDuration(5.5, activeChar.slowBonus);
    if (skillSlow.active) {
        slowStatusEl.textContent = skillSlow.timer.toFixed(1) + "s AKTIF";
        slowStatusEl.style.color = "#00e5ff";
        skillSlowBtn.classList.add("active"); skillSlowBtn.classList.remove("cooldown");
        slowBarFill.style.width = ((skillSlow.timer / totalSlowDur) * 100) + "%";
    } else if (skillSlow.cooldown > 0 && skillSlow.charges === 0) {
        slowStatusEl.textContent = "Tunggu " + Math.ceil(skillSlow.cooldown) + "s";
        slowStatusEl.style.color = "#aaa";
        skillSlowBtn.classList.remove("active"); skillSlowBtn.classList.add("cooldown");
        slowBarFill.style.width = (((SKILL_COOLDOWN - skillSlow.cooldown) / SKILL_COOLDOWN) * 100) + "%";
    } else {
        slowStatusEl.textContent = skillSlow.charges + " Siap";
        slowStatusEl.style.color = "#69f0ae";
        skillSlowBtn.classList.remove("active", "cooldown");
        slowBarFill.style.width = "100%";
    }
}

/* ================= EFEK VISUAL, PARALLAX & SPEED LINES ================= */
let clouds = [];
function initParallaxClouds() {
    if (!parallaxCloudsEl) return;
    parallaxCloudsEl.innerHTML = "";
    clouds = [];
    for (let i = 0; i < 6; i++) {
        const c = document.createElement("div");
        c.className = "cloud-particle";
        const w = rand(80, 160);
        const h = w * 0.36;
        const x = rand(0, window.innerWidth);
        const y = rand(20, 200);
        const speed = rand(15, 30);
        c.style.width = w + "px";
        c.style.height = h + "px";
        c.style.left = x + "px";
        c.style.top = y + "px";
        c.style.opacity = rand(0.3, 0.6);
        parallaxCloudsEl.appendChild(c);
        clouds.push({ el: c, x, y, w, speed });
    }
}

function updateParallaxClouds(dt, sp) {
    if (!gameSettings.parallax || !parallaxCloudsEl) {
        if (parallaxCloudsEl) parallaxCloudsEl.style.display = "none";
        return;
    }
    parallaxCloudsEl.style.display = "block";
    const w = window.innerWidth;
    clouds.forEach(c => {
        c.x -= (c.speed + sp * 0.08) * dt;
        if (c.x < -c.w - 80) {
            c.x = w + rand(20, 120);
            c.y = rand(20, 200);
            c.el.style.top = c.y + "px";
        }
        c.el.style.transform = `translateX(${c.x}px)`;
    });
}

let speedLineRays = [];
function resizeSpeedCanvas() {
    if (!speedLinesCanvas) return;
    speedLinesCanvas.width = window.innerWidth;
    speedLinesCanvas.height = window.innerHeight;
}

function updateAndDrawSpeedLines(sp) {
    if (!speedLinesCtx || !gameSettings.speedLines) return;
    speedLinesCtx.clearRect(0, 0, speedLinesCanvas.width, speedLinesCanvas.height);
    const isHighSpeed = (sp >= 420 || combo >= 5);
    if (!isHighSpeed) {
        if (speedLinesCanvas.classList.contains("active")) speedLinesCanvas.classList.remove("active");
        return;
    }
    speedLinesCanvas.classList.add("active");
    const w = speedLinesCanvas.width;
    const h = speedLinesCanvas.height;

    if (speedLineRays.length < 24) {
        speedLineRays.push({
            x: w + rand(10, 80),
            y: rand(30, h - 80),
            len: rand(70, 240),
            speed: rand(950, 1600),
            alpha: rand(0.18, 0.45),
            thickness: rand(1.2, 2.5)
        });
    }

    for (let i = speedLineRays.length - 1; i >= 0; i--) {
        const r = speedLineRays[i];
        r.x -= r.speed * 0.016;
        speedLinesCtx.beginPath();
        speedLinesCtx.lineWidth = r.thickness;
        speedLinesCtx.strokeStyle = `rgba(255, 255, 255, ${r.alpha})`;
        speedLinesCtx.moveTo(r.x, r.y);
        speedLinesCtx.lineTo(r.x - r.len, r.y);
        speedLinesCtx.stroke();
        if (r.x < -r.len) {
            speedLineRays.splice(i, 1);
        }
    }
}

function triggerCoinSparkles(x, y) {
    if (!coinFlyContainer) return;
    const ground = getGroundOffset();
    const startX = x;
    const startY = ground + y;

    // Burst sparkle
    const emojis = ["✨", "⭐", "🪙"];
    for (let i = 0; i < 4; i++) {
        const sp = document.createElement("div");
        sp.className = "sparkle-particle";
        sp.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        sp.style.left = startX + "px";
        sp.style.bottom = startY + "px";
        sp.style.setProperty("--dx", rand(-40, 40) + "px");
        sp.style.setProperty("--dy", rand(20, 60) + "px");
        coinFlyContainer.appendChild(sp);
        setTimeout(() => sp.remove(), 600);
    }

    // Flying coin to HUD
    if (coinEl && board) {
        const targetRect = coinEl.getBoundingClientRect();
        const boardRect = board.getBoundingClientRect();
        const targetX = targetRect.left - boardRect.left + 8;
        const targetY = boardRect.bottom - targetRect.bottom + 8;

        const p = document.createElement("div");
        p.className = "coin-fly-particle";
        p.style.left = startX + "px";
        p.style.bottom = startY + "px";
        coinFlyContainer.appendChild(p);

        requestAnimationFrame(() => {
            p.style.transform = `translate(${targetX - startX}px, ${startY - targetY}px) scale(0.6)`;
            p.style.opacity = "0.7";
        });

        setTimeout(() => {
            p.remove();
            coinEl.classList.remove("coin-bump");
            void coinEl.offsetWidth;
            coinEl.classList.add("coin-bump");
        }, 550);
    }
}

/* ================= EFEK VISUAL ================= */
function banner(text) {
    bannerEl.textContent = text;
    bannerEl.classList.remove("show");
    void bannerEl.offsetWidth;
    bannerEl.classList.add("show");
}

function popText(text, x, y) {
    const p = document.createElement("div");
    p.className = "pop";
    p.textContent = text;
    p.style.left = x + "px";
    p.style.bottom = (getGroundOffset() + y + 25) + "px";
    p.addEventListener("animationend", () => p.remove());
    area.appendChild(p);
    setTimeout(() => { if (p.parentNode) p.remove(); }, 2000);
}

function triggerShake() {
    board.classList.remove("shake");
    void board.offsetWidth;
    board.classList.add("shake");
}

function showExplosion(x, y) {
    const explode = document.createElement("div");
    const isGraveyard = S && S.bgKey === 2;
    explode.className = isGraveyard ? "explode graveyard-explode" : "explode";
    explode.style.left = (x - 15) + "px";
    explode.style.bottom = (getGroundOffset() + y - 10) + "px";
    area.appendChild(explode);
    // Partikel tengkorak / asap hijau untuk graveyard
    if (isGraveyard) {
        const symbols = ["💀", "🦴", "☠️", "👻"];
        for (let i = 0; i < 6; i++) {
            const p = document.createElement("div");
            p.className = "graveyard-particle";
            p.textContent = symbols[Math.floor(Math.random() * symbols.length)];
            p.style.left = (x + (Math.random() - 0.5) * 60) + "px";
            p.style.bottom = (getGroundOffset() + y + Math.random() * 30) + "px";
            p.style.animationDelay = (Math.random() * 0.15) + "s";
            area.appendChild(p);
            setTimeout(() => { if (p.parentNode) p.remove(); }, 1200);
        }
    }
    explode.addEventListener("animationend", () => explode.remove());
    setTimeout(() => { if (explode.parentNode) explode.remove(); }, 1500);
}

function createLandingDust(x, y) {
    const dust = document.createElement("div");
    dust.className = "landing-dust";
    dust.style.left = (x + 25) + "px";
    dust.style.bottom = (getGroundOffset() + y) + "px";
    area.appendChild(dust);
    dust.addEventListener("animationend", () => dust.remove());
    setTimeout(() => { if (dust.parentNode) dust.remove(); }, 800);
}

function createRunDust(x, y) {
    if (!area) return;
    const dust = document.createElement("div");
    dust.className = "run-dust-puff";
    dust.style.left = x + "px";
    dust.style.bottom = (getGroundOffset() + y + 2) + "px";
    area.appendChild(dust);
    dust.addEventListener("animationend", () => dust.remove());
    setTimeout(() => { if (dust.parentNode) dust.remove(); }, 400);
}

/* ================= COMBO SYSTEM ================= */
function onObstacleDodged() {
    const now = performance.now();
    if (now - lastObstaclePassTime < 4000) {
        combo++;
    } else {
        combo = 1;
    }
    lastObstaclePassTime = now;
    if (combo > maxCombo) maxCombo = combo;
    comboMultiplier = Math.min(3, 1 + combo * 0.05);

    // Update HUD
    if (comboHud && combo >= 2) {
        comboHud.style.display = "block";
        comboCountEl.textContent = combo;
        comboMultEl.textContent = "x" + comboMultiplier.toFixed(2);
        // Pop animation
        comboCountEl.style.transform = "scale(1.3)";
        setTimeout(() => { comboCountEl.style.transform = "scale(1)"; }, 150);
    }

    if (combo >= 2) playSynthCombo();
    if (combo === 5) { popText("🔥 COMBO x5!", DINO_X + 60, S.y + 80); banner("🔥 COMBO x5!"); }
    else if (combo === 10) { popText("🔥🔥 COMBO x10!", DINO_X + 60, S.y + 80); banner("🔥🔥 MEGA COMBO x10!"); }
    else if (combo === 15) { popText("🔥🔥🔥 x15!", DINO_X + 60, S.y + 80); banner("🔥🔥🔥 ULTRA COMBO x15!"); }
    else if (combo === 20) { popText("💀 x20 INSANE!", DINO_X + 60, S.y + 80); banner("💀 INSANE COMBO x20!"); }
}

function resetCombo() {
    combo = 0;
    comboMultiplier = 1;
    if (comboHud) comboHud.style.display = "none";
}

/* ================= PENGELOLAAN OBJEK ================= */
/* ================= PENGELOLAAN OBJEK ================= */
function renderThemedObstacle(el, variant, biomeIdx) {
    const vName = variant.name;
    const bIdx = (biomeIdx !== null && biomeIdx !== undefined) ? biomeIdx : 0;

    // Biome 2 (Graveyard) untuk rintangan Makam (boulder): gunakan gambar yang sudah diupload user
    if (bIdx === 2 && vName === "boulder") {
        el.className = "obj obj-boulder";
        return;
    }

    // Tandai elemen sebagai obstacle SVG tematik agar border/background box default dihilangkan
    el.classList.add("themed-obstacle");

    // BIOMA 0: GURUN (Desert)
    if (bIdx === 0) {
        if (vName === "single") {
            el.innerHTML = `
                <svg viewBox="0 0 52 52" width="100%" height="100%">
                  <ellipse cx="26" cy="48" rx="22" ry="4" fill="#c29037"/>
                  <rect x="22" y="10" width="10" height="38" rx="5" fill="#43a047" stroke="#2e7d32" stroke-width="1.2"/>
                  <line x1="27" y1="12" x2="27" y2="46" stroke="#2e7d32" stroke-width="1"/>
                  <line x1="20" y1="20" x2="22" y2="20" stroke="#fbc02d" stroke-width="1.5"/>
                  <line x1="32" y1="26" x2="34" y2="26" stroke="#fbc02d" stroke-width="1.5"/>
                  <line x1="20" y1="34" x2="22" y2="34" stroke="#fbc02d" stroke-width="1.5"/>
                  <path d="M22,26 H15 A4,4 0 0,1 11,22 V18" fill="none" stroke="#43a047" stroke-width="6" stroke-linecap="round"/>
                  <path d="M30,32 H37 A4,4 0 0,0 41,28 V24" fill="none" stroke="#43a047" stroke-width="6" stroke-linecap="round"/>
                  <circle cx="27" cy="8" r="3.5" fill="#e91e63"/>
                  <circle cx="27" cy="8" r="1.5" fill="#ffeb3b"/>
                </svg>
            `;
        } else if (vName === "double") {
            el.innerHTML = `
                <svg viewBox="0 0 92 52" width="100%" height="100%">
                  <ellipse cx="46" cy="48" rx="42" ry="4" fill="#c29037"/>
                  <rect x="18" y="14" width="12" height="34" rx="6" fill="#388e3c" stroke="#1b5e20" stroke-width="1.2"/>
                  <path d="M18,28 H12 A3,3 0 0,1 9,25 V20" fill="none" stroke="#388e3c" stroke-width="5" stroke-linecap="round"/>
                  <rect x="62" y="8" width="13" height="40" rx="6" fill="#43a047" stroke="#2e7d32" stroke-width="1.2"/>
                  <path d="M75,24 H81 A3,3 0 0,0 84,21 V16" fill="none" stroke="#43a047" stroke-width="5.5" stroke-linecap="round"/>
                  <circle cx="68.5" cy="6" r="3" fill="#e91e63"/>
                  <ellipse cx="42" cy="42" rx="7" ry="5" fill="#f5f5f5" stroke="#9e9e9e" stroke-width="1"/>
                  <circle cx="39" cy="41" r="1.5" fill="#424242"/>
                  <circle cx="45" cy="41" r="1.5" fill="#424242"/>
                  <path d="M36,40 Q31,34 28,37" fill="none" stroke="#eeeeee" stroke-width="2" stroke-linecap="round"/>
                  <path d="M48,40 Q53,34 56,37" fill="none" stroke="#eeeeee" stroke-width="2" stroke-linecap="round"/>
                </svg>
            `;
        } else if (vName === "tall") {
            el.innerHTML = `
                <svg viewBox="0 0 48 76" width="100%" height="100%">
                  <ellipse cx="24" cy="72" rx="20" ry="4" fill="#c29037"/>
                  <rect x="18" y="8" width="12" height="64" rx="6" fill="#2e7d32" stroke="#1b5e20" stroke-width="1.5"/>
                  <line x1="24" y1="10" x2="24" y2="70" stroke="#1b5e20" stroke-width="1.2"/>
                  <path d="M18,36 H10 A4,4 0 0,1 6,32 V20" fill="none" stroke="#2e7d32" stroke-width="6.5" stroke-linecap="round"/>
                  <path d="M30,46 H38 A4,4 0 0,0 42,42 V30" fill="none" stroke="#2e7d32" stroke-width="6.5" stroke-linecap="round"/>
                  <line x1="16" y1="18" x2="13" y2="17" stroke="#fff9c4" stroke-width="1.5"/>
                  <line x1="32" y1="24" x2="35" y2="23" stroke="#fff9c4" stroke-width="1.5"/>
                  <line x1="16" y1="52" x2="13" y2="51" stroke="#fff9c4" stroke-width="1.5"/>
                  <line x1="32" y1="58" x2="35" y2="57" stroke="#fff9c4" stroke-width="1.5"/>
                  <circle cx="24" cy="6" r="3.5" fill="#ff4081"/>
                </svg>
            `;
        } else if (vName === "boulder") {
            el.classList.add("rolling-obstacle");
            el.innerHTML = `
                <svg viewBox="0 0 72 80" width="100%" height="100%">
                  <circle cx="36" cy="40" r="32" fill="none" stroke="#c59b27" stroke-width="2.5" stroke-dasharray="8 4"/>
                  <circle cx="36" cy="40" r="24" fill="none" stroke="#8d6e63" stroke-width="2" stroke-dasharray="6 3"/>
                  <line x1="12" y1="24" x2="60" y2="56" stroke="#a1887f" stroke-width="2" stroke-linecap="round"/>
                  <line x1="18" y1="60" x2="54" y2="20" stroke="#8d6e63" stroke-width="2.5" stroke-linecap="round"/>
                  <line x1="36" y1="8" x2="36" y2="72" stroke="#bcaaa4" stroke-width="1.8" stroke-linecap="round"/>
                  <line x1="8" y1="40" x2="64" y2="40" stroke="#795548" stroke-width="2" stroke-linecap="round"/>
                  <line x1="20" y1="18" x2="52" y2="62" stroke="#c59b27" stroke-width="1.8"/>
                </svg>
            `;
        } else if (vName === "pterodactyl") {
            el.innerHTML = `
                <svg viewBox="0 0 84 58" width="100%" height="100%">
                  <g class="vulture-wing-left">
                    <path d="M38,28 Q20,10 6,24 Q14,24 20,28 Q26,24 34,30 Z" fill="#4e342e" stroke="#271c19" stroke-width="1.2"/>
                  </g>
                  <g class="vulture-wing-right">
                    <path d="M46,28 Q64,10 78,24 Q70,24 64,28 Q58,24 50,30 Z" fill="#4e342e" stroke="#271c19" stroke-width="1.2"/>
                  </g>
                  <ellipse cx="42" cy="34" rx="11" ry="13" fill="#3e2723" stroke="#1b0000" stroke-width="1.5"/>
                  <ellipse cx="42" cy="24" rx="8" ry="4" fill="#d7ccc8"/>
                  <path d="M42,24 Q40,16 43,12" fill="none" stroke="#e91e63" stroke-width="4.5" stroke-linecap="round"/>
                  <circle cx="44" cy="11" r="5.5" fill="#f06292"/>
                  <path d="M48,11 Q55,12 53,17 Q48,15 47,13 Z" fill="#fbc02d" stroke="#f57f17" stroke-width="1"/>
                  <circle cx="45" cy="10" r="1.5" fill="#212121"/>
                  <circle cx="45.5" cy="9.5" r="0.6" fill="#fff"/>
                </svg>
            `;
        } else if (vName.startsWith("air-mine")) {
            el.innerHTML = `
                <svg viewBox="0 0 120 120" width="100%" height="100%">
                  <line x1="44" y1="84" x2="50" y2="102" stroke="#8d6e63" stroke-width="1.5"/>
                  <line x1="76" y1="84" x2="70" y2="102" stroke="#8d6e63" stroke-width="1.5"/>
                  <rect x="48" y="102" width="24" height="15" rx="3" fill="#8d6e63" stroke="#4e342e" stroke-width="1.5"/>
                  <polygon points="56,101 64,101 60,94" fill="#ff9800"/>
                  <polygon points="58,101 62,101 60,96" fill="#ffeb3b"/>
                  <ellipse cx="60" cy="50" rx="38" ry="42" fill="#ff9800" stroke="#e65100" stroke-width="2"/>
                  <path d="M46,14 Q32,50 48,90" fill="none" stroke="#fdd835" stroke-width="8"/>
                  <path d="M74,14 Q88,50 72,90" fill="none" stroke="#fdd835" stroke-width="8"/>
                  <ellipse cx="60" cy="50" rx="14" ry="42" fill="#d84315"/>
                </svg>
            `;
        } else if (vName === "enemy-dino") {
            el.innerHTML = `
                <svg viewBox="0 0 112 112" width="100%" height="100%" overflow="visible">
                  <g class="scorpion-legs">
                    <path d="M38,72 Q24,70 18,78" fill="none" stroke="#8d4004" stroke-width="3" stroke-linecap="round"/>
                    <path d="M48,74 Q36,76 30,84" fill="none" stroke="#8d4004" stroke-width="3" stroke-linecap="round"/>
                    <path d="M58,74 Q68,76 74,84" fill="none" stroke="#8d4004" stroke-width="3" stroke-linecap="round"/>
                    <path d="M68,72 Q82,70 88,78" fill="none" stroke="#8d4004" stroke-width="3" stroke-linecap="round"/>
                  </g>
                  <ellipse cx="54" cy="72" rx="22" ry="14" fill="#bf360c" stroke="#5c1000" stroke-width="1.8"/>
                  <path d="M42,66 Q54,64 66,66" fill="none" stroke="#ff7043" stroke-width="2"/>
                  <path d="M44,72 Q54,70 64,72" fill="none" stroke="#ff7043" stroke-width="2"/>
                  <path d="M46,78 Q54,76 62,78" fill="none" stroke="#ff7043" stroke-width="2"/>
                  <circle cx="38" cy="69" r="2" fill="#ffd600"/>
                  <circle cx="38" cy="74" r="2" fill="#ffd600"/>
                  <g class="scorpion-claw-left">
                    <path d="M42,70 Q28,62 18,52" fill="none" stroke="#bf360c" stroke-width="4.5" stroke-linecap="round"/>
                    <path d="M18,52 Q10,48 12,40 Q18,46 22,48" fill="#d84315" stroke="#5c1000" stroke-width="1.2"/>
                    <path d="M18,52 Q12,56 16,62 Q20,56 22,52" fill="#d84315" stroke="#5c1000" stroke-width="1.2"/>
                  </g>
                  <g class="scorpion-claw-right">
                    <path d="M42,76 Q28,84 18,94" fill="none" stroke="#bf360c" stroke-width="4.5" stroke-linecap="round"/>
                    <path d="M18,94 Q10,98 12,106 Q18,100 22,98" fill="#d84315" stroke="#5c1000" stroke-width="1.2"/>
                    <path d="M18,94 Q12,90 16,84 Q20,90 22,94" fill="#d84315" stroke="#5c1000" stroke-width="1.2"/>
                  </g>
                  <g class="scorpion-tail">
                    <circle cx="76" cy="68" r="6" fill="#bf360c" stroke="#5c1000" stroke-width="1.2"/>
                    <circle cx="85" cy="58" r="5.5" fill="#bf360c" stroke="#5c1000" stroke-width="1.2"/>
                    <circle cx="89" cy="45" r="5" fill="#d84315" stroke="#5c1000" stroke-width="1.2"/>
                    <circle cx="86" cy="32" r="4.5" fill="#d84315" stroke="#5c1000" stroke-width="1.2"/>
                    <circle cx="77" cy="22" r="4" fill="#e65100" stroke="#5c1000" stroke-width="1.2"/>
                    <path d="M77,22 Q68,20 62,24 Q68,26 73,25 Z" fill="#ffd600" stroke="#ff6f00" stroke-width="1.5"/>
                    <circle cx="62" cy="24" r="2.5" fill="#ffeb3b" filter="drop-shadow(0 0 3px #ffeb3b)"/>
                  </g>
                </svg>
            `;
        }
    }

    // BIOMA 1: SALJU (Snow)
    else if (bIdx === 1) {
        if (vName === "single") {
            el.innerHTML = `
                <svg viewBox="0 0 52 52" width="100%" height="100%">
                  <ellipse cx="26" cy="48" rx="22" ry="4" fill="#b2ebf2"/>
                  <polygon points="12,48 18,16 24,48" fill="#80deea" stroke="#00acc1" stroke-width="1.2"/>
                  <polygon points="22,48 29,8 36,48" fill="#e0f7fa" stroke="#00bcd4" stroke-width="1.2"/>
                  <polygon points="34,48 40,22 46,48" fill="#b2ebf2" stroke="#26c6da" stroke-width="1.2"/>
                  <line x1="28" y1="12" x2="25" y2="44" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
                </svg>
            `;
        } else if (vName === "double") {
            el.innerHTML = `
                <svg viewBox="0 0 92 52" width="100%" height="100%">
                  <ellipse cx="46" cy="48" rx="42" ry="4" fill="#b2ebf2"/>
                  <polygon points="10,48 24,12 36,48" fill="#80deea" stroke="#0097a7" stroke-width="1.2"/>
                  <polygon points="30,48 50,6 68,48" fill="#e0f7fa" stroke="#00bcd4" stroke-width="1.5"/>
                  <polygon points="62,48 76,18 86,48" fill="#b2ebf2" stroke="#00acc1" stroke-width="1.2"/>
                  <line x1="49" y1="10" x2="44" y2="44" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
                  <ellipse cx="50" cy="8" rx="6" ry="2" fill="#ffffff"/>
                </svg>
            `;
        } else if (vName === "tall") {
            el.innerHTML = `
                <svg viewBox="0 0 48 76" width="100%" height="100%">
                  <ellipse cx="24" cy="72" rx="20" ry="4" fill="#b2ebf2"/>
                  <circle cx="24" cy="56" r="16" fill="#f5fbfc" stroke="#b2ebf2" stroke-width="1.5"/>
                  <circle cx="24" cy="52" r="2" fill="#37474f"/>
                  <circle cx="24" cy="60" r="2" fill="#37474f"/>
                  <circle cx="24" cy="34" r="12" fill="#ffffff" stroke="#b2ebf2" stroke-width="1.5"/>
                  <circle cx="24" cy="32" r="1.8" fill="#37474f"/>
                  <rect x="15" y="27" width="18" height="5" rx="2" fill="#e53935"/>
                  <path d="M26,29 L34,36 L30,37 L25,30 Z" fill="#c62828"/>
                  <circle cx="24" cy="18" r="9" fill="#ffffff" stroke="#b2ebf2" stroke-width="1.5"/>
                  <circle cx="21" cy="16" r="1.5" fill="#212121"/>
                  <circle cx="27" cy="16" r="1.5" fill="#212121"/>
                  <polygon points="24,18 32,20 24,21" fill="#ff9800"/>
                  <rect x="14" y="9" width="20" height="3" rx="1" fill="#263238"/>
                  <rect x="17" y="1" width="14" height="9" rx="1" fill="#37474f"/>
                  <rect x="17" y="7" width="14" height="2" fill="#e53935"/>
                </svg>
            `;
        } else if (vName === "boulder") {
            el.classList.add("rolling-obstacle");
            el.innerHTML = `
                <svg viewBox="0 0 72 80" width="100%" height="100%">
                  <circle cx="36" cy="40" r="32" fill="#e0f7fa" stroke="#80deea" stroke-width="2.5"/>
                  <path d="M20,28 Q36,22 48,32 Q38,48 24,42 Z" fill="#b2ebf2" opacity="0.6"/>
                  <path d="M30,48 Q44,42 54,54 Q38,62 30,52 Z" fill="#80deea" opacity="0.5"/>
                  <circle cx="26" cy="24" r="3" fill="#ffffff"/>
                  <circle cx="48" cy="22" r="4" fill="#ffffff"/>
                  <circle cx="38" cy="40" r="3" fill="#ffffff"/>
                  <circle cx="48" cy="56" r="3.5" fill="#ffffff"/>
                </svg>
            `;
        } else if (vName === "pterodactyl") {
            el.innerHTML = `
                <svg viewBox="0 0 84 58" width="100%" height="100%">
                  <g class="owl-wing-left">
                    <path d="M38,28 Q18,12 6,26 Q14,30 22,32 Q28,28 36,32 Z" fill="#ffffff" stroke="#b0bec5" stroke-width="1.2"/>
                  </g>
                  <g class="owl-wing-right">
                    <path d="M46,28 Q66,12 78,26 Q70,30 62,32 Q56,28 48,32 Z" fill="#ffffff" stroke="#b0bec5" stroke-width="1.2"/>
                  </g>
                  <ellipse cx="42" cy="32" rx="12" ry="14" fill="#f5fbfc" stroke="#cfd8dc" stroke-width="1.5"/>
                  <path d="M38,34 Q42,32 46,34" stroke="#90a4ae" stroke-width="1.5" fill="none"/>
                  <circle cx="42" cy="18" r="9" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.2"/>
                  <circle cx="38" cy="17" r="3.5" fill="#ffb300"/>
                  <circle cx="38" cy="17" r="1.8" fill="#212121"/>
                  <circle cx="37.5" cy="16" r="0.7" fill="#ffffff"/>
                  <circle cx="46" cy="17" r="3.5" fill="#ffb300"/>
                  <circle cx="46" cy="17" r="1.8" fill="#212121"/>
                  <circle cx="45.5" cy="16" r="0.7" fill="#ffffff"/>
                  <polygon points="41,20 43,20 42,23" fill="#37474f"/>
                </svg>
            `;
        } else if (vName.startsWith("air-mine")) {
            el.innerHTML = `
                <svg viewBox="0 0 120 120" width="100%" height="100%">
                  <polygon points="60,10 66,35 54,35" fill="#e0f7fa" stroke="#00e5ff" stroke-width="1.5"/>
                  <polygon points="60,110 66,85 54,85" fill="#e0f7fa" stroke="#00e5ff" stroke-width="1.5"/>
                  <polygon points="10,60 35,54 35,66" fill="#e0f7fa" stroke="#00e5ff" stroke-width="1.5"/>
                  <polygon points="110,60 85,54 85,66" fill="#e0f7fa" stroke="#00e5ff" stroke-width="1.5"/>
                  <polygon points="24,24 45,40 38,48" fill="#80deea" stroke="#00e5ff" stroke-width="1.5"/>
                  <polygon points="96,96 75,80 82,72" fill="#80deea" stroke="#00e5ff" stroke-width="1.5"/>
                  <circle cx="60" cy="60" r="32" fill="#00bcd4" stroke="#e0f7fa" stroke-width="2.5" filter="drop-shadow(0 0 10px #00e5ff)"/>
                  <circle cx="60" cy="60" r="18" fill="#e0f7fa" opacity="0.8"/>
                </svg>
            `;
        } else if (vName === "enemy-dino") {
            el.innerHTML = `
                <svg viewBox="0 0 112 112" width="100%" height="100%" overflow="visible">
                  <ellipse cx="56" cy="60" rx="26" ry="30" fill="#f0f7f9" stroke="#b0bec5" stroke-width="2"/>
                  <g class="yeti-leg-left">
                    <rect x="36" y="80" width="14" height="26" rx="6" fill="#e0f2f1" stroke="#b0bec5" stroke-width="2"/>
                    <ellipse cx="40" cy="107" rx="9" ry="5" fill="#cfd8dc"/>
                  </g>
                  <g class="yeti-leg-right">
                    <rect x="62" y="80" width="14" height="26" rx="6" fill="#e0f2f1" stroke="#b0bec5" stroke-width="2"/>
                    <ellipse cx="68" cy="107" rx="9" ry="5" fill="#cfd8dc"/>
                  </g>
                  <g class="yeti-arm-left">
                    <path d="M32,44 Q16,56 18,74" fill="none" stroke="#e0f2f1" stroke-width="12" stroke-linecap="round"/>
                    <circle cx="18" cy="76" r="6" fill="#90a4ae"/>
                  </g>
                  <g class="yeti-arm-right">
                    <path d="M80,44 Q96,56 94,74" fill="none" stroke="#e0f2f1" stroke-width="12" stroke-linecap="round"/>
                    <circle cx="94" cy="76" r="6" fill="#90a4ae"/>
                  </g>
                  <ellipse cx="56" cy="28" rx="18" ry="17" fill="#ffffff" stroke="#b0bec5" stroke-width="2"/>
                  <polygon points="42,16 38,6 46,14" fill="#80deea" stroke="#00acc1" stroke-width="1"/>
                  <polygon points="70,16 74,6 66,14" fill="#80deea" stroke="#00acc1" stroke-width="1"/>
                  <ellipse cx="56" cy="28" rx="12" ry="10" fill="#37474f"/>
                  <circle cx="51" cy="26" r="2.5" fill="#00e5ff" filter="drop-shadow(0 0 4px #00e5ff)"/>
                  <circle cx="61" cy="26" r="2.5" fill="#00e5ff" filter="drop-shadow(0 0 4px #00e5ff)"/>
                  <path d="M50,33 Q56,36 62,33" fill="none" stroke="#212121" stroke-width="2"/>
                  <polygon points="52,34 54,30 55,34" fill="#ffffff"/>
                  <polygon points="57,34 58,30 60,34" fill="#ffffff"/>
                </svg>
            `;
        }
    }

    // BIOMA 2: KUBURAN (Graveyard)
    else if (bIdx === 2) {
        if (vName === "single") {
            el.innerHTML = `
                <svg viewBox="0 0 52 52" width="100%" height="100%">
                  <ellipse cx="26" cy="48" rx="20" ry="4" fill="#2d1f3d"/>
                  <path d="M26,12 Q28,4 32,6" fill="none" stroke="#4caf50" stroke-width="3" stroke-linecap="round"/>
                  <ellipse cx="26" cy="30" rx="22" ry="18" fill="#e65100" stroke="#bf360c" stroke-width="1.8"/>
                  <polygon points="18,24 22,28 16,28" fill="#ffd600" filter="drop-shadow(0 0 4px #ffeb3b)"/>
                  <polygon points="34,24 36,28 30,28" fill="#ffd600" filter="drop-shadow(0 0 4px #ffeb3b)"/>
                  <polygon points="26,29 28,32 24,32" fill="#ffd600"/>
                  <polygon points="16,36 20,40 24,36 28,40 32,36 36,40 34,42 18,42" fill="#ffd600" filter="drop-shadow(0 0 4px #ffeb3b)"/>
                </svg>
            `;
        } else if (vName === "double") {
            el.innerHTML = `
                <svg viewBox="0 0 92 52" width="100%" height="100%">
                  <ellipse cx="46" cy="48" rx="42" ry="4" fill="#1a0e2a"/>
                  <polygon points="12,26 24,8 68,8 80,26 68,44 24,44" fill="#3e2723" stroke="#271c19" stroke-width="2"/>
                  <line x1="46" y1="14" x2="46" y2="38" stroke="#1b0000" stroke-width="2"/>
                  <line x1="38" y1="22" x2="54" y2="22" stroke="#1b0000" stroke-width="2"/>
                  <line x1="32" y1="8" x2="32" y2="44" stroke="#78909c" stroke-width="1.5" stroke-dasharray="3 2"/>
                  <line x1="60" y1="8" x2="60" y2="44" stroke="#78909c" stroke-width="1.5" stroke-dasharray="3 2"/>
                  <circle cx="46" cy="22" r="3" fill="#f5f0e8"/>
                </svg>
            `;
        } else if (vName === "tall") {
            el.innerHTML = `
                <svg viewBox="0 0 48 76" width="100%" height="100%">
                  <ellipse cx="24" cy="72" rx="20" ry="4" fill="#1a0e2a"/>
                  <rect x="8" y="66" width="32" height="8" rx="2" fill="#37474f" stroke="#263238" stroke-width="1.5"/>
                  <polygon points="16,66 18,12 30,12 32,66" fill="#455a64" stroke="#263238" stroke-width="1.5"/>
                  <rect x="6" y="24" width="36" height="10" rx="2" fill="#455a64" stroke="#263238" stroke-width="1.5"/>
                  <path d="M22,20 L26,26 L23,38 L25,48" stroke="#212121" stroke-width="1.2" fill="none"/>
                  <circle cx="24" cy="58" r="4" fill="#f5f0e8"/>
                </svg>
            `;
        } else if (vName === "pterodactyl") {
            el.innerHTML = `
                <svg viewBox="0 0 84 58" width="100%" height="100%" class="bat-svg">
                  <ellipse cx="42" cy="32" rx="10" ry="12" fill="#2d1b4e" stroke="#1a0e30" stroke-width="1.5"/>
                  <circle cx="42" cy="18" r="8" fill="#3a2260" stroke="#1a0e30" stroke-width="1.2"/>
                  <polygon points="35,14 33,4 38,12" fill="#3a2260" stroke="#1a0e30" stroke-width="1"/>
                  <polygon points="49,14 51,4 46,12" fill="#3a2260" stroke="#1a0e30" stroke-width="1"/>
                  <circle cx="39" cy="17" r="2.5" fill="#ff1744"/>
                  <circle cx="39.5" cy="16.5" r="1" fill="#fff"/>
                  <circle cx="45" cy="17" r="2.5" fill="#ff1744"/>
                  <circle cx="45.5" cy="16.5" r="1" fill="#fff"/>
                  <polygon points="40,23 42,26 44,23" fill="#ff1744"/>
                  <g class="bat-wing-left">
                    <path d="M32,28 Q18,16 6,28 Q12,26 16,30 Q20,24 26,30 Z" fill="#3a2260" stroke="#1a0e30" stroke-width="0.8" opacity="0.9"/>
                  </g>
                  <g class="bat-wing-right">
                    <path d="M52,28 Q66,16 78,28 Q72,26 68,30 Q64,24 58,30 Z" fill="#3a2260" stroke="#1a0e30" stroke-width="0.8" opacity="0.9"/>
                  </g>
                </svg>
            `;
        } else if (vName.startsWith("air-mine")) {
            el.innerHTML = `
                <svg viewBox="0 0 120 120" width="100%" height="100%">
                  <circle cx="60" cy="60" r="38" fill="#311b92" stroke="#7c4dff" stroke-width="2.5" filter="drop-shadow(0 0 16px rgba(124,77,255,0.8))"/>
                  <ellipse cx="60" cy="60" rx="26" ry="18" fill="#ede7f6"/>
                  <circle cx="60" cy="60" r="12" fill="#b71c1c"/>
                  <circle cx="60" cy="60" r="6" fill="#212121"/>
                  <circle cx="62" cy="58" r="2" fill="#ffffff"/>
                  <path d="M36,60 Q44,56 50,60" stroke="#d50000" stroke-width="1" fill="none"/>
                  <path d="M84,60 Q76,56 70,60" stroke="#d50000" stroke-width="1" fill="none"/>
                </svg>
            `;
        } else if (vName === "enemy-dino") {
            el.innerHTML = `
                <svg viewBox="0 0 80 112" width="100%" height="100%" overflow="visible">
                  <ellipse cx="40" cy="18" rx="16" ry="18" fill="#f5f0e8" stroke="#8a7e6b" stroke-width="1.5"/>
                  <ellipse cx="33" cy="15" rx="5" ry="6" fill="#2a2a2a"/>
                  <ellipse cx="47" cy="15" rx="5" ry="6" fill="#2a2a2a"/>
                  <polygon points="38,22 42,22 40,25" fill="#3a3a3a"/>
                  <rect x="31" y="28" width="4" height="5" rx="1" fill="#f5f0e8" stroke="#8a7e6b" stroke-width="0.8"/>
                  <rect x="36" y="28" width="4" height="6" rx="1" fill="#f5f0e8" stroke="#8a7e6b" stroke-width="0.8"/>
                  <rect x="41" y="28" width="4" height="5" rx="1" fill="#f5f0e8" stroke="#8a7e6b" stroke-width="0.8"/>
                  <line x1="40" y1="40" x2="40" y2="72" stroke="#e8e0d0" stroke-width="4" stroke-linecap="round"/>
                  <line x1="30" y1="44" x2="50" y2="44" stroke="#e8e0d0" stroke-width="3" stroke-linecap="round"/>
                  <line x1="31" y1="50" x2="49" y2="50" stroke="#e8e0d0" stroke-width="3" stroke-linecap="round"/>
                  <line x1="32" y1="56" x2="48" y2="56" stroke="#e8e0d0" stroke-width="3" stroke-linecap="round"/>
                  <g class="skeleton-arm-left">
                    <line x1="30" y1="44" x2="18" y2="55" stroke="#e8e0d0" stroke-width="3" stroke-linecap="round"/>
                    <line x1="18" y1="55" x2="12" y2="48" stroke="#e8e0d0" stroke-width="2.5" stroke-linecap="round"/>
                  </g>
                  <g class="skeleton-arm-right">
                    <line x1="50" y1="44" x2="62" y2="55" stroke="#e8e0d0" stroke-width="3" stroke-linecap="round"/>
                    <line x1="62" y1="55" x2="68" y2="48" stroke="#e8e0d0" stroke-width="2.5" stroke-linecap="round"/>
                  </g>
                  <g class="skeleton-leg-left">
                    <line x1="34" y1="74" x2="28" y2="92" stroke="#e8e0d0" stroke-width="3" stroke-linecap="round"/>
                    <line x1="28" y1="92" x2="24" y2="108" stroke="#e8e0d0" stroke-width="2.5" stroke-linecap="round"/>
                  </g>
                  <g class="skeleton-leg-right">
                    <line x1="46" y1="74" x2="52" y2="92" stroke="#e8e0d0" stroke-width="3" stroke-linecap="round"/>
                    <line x1="52" y1="92" x2="56" y2="108" stroke="#e8e0d0" stroke-width="2.5" stroke-linecap="round"/>
                  </g>
                </svg>
            `;
        }
    }

    // BIOMA 3: GUNUNG / VOLCANO (Mountain)
    else if (bIdx === 3) {
        if (vName === "single") {
            el.innerHTML = `
                <svg viewBox="0 0 52 52" width="100%" height="100%">
                  <ellipse cx="26" cy="48" rx="22" ry="4" fill="#212121"/>
                  <polygon points="14,48 24,10 34,48" fill="#263238" stroke="#ff3d00" stroke-width="1.5"/>
                  <polygon points="28,48 38,18 46,48" fill="#37474f" stroke="#ff6e40" stroke-width="1.2"/>
                  <line x1="24" y1="12" x2="20" y2="46" stroke="#ff3d00" stroke-width="2" stroke-linecap="round"/>
                  <line x1="24" y1="28" x2="30" y2="38" stroke="#ffab00" stroke-width="1.5"/>
                </svg>
            `;
        } else if (vName === "double") {
            el.innerHTML = `
                <svg viewBox="0 0 92 52" width="100%" height="100%">
                  <ellipse cx="46" cy="48" rx="42" ry="4" fill="#212121"/>
                  <polygon points="12,48 26,10 40,48" fill="#263238" stroke="#bf360c" stroke-width="1.5"/>
                  <polygon points="52,48 68,6 84,48" fill="#37474f" stroke="#bf360c" stroke-width="1.5"/>
                  <path d="M22,12 Q26,18 30,12 Q28,24 24,20 Z" fill="#ff3d00"/>
                  <path d="M62,8 Q68,16 74,8 Q72,26 66,22 Z" fill="#ff3d00"/>
                  <circle cx="26" cy="10" r="3" fill="#ffab00"/>
                  <circle cx="68" cy="6" r="3.5" fill="#ffeb3b"/>
                </svg>
            `;
        } else if (vName === "tall") {
            el.innerHTML = `
                <svg viewBox="0 0 48 76" width="100%" height="100%">
                  <ellipse cx="24" cy="72" rx="20" ry="4" fill="#212121"/>
                  <polygon points="14,72 18,22 30,22 34,72" fill="#263238" stroke="#bf360c" stroke-width="1.5"/>
                  <line x1="22" y1="24" x2="26" y2="70" stroke="#ff3d00" stroke-width="2.5"/>
                  <line x1="24" y1="42" x2="17" y2="52" stroke="#ff6e40" stroke-width="1.8"/>
                  <polygon points="16,22 32,22 24,6" fill="#ff3d00"/>
                  <polygon points="19,22 29,22 24,10" fill="#ffeb3b"/>
                </svg>
            `;
        } else if (vName === "boulder") {
            el.classList.add("rolling-obstacle");
            el.innerHTML = `
                <svg viewBox="0 0 72 80" width="100%" height="100%">
                  <circle cx="36" cy="40" r="32" fill="#212121" stroke="#d50000" stroke-width="2.5"/>
                  <path d="M18,28 Q36,20 50,30 Q40,46 22,42 Z" fill="#ff3d00" opacity="0.8"/>
                  <path d="M28,46 Q44,40 54,54 Q36,64 28,50 Z" fill="#ff9100" opacity="0.85"/>
                  <circle cx="36" cy="40" r="14" fill="#ffeb3b" filter="drop-shadow(0 0 8px #ff3d00)"/>
                  <polygon points="8,38 18,34 16,44" fill="#ff3d00"/>
                  <polygon points="56,16 66,22 58,26" fill="#ff9100"/>
                </svg>
            `;
        } else if (vName === "pterodactyl") {
            el.innerHTML = `
                <svg viewBox="0 0 84 58" width="100%" height="100%">
                  <g class="dragon-wing-left">
                    <path d="M38,26 Q18,8 4,22 Q14,24 20,30 Q26,24 34,28 Z" fill="#b71c1c" stroke="#ff3d00" stroke-width="1.5"/>
                    <line x1="38" y1="26" x2="6" y2="20" stroke="#ff6e40" stroke-width="1.5"/>
                  </g>
                  <g class="dragon-wing-right">
                    <path d="M46,26 Q66,8 80,22 Q70,24 64,30 Q58,24 50,28 Z" fill="#b71c1c" stroke="#ff3d00" stroke-width="1.5"/>
                    <line x1="46" y1="26" x2="78" y2="20" stroke="#ff6e40" stroke-width="1.5"/>
                  </g>
                  <ellipse cx="42" cy="32" rx="12" ry="10" fill="#c62828" stroke="#8e0000" stroke-width="1.5"/>
                  <polygon points="36,22 48,22 42,12" fill="#d32f2f" stroke="#8e0000" stroke-width="1.2"/>
                  <line x1="38" y1="14" x2="32" y2="6" stroke="#ffeb3b" stroke-width="2" stroke-linecap="round"/>
                  <line x1="46" y1="14" x2="52" y2="6" stroke="#ffeb3b" stroke-width="2" stroke-linecap="round"/>
                  <circle cx="39" cy="18" r="1.8" fill="#ffd600"/>
                  <circle cx="45" cy="18" r="1.8" fill="#ffd600"/>
                  <polygon points="40,24 44,24 42,30" fill="#ffab00"/>
                </svg>
            `;
        } else if (vName.startsWith("air-mine")) {
            el.innerHTML = `
                <svg viewBox="0 0 120 120" width="100%" height="100%">
                  <polygon points="60,10 68,34 52,34" fill="#37474f" stroke="#ff3d00" stroke-width="1.5"/>
                  <polygon points="60,110 68,86 52,86" fill="#37474f" stroke="#ff3d00" stroke-width="1.5"/>
                  <polygon points="10,60 34,52 34,68" fill="#37474f" stroke="#ff3d00" stroke-width="1.5"/>
                  <polygon points="110,60 86,52 86,68" fill="#37474f" stroke="#ff3d00" stroke-width="1.5"/>
                  <circle cx="60" cy="60" r="34" fill="#212121" stroke="#ff3d00" stroke-width="3"/>
                  <circle cx="60" cy="60" r="22" fill="#bf360c" filter="drop-shadow(0 0 12px #ff3d00)"/>
                  <circle cx="60" cy="60" r="10" fill="#ffd600"/>
                  <circle cx="60" cy="38" r="4" fill="#ff1744" filter="drop-shadow(0 0 4px #ff1744)"/>
                </svg>
            `;
        } else if (vName === "enemy-dino") {
            el.innerHTML = `
                <svg viewBox="0 0 112 112" width="100%" height="100%" overflow="visible">
                  <polygon points="36,40 76,40 82,78 30,78" fill="#263238" stroke="#ff3d00" stroke-width="2"/>
                  <line x1="56" y1="42" x2="56" y2="76" stroke="#ff3d00" stroke-width="3.5" stroke-linecap="round"/>
                  <line x1="56" y1="52" x2="42" y2="60" stroke="#ff6e40" stroke-width="2.5" stroke-linecap="round"/>
                  <line x1="56" y1="62" x2="70" y2="70" stroke="#ff9100" stroke-width="2.5" stroke-linecap="round"/>
                  <g class="golem-arm-left">
                    <rect x="18" y="44" width="16" height="34" rx="4" fill="#37474f" stroke="#ff3d00" stroke-width="1.5"/>
                    <circle cx="26" cy="78" r="9" fill="#212121" stroke="#ff6e40" stroke-width="2"/>
                  </g>
                  <g class="golem-arm-right">
                    <rect x="78" y="44" width="16" height="34" rx="4" fill="#37474f" stroke="#ff3d00" stroke-width="1.5"/>
                    <circle cx="86" cy="78" r="9" fill="#212121" stroke="#ff6e40" stroke-width="2"/>
                  </g>
                  <g class="golem-leg-left">
                    <rect x="36" y="80" width="16" height="26" rx="4" fill="#263238" stroke="#ff3d00" stroke-width="1.5"/>
                    <ellipse cx="44" cy="107" rx="10" ry="5" fill="#212121"/>
                  </g>
                  <g class="golem-leg-right">
                    <rect x="60" y="80" width="16" height="26" rx="4" fill="#263238" stroke="#ff3d00" stroke-width="1.5"/>
                    <ellipse cx="68" cy="107" rx="10" ry="5" fill="#212121"/>
                  </g>
                  <polygon points="44,20 68,20 72,38 40,38" fill="#212121" stroke="#ff3d00" stroke-width="2"/>
                  <rect x="47" y="26" width="6" height="3" rx="1" fill="#ffd600" filter="drop-shadow(0 0 4px #ff3d00)"/>
                  <rect x="59" y="26" width="6" height="3" rx="1" fill="#ffd600" filter="drop-shadow(0 0 4px #ff3d00)"/>
                </svg>
            `;
        }
    }
}

function addObstacle(variant, x) {
    const el = document.createElement("div");
    el.className = "obj " + variant.cssClass;
    el.style.width = variant.w + "px";
    el.style.height = variant.h + "px";

    // Terapkan visual SVG tematik sesuai bioma yang sedang aktif
    const activeBiomeKey = (S && S.bgKey !== null) ? S.bgKey : (S ? S.level : 0);
    renderThemedObstacle(el, variant, activeBiomeKey);

    const o = {
        type: "obstacle", variant: variant.name, el, x,
        y: variant.y || 0, baseY: variant.y || 0, w: variant.w, h: variant.h,
        speedBonus: variant.speedBonus || 0, isFlying: !!variant.isFlying, passed: false
    };
    S.objs.push(o);
    area.appendChild(el);
    placeObj(o);
    return o;
}

function addPlatform(x, y, w) {
    const el = document.createElement("div");
    el.className = "obj obj-platform";
    el.style.width = w + "px";
    el.style.height = "24px";
    const o = {
        type: "platform",
        el,
        x,
        y,
        w,
        h: 24
    };
    S.objs.push(o);
    area.appendChild(el);
    placeObj(o);

    // Koin bonus berjejer tepat di atas permukaan balok
    const platformTop = y + o.h;
    const coinY = platformTop + 24;
    [-45, 0, 45].forEach(dx => {
        addCoin(x + w / 2 + dx, coinY);
    });

    return o;
}

function addCoin(x, y) {
    const el = document.createElement("div");
    el.className = "coin_sprite";
    const o = { type: "coin", el, x, y, w: 16, h: 16 };
    S.objs.push(o);
    area.appendChild(el);
    placeObj(o);
    return o;
}

function addPowerupOrb(skillType, x, y) {
    const el = document.createElement("div");
    let icon = "🛡️";
    let css = "powerup-shield";
    if (skillType === "slow") { icon = "⏳"; css = "powerup-slow"; }
    else if (skillType === "magnet") { icon = "🧲"; css = "powerup-magnet"; }
    el.className = "obj powerup-orb " + css;
    el.textContent = icon;
    const o = { type: "powerup", skill: skillType, el, x, y, w: 38, h: 38 };
    S.objs.push(o);
    area.appendChild(el);
    placeObj(o);
    return o;
}

function placeObj(o) {
    o.el.style.left = o.x + "px";
    o.el.style.bottom = (getGroundOffset() + o.y) + "px";
}

function destroyObj(o) {
    const i = S.objs.indexOf(o);
    if (i >= 0) S.objs.splice(i, 1);
    if (o.el && o.el.parentNode) o.el.remove();
}

function clearAllObjs() {
    // Hapus semua obstacle, power-up, dan koin dari DOM
    const obstacles = area.querySelectorAll('.obj, .coin, .coin_sprite');
    obstacles.forEach(el => el.remove());
    
    // Hapus juga dari array S.objs
    if (S && S.objs) {
        S.objs.forEach(o => { if (o.el && o.el.parentNode) o.el.remove(); });
        S.objs = [];
    }
}

/* ================= SPAWN RINTANGAN & KOIN ================= */
const OBS_VARIANTS = [
    { name: "single",        cssClass: "box-single",                 w: 72,  h: 74,  y: 0,   minLevel: 0 },
    { name: "double",        cssClass: "box-double",                 w: 124, h: 72,  y: 0,   minLevel: 0 },
    { name: "tall",          cssClass: "box-tall",                   w: 64,  h: 100, y: 0,   minLevel: 0 },
    { name: "pterodactyl",   cssClass: "obj-pterodactyl",            w: 104, h: 72,  y: 125, minLevel: 0, speedBonus: 20, isFlying: true, isDuckable: true },
    { name: "air-mine-high", cssClass: "obj-air-mine obj-mine-high", w: 112, h: 112, y: 135, minLevel: 0, isFlying: true, isDuckable: true },
    { name: "boulder",       cssClass: "obj-boulder",                w: 86,  h: 96,  y: 0,   minLevel: 0, speedBonus: 10 },
    { name: "air-mine-low",  cssClass: "obj-air-mine obj-mine-low",  w: 96,  h: 96,  y: 122, minLevel: 0, isFlying: true, isDuckable: true },
    { name: "enemy-dino",    cssClass: "obj-enemy-dino",             w: 118, h: 118, y: -25, minLevel: 0, speedBonus: 15 }
];

function selectNextObstacle(lvl, score) {
    const step = obstacleSpawnStep % 5;
    obstacleSpawnStep++;

    // Siklus Penuh Berurutan dengan rintangan yang sesuai bioma:
    // Beat 0: Rintangan Tanah Dasar (Single atau Tall)
    if (step === 0) {
        return (Math.random() < 0.6) ? OBS_VARIANTS.find(v => v.name === "single") : OBS_VARIANTS.find(v => v.name === "tall");
    }
    // Beat 1: Rintangan Berguling / Dinamis (Boulder: Tumbleweed / Bola Salju / Makam / Magma Ball)
    else if (step === 1) {
        return OBS_VARIANTS.find(v => v.name === "boulder");
    }
    // Beat 2: Ancaman Udara (Burung Terbang / Balon Udara Tinggi)
    else if (step === 2) {
        return (Math.random() < 0.65) ? OBS_VARIANTS.find(v => v.name === "pterodactyl") : OBS_VARIANTS.find(v => v.name === "air-mine-high");
    }
    // Beat 3: Musuh Berjalan Aktif (Kalajengking / Yeti / Tengkorak / Golem)
    else if (step === 3) {
        return OBS_VARIANTS.find(v => v.name === "enemy-dino");
    }
    // Beat 4: Rintangan Lebar Ringan (Double) atau Ranjau Rendah (Air-Mine-Low)
    else {
        return (Math.random() < 0.65) ? OBS_VARIANTS.find(v => v.name === "double") : OBS_VARIANTS.find(v => v.name === "air-mine-low");
    }
}

function getNextObstacleGap(chosen, currentSp) {
    // Base reaction time: 1.85 detik
    let timeNeeded = 1.85;

    // Rintangan udara tinggi (y >= 35) atau burung terbang:
    // Dino butuh waktu untuk menunduk/lari di bawahnya, lalu bangkit berdiri
    // dan punya jarak lari yang cukup sebelum rintangan berikutnya (2.4 detik)!
    if (chosen.isFlying || chosen.isDuckable || (chosen.y && chosen.y >= 35)) {
        timeNeeded = 2.4;
    }
    // Musuh tanah aktif berjalan (enemy-dino):
    // Beri waktu ancang-ancang melompat yang lapang dan adil (2.25 detik)
    else if (chosen.name === "enemy-dino") {
        timeNeeded = 2.25;
    }
    // Rintangan lebar atau tinggi (double, tall, boulder):
    else if (chosen.w >= 85 || chosen.h >= 75) {
        timeNeeded = 2.1;
    }

    // Kecepatan relatif
    const relativeSp = currentSp + (chosen.speedBonus || 0);
    const computedGap = relativeSp * timeNeeded;

    // Batas jarak aman fisik minimal (tidak pernah kurang dari 600px pada 340px/s)
    const minPhysicalClearance = Math.max(600, currentSp * 1.7);

    // Sedikit variasi organik halus (+/- 5%) agar tidak kaku
    const variation = rand(0.97, 1.05);

    return Math.round(Math.max(minPhysicalClearance, computedGap) * variation);
}

let airWarningTimer = null;
function triggerAirWarning() {
    // Peringatan bahaya udara dihilangkan
    return;
}

function spawnCoinsForObstacle(obs, startX) {
    // Hindari menempelkan koin pada rintangan bergerak cepat (dino lawan / batu guling)
    if (obs.speedBonus && obs.speedBonus > 0) {
        return;
    }

    // Rintangan Udara Tinggi (obs.isFlying atau duckable): Dino lari / merunduk dengan aman di bawah
    // Koin diletakkan di ketinggian lari/merunduk (y: 22px) agar otomatis terambil saat melewatinya
    if (obs.isFlying || obs.isDuckable || (obs.y && obs.y >= 35)) {
        [-55, 0, 55].forEach(dx => addCoin(startX + dx, 22));
    }
    // Rintangan Udara Rendah (misal ranjau melayang di y: 16):
    // Koin melengkung indah di atas rintangan
    else if (obs.y > 0) {
        const obsTop = obs.y + obs.h;
        const apexY = obsTop + 40;
        const shoulderY = obsTop + 16;
        [[-54, shoulderY], [0, apexY], [54, shoulderY]].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
    // Rintangan Tanah (y === 0):
    // Lengkungan parabola koin dihitung presisi mengikuti tinggi rintangan (tidak pernah menabrak/terpotong)
    else {
        const obsH = obs.h;
        const apexY = obsH + 42;
        const shoulderY = obsH + 16;
        const spreadX = Math.max(56, Math.floor(obs.w * 0.65) + 14);
        const arc = [
            [-spreadX, shoulderY],
            [0, apexY],
            [spreadX, shoulderY]
        ];
        arc.forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
}

function spawnFreeCoins(startX) {
    const patternType = Math.floor(Math.random() * 8);
    
    if (patternType === 0) {
        // Garis koin tinggi horizontal (melatih double jump)
        [-80, -40, 0, 40, 80].forEach(dx => addCoin(startX + dx, 120));
    } 
    else if (patternType === 1) {
        // Gelombang koin sinusoidal
        [
            [-80, 35],
            [-40, 70],
            [0, 105],
            [40, 70],
            [80, 35]
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    } 
    else if (patternType === 2) {
        // Deretan koin datar lari santai
        [-80, -40, 0, 40, 80].forEach(dx => addCoin(startX + dx, 35));
    }
    else if (patternType === 3) {
        // Pola melingkar / spiral
        const centerX = startX;
        const centerY = 80;
        const radius = 50;
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const dx = Math.cos(angle) * radius;
            const dy = Math.sin(angle) * radius * 0.6; // sedikit oval
            addCoin(centerX + dx, centerY + dy);
        }
    }
    else if (patternType === 4) {
        // Pola hati ❤️
        [
            [-40, 60], [-20, 40], [0, 30], [20, 40], [40, 60],  // lengkungan atas
            [50, 80], [40, 100], [20, 115], [0, 125],           // sisi kanan bawah
            [-20, 115], [-40, 100], [-50, 80]                    // sisi kiri bawah
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
    else if (patternType === 5) {
        // Pola diamond / berlian
        [
            [0, 30],      // atas
            [-40, 70], [40, 70],  // tengah kiri-kanan
            [0, 110]      // bawah
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
    else if (patternType === 6) {
        // Pola zigzag naik-turun
        [
            [-80, 35],
            [-40, 90],
            [0, 40],
            [40, 95],
            [80, 45]
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
    else {
        // Pola bintang ⭐
        const points = 5;
        const outerR = 55;
        const innerR = 25;
        const centerY = 75;
        for (let i = 0; i < points * 2; i++) {
            const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
            const r = i % 2 === 0 ? outerR : innerR;
            const dx = Math.cos(angle) * r;
            const dy = Math.sin(angle) * r * 0.7;
            addCoin(startX + dx, centerY + dy);
        }
    }
}

// Fungsi baru untuk spawn koin dengan pola unik (tidak ada pengulangan dalam satu sesi spawn)
function spawnFreeCoinsUnique(startX, usedPatterns) {
    // Cari pola yang belum dipakai
    let patternType;
    do {
        patternType = Math.floor(Math.random() * 8);
    } while (usedPatterns.has(patternType) && usedPatterns.size < 8);
    
    usedPatterns.add(patternType);
    
    // Pola yang sama dengan spawnFreeCoins tapi dengan patternType yang sudah ditentukan
    if (patternType === 0) {
        // Garis koin tinggi horizontal (melatih double jump)
        [-80, -40, 0, 40, 80].forEach(dx => addCoin(startX + dx, 120));
    } 
    else if (patternType === 1) {
        // Gelombang koin sinusoidal
        [
            [-80, 35],
            [-40, 70],
            [0, 105],
            [40, 70],
            [80, 35]
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    } 
    else if (patternType === 2) {
        // Deretan koin datar lari santai
        [-80, -40, 0, 40, 80].forEach(dx => addCoin(startX + dx, 35));
    }
    else if (patternType === 3) {
        // Pola melingkar / spiral
        const centerX = startX;
        const centerY = 80;
        const radius = 50;
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const dx = Math.cos(angle) * radius;
            const dy = Math.sin(angle) * radius * 0.6;
            addCoin(centerX + dx, centerY + dy);
        }
    }
    else if (patternType === 4) {
        // Pola hati ❤️
        [
            [-40, 60], [-20, 40], [0, 30], [20, 40], [40, 60],
            [50, 80], [40, 100], [20, 115], [0, 125],
            [-20, 115], [-40, 100], [-50, 80]
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
    else if (patternType === 5) {
        // Pola diamond / berlian
        [
            [0, 30],
            [-40, 70], [40, 70],
            [0, 110]
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
    else if (patternType === 6) {
        // Pola zigzag naik-turun
        [
            [-80, 35],
            [-40, 90],
            [0, 40],
            [40, 95],
            [80, 45]
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    }
    else {
        // Pola bintang ⭐
        const points = 5;
        const outerR = 55;
        const innerR = 25;
        const centerY = 75;
        for (let i = 0; i < points * 2; i++) {
            const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
            const r = i % 2 === 0 ? outerR : innerR;
            const dx = Math.cos(angle) * r;
            const dy = Math.sin(angle) * r * 0.7;
            addCoin(startX + dx, centerY + dy);
        }
    }
}

// Fungsi untuk formasi koin sederhana (garis, gelombang, datar) - muncul lebih sering
function spawnSimpleCoinFormation(startX) {
    const patternType = Math.floor(Math.random() * 3);
    
    if (patternType === 0) {
        // Garis koin tinggi horizontal (melatih double jump)
        [-100, -50, 0, 50, 100].forEach(dx => addCoin(startX + dx, 120));
    } 
    else if (patternType === 1) {
        // Gelombang koin sinusoidal
        [
            [-100, 35],
            [-50, 75],
            [0, 110],
            [50, 75],
            [100, 35]
        ].forEach(([dx, dy]) => addCoin(startX + dx, dy));
    } 
    else {
        // Deretan koin datar lari santai
        [-100, -50, 0, 50, 100].forEach(dx => addCoin(startX + dx, 35));
    }
}

function spawnNextObstacle() {
    const startX = W() + 80;
    const sp = currentSpeed();
    const lvl = S.level;
    
    // Pilih rintangan berikutnya secara urut dan teratur sesuai ritme bioma
    const chosen = selectNextObstacle(lvl, S.score);
    const obs = addObstacle(chosen, startX);
    
    // Peringatan dini jika rintangan adalah bahaya udara
    const isHighHazard = (chosen.y && chosen.y >= 35) || chosen.isFlying || chosen.isDuckable;
    if (isHighHazard) {
        triggerAirWarning();
    }

    // Spawn koin lebih jarang dengan jarak lebih lebar
    // 35% chance untuk spawn koin di atas rintangan
    if (Math.random() < 0.35) {
        spawnCoinsForObstacle(obs, startX);
    }
    // 20% chance untuk formasi koin bebas di celah yang lebih jauh
    else if (Math.random() < 0.20) {
        // Sesekali tampilkan bentuk unik (hati, bintang, dll) - hanya 25% dari formasi bebas
        if (Math.random() < 0.25) {
            const usedPatterns = new Set();
            spawnFreeCoinsUnique(startX + 300, usedPatterns);
        } else {
            // Biasanya tampilkan formasi sederhana (garis, gelombang, datar)
            spawnSimpleCoinFormation(startX + 300);
        }
    }

    // 20% peluang muncul platform melayang dengan koin di atasnya (hanya jika bukan bahaya udara)
    let spawnedPlatform = false;
    if (!isHighHazard && Math.random() < 0.22 && lvl >= 1) {
        addPlatform(startX + 240, 115, 190);
        spawnedPlatform = true;
    }

    // Power-up orb (Shield, Slow-Mo, atau Magnet) dengan posisi bervariasi
    if (Math.random() < 0.24) {
        const pRnd = Math.random();
        const skillType = pRnd < 0.35 ? "shield" : (pRnd < 0.70 ? "slow" : "magnet");
        
        // Posisi bervariasi: 50% di atas (harus lompat), 50% di bawah (bisa diambil langsung)
        const posY = Math.random() < 0.5 ? 140 : 25;
        addPowerupOrb(skillType, startX + 180, posY);
    }

    // Hitung jarak jeda aman terukur yang adil dan normal
    let safeGap = getNextObstacleGap(chosen, sp);
    if (spawnedPlatform) {
        safeGap += 120; // Tambah ruang landing setelah platform
    }
    S.nextGap = safeGap;
}

/* ================= DETEKSI TABRAKAN ================= */
function checkAABB(a, b) {
    return (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y);
}

function getDinoHitbox() {
    const ground = getGroundOffset();
    if (isDucking) {
        return { x: DINO_X + 20, y: ground + S.y + 4, w: 70, h: 45 };
    }
    return { x: DINO_X + 28, y: ground + S.y + 12, w: 54, h: 78 };
}

function getObstacleHitbox(o) {
    const ground = getGroundOffset();
    if (o.variant && o.variant.startsWith("air-mine")) {
        // Balon udara/ranjau: hitbox membulat di pusat balon
        return { x: o.x + 20, y: ground + o.y + 20, w: o.w - 40, h: o.h - 36 };
    }
    if (o.variant === "pterodactyl") {
        return { x: o.x + 12, y: ground + o.y + 14, w: o.w - 24, h: o.h - 26 };
    }
    if (o.variant === "enemy-dino") {
        // Tengkorak / Musuh tanah: hitbox di badan tengah
        return { x: o.x + 26, y: ground + o.y + 6, w: o.w - 52, h: o.h - 14 };
    }
    return { x: o.x + 8, y: ground + o.y + 4, w: o.w - 16, h: o.h - 8 };
}

function getCollectibleHitbox(c) {
    return { x: c.x - 10, y: getGroundOffset() + c.y - 10, w: c.w + 20, h: c.h + 20 };
}

/* ================= KONTROL DINO ================= */
function jump() {
    getAudioContext();
    if (gameState === "MENU") { startGame(); return; }
    if (gameState === "PAUSED") { resumeGame(); return; }
    if (gameState === "GAMEOVER") { if (canRestart) restartGame(); return; }
    if (gameState !== "PLAYING") return;

    const maxJumps = activeChar.maxJumps || 2;
    if (S.jumpCount < maxJumps) {
        const jumpPower = S.jumpCount === 0 ? JUMP_V : JUMP_V * 0.75;
        const charJumpBonus = activeChar.jumpBonus || 0;
        S.jumpCount++;
        S.air = true;
        S.vy = jumpPower * (1 + charJumpBonus);
        playAudio(audio_jump);
        dinoElement.classList.remove("idle");
        dinoElement.classList.add("freeze");
        // Cancel duck in air
        if (isDucking) {
            isDucking = false;
            dinoElement.classList.remove("ducking");
        }
    } else {
        jumpBufferTimer = 0.12;
    }
}

function startDuck() {
    if (gameState !== "PLAYING") return;
    if (S.air) return;
    isDucking = true;
    dinoElement.classList.add("ducking");
}

function stopDuck() {
    isDucking = false;
    dinoElement.classList.remove("ducking");
}

function updateDino(dt) {
    if (jumpBufferTimer > 0) jumpBufferTimer -= dt;
    const wasAir = S.air;

    // Deteksi mendarat di atas Platform Melayang
    let landedOnPlatform = false;
    let targetPlatformY = 0;
    if (S.objs) {
        for (let i = 0; i < S.objs.length; i++) {
            const p = S.objs[i];
            if (p.type === "platform") {
                const platformTop = p.y + (p.h || 24);
                if (DINO_X + 75 > p.x && DINO_X + 30 < p.x + p.w) {
                    if (S.y >= platformTop - 14 && S.y <= platformTop + 32 && S.vy <= 0) {
                        landedOnPlatform = true;
                        targetPlatformY = platformTop;
                        break;
                    }
                }
            }
        }
    }

    if (landedOnPlatform) {
        S.y = targetPlatformY;
        S.vy = 0;
        S.air = false;
        S.jumpCount = 0;
        dinoElement.classList.remove("freeze");
        if (wasAir) createLandingDust(DINO_X, targetPlatformY);
    } else if (S.y > 0 && !S.air && !landedOnPlatform) {
        // Melangkah keluar dari platform melayang, mulai jatuh
        S.air = true;
    }

    if (S.air) {
        S.vy -= GRAVITY * dt;
        S.y += S.vy * dt;

        if (S.y <= 0) {
            S.y = 0;
            S.vy = 0;
            S.air = false;
            S.jumpCount = 0;
            dinoElement.classList.remove("freeze");

            // Landing dust effect
            if (wasAir) createLandingDust(DINO_X, 0);

            if (jumpBufferTimer > 0) {
                jumpBufferTimer = 0;
                jump();
            }
        }
    }
    dinoElement.style.bottom = (getGroundOffset() + S.y) + "px";

    // Update Bayangan Dinamis Dino di Permukaan Tanah / Balok
    if (dinoShadowEl) {
        const ground = getGroundOffset();
        if (landedOnPlatform) {
            dinoShadowEl.style.zIndex = "4";
            dinoShadowEl.style.bottom = (ground + S.y + 1) + "px";
            dinoShadowEl.style.transform = "scale(0.88) translate(6px, 0)";
            dinoShadowEl.style.opacity = "0.65";
        } else if (S.air || S.y > 0) {
            dinoShadowEl.style.zIndex = "3";
            dinoShadowEl.style.bottom = (ground + 2) + "px";
            const altRatio = Math.min(1, S.y / 240);
            const scale = Math.max(0.35, 1 - altRatio * 0.55);
            const opacity = Math.max(0.18, 0.7 - altRatio * 0.45);
            dinoShadowEl.style.transform = `scale(${scale.toFixed(2)}) translate(6px, 0)`;
            dinoShadowEl.style.opacity = opacity.toFixed(2);
        } else {
            dinoShadowEl.style.zIndex = "3";
            dinoShadowEl.style.bottom = (ground + 2) + "px";
            if (isDucking) {
                dinoShadowEl.style.transform = "scaleX(1.35) scaleY(0.85) translate(6px, 0)";
                dinoShadowEl.style.opacity = "0.75";
            } else {
                dinoShadowEl.style.transform = "scale(1) translate(6px, 0)";
                dinoShadowEl.style.opacity = "0.7";
            }
        }
    }

    // Efek debu langkah lari saat bergerak di atas tanah atau balok
    if (gameState === "PLAYING" && !S.air) {
        runDustTimer = (runDustTimer || 0) + dt;
        if (runDustTimer >= 0.14) {
            runDustTimer = 0;
            createRunDust(DINO_X + 24, S.y);
        }
    }
}

let runDustTimer = 0;

/* ================= UPDATE OBJEK & TABRAKAN ================= */
function updateObjs(dt) {
    const sp = currentSpeed();
    const dinoBox = getDinoHitbox();

    for (let i = S.objs.length - 1; i >= 0; i--) {
        const o = S.objs[i];
        const moveSpeed = sp + (o.speedBonus || 0);
        o.x -= moveSpeed * dt;

        // Pterodactyl / burung gerak bergelombang halus di udara pada posisi tinggi agar karakter bisa lewat di bawahnya tanpa melompat
        if (o.type === "obstacle" && o.variant === "pterodactyl") {
            const baseY = o.baseY || 125;
            o.y = baseY + Math.sin(performance.now() * 0.004 + o.x * 0.015) * 4;
        }

        // Balon udara / ranjau udara melayang stabil di udara di atas kepala karakter
        if (o.type === "obstacle" && o.variant && o.variant.startsWith("air-mine")) {
            const baseY = o.baseY || 130;
            o.y = baseY + Math.sin(performance.now() * 0.003 + o.x * 0.01) * 3;
        }

        // Magnet menarik koin di sekitar dino
        if (o.type === "coin" && skillMagnet.active) {
            const centerDinoX = DINO_X + 45;
            const centerDinoY = S.y + 45;
            const dx = centerDinoX - o.x;
            const dy = centerDinoY - o.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 440) {
                const pullSpeed = 520 + (440 - dist) * 2.2;
                o.x += (dx / dist) * pullSpeed * dt;
                o.y += (dy / dist) * pullSpeed * dt;
            }
        }

        if (o.x < -200) {
            // Obstacle passed - combo tracking
            if (o.type === "obstacle" && !o.passed) {
                o.passed = true;
                onObstacleDodged();
            }
            destroyObj(o);
            continue;
        }

        placeObj(o);

        // 1. Koin Emas
        if (o.type === "coin") {
            if (checkAABB(dinoBox, getCollectibleHitbox(o))) {
                S.coins++;
                const upgrades = getUpgrades();
                const bonusScore = (activeChar.coinBonus || 50) + ((upgrades.coinValue || 0) * 15);
                S.score += bonusScore;
                coinEl.textContent = S.coins;
                playAudio(audio_coin);
                popText("+" + bonusScore + "m 🪙", o.x, o.y);
                triggerCoinSparkles(o.x, o.y);
                destroyObj(o);

                coinsSinceLastRecharge++;
                if (coinsSinceLastRecharge >= 12) {
                    coinsSinceLastRecharge = 0;
                    skillShield.charges = Math.min(3, skillShield.charges + 1);
                    skillSlow.charges = Math.min(3, skillSlow.charges + 1);
                    playSynthRecharge();
                    popText("⚡ SKILL RECHARGED!", DINO_X, S.y + 60);
                }
            }
        }
        // 2. Power-up Orb
        else if (o.type === "powerup") {
            if (checkAABB(dinoBox, getCollectibleHitbox(o))) {
                if (o.skill === "shield") activateShieldSkill();
                else if (o.skill === "slow") activateSlowSkill();
                else if (o.skill === "magnet") activateMagnetPowerup();
                destroyObj(o);
            }
        }
        // 3. Rintangan
        else if (o.type === "obstacle") {
            // Mark as passed when dino is past it
            if (!o.passed && o.x + o.w < DINO_X) {
                o.passed = true;
                onObstacleDodged();
            }
            if (checkAABB(dinoBox, getObstacleHitbox(o))) {
                if (skillShield.active) {
                    showExplosion(o.x, o.y);
                    triggerShake();
                    playSynthSmash();
                    const smashScore = activeChar.smashBonus || 100;
                    S.score += smashScore;
                    smashCount++;
                    popText("💥 SMASH! +" + smashScore + "m", o.x, o.y + 20);
                    destroyObj(o);
                } else {
                    triggerGameOver();
                    return;
                }
            }
        }
    }
}

/* ================= MAIN GAME LOOP ================= */
function gameLoop(currentTime) {
    if (gameState !== "PLAYING") return;

    const dt = Math.min((currentTime - lastTime) / 1000, 0.05);
    lastTime = currentTime;

    const sp = currentSpeed();

    // Apply combo multiplier to score
    S.score += sp * dt / 5 * comboMultiplier;
    scoreEl.textContent = Math.floor(S.score);

    let lvl = 0;
    if (S.score >= 3200) lvl = 3;
    else if (S.score >= 1800) lvl = 2;
    else if (S.score >= 800) lvl = 1;
    else lvl = 0;

    if (lvl !== S.level) S.level = lvl;
    levelEl.textContent = (S.level + 1) + " (" + BIOMES[S.level].name.split(" ")[0] + ")";

    const speedRatio = (sp / BASE_SPEED).toFixed(1);
    hudSpeedEl.textContent = speedRatio + "x" + (skillSlow.active ? " (SLOW)" : "");

    updateBackground(dt);
    updateParallaxClouds(dt, sp);
    updateSkills(dt);
    updateDino(dt);
    updateAndDrawSpeedLines(sp);

    S.dist += sp * dt;
    if (S.dist >= S.nextGap) {
        S.dist = 0;
        spawnNextObstacle();
    }

    updateObjs(dt);

    if (gameState === "PLAYING") {
        requestAnimationFrame(gameLoop);
    }
}

/* ================= SHARE SCORE ================= */
function shareToWhatsApp() {
    const score = Math.floor(S ? S.score : 0);
    const text = "🦖 Skor terbaikku di Dino Run: " + score + "m! Dengan karakter " + activeChar.emoji + " " + activeChar.name + ". Bisakah kamu mengalahkannya? 🎮";
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
}

function shareToTwitter() {
    const score = Math.floor(S ? S.score : 0);
    const text = "🦖 Skor terbaikku di Dino Run: " + score + "m! Dengan karakter " + activeChar.emoji + " " + activeChar.name + ". Bisakah kamu mengalahkannya? 🎮";
    window.open("https://twitter.com/intent/tweet?text=" + encodeURIComponent(text), "_blank");
}

/* ================= NAVIGASI & STATE TRANSITIONS ================= */
function hideAllModals() {
    mainMenuEl.style.display = "none";
    characterModalEl.style.display = "none";
    guideModalEl.style.display = "none";
    pauseModalEl.style.display = "none";
    gameOverEl.style.display = "none";
    if (shopModalEl) shopModalEl.style.display = "none";
    if (achievementModalEl) achievementModalEl.style.display = "none";
    if (leaderboardModalEl) leaderboardModalEl.style.display = "none";
    if (upgradeModalEl) upgradeModalEl.style.display = "none";
    if (giftModalEl) giftModalEl.style.display = "none";
    if (settingsModalEl) settingsModalEl.style.display = "none";
}

function openMainMenu() {
    gameState = "MENU";
    hideAllModals();
    mainMenuEl.style.display = "flex";

    skillsBar.style.display = "none";
    btnPause.style.display = "none";
    if (mobileControls) mobileControls.style.display = "none";

    stopBGM();
    resetState();
    clearAllObjs();
    dinoElement.classList.add("idle");
    dinoElement.classList.remove("freeze");
    syncGroundOffset();

    menuHighScoreEl.textContent = highScore;
    hudHighScoreEl.textContent = highScore + " m";
    updateWalletDisplays();
    updateGiftButtonUI();

    // Daily challenge
    const ch = getDailyChallenge();
    const isComplete = isDailyChallengeCompleted();
    if (dailyChallengeDesc) dailyChallengeDesc.textContent = ch.desc + " (Hadiah: +" + ch.reward + " 💰)";
    if (dailyChallengeProgress) dailyChallengeProgress.textContent = isComplete ? "✅ SELESAI!" : "⏳ Belum selesai";
}

function openCharacterModal() {
    renderCharacterGrid();
    characterModalEl.style.display = "flex";
}
function closeCharacterModal() { characterModalEl.style.display = "none"; }

function openGuideModal() { guideModalEl.style.display = "flex"; }
function closeGuideModal() { guideModalEl.style.display = "none"; }

function openShopModal() {
    updateWalletDisplays();
    renderShopGrid();
    if (shopModalEl) shopModalEl.style.display = "flex";
}
function closeShopModal() { if (shopModalEl) shopModalEl.style.display = "none"; }

function openUpgradeModal() {
    updateWalletDisplays();
    renderUpgradeGrid();
    if (upgradeModalEl) upgradeModalEl.style.display = "flex";
}
function closeUpgradeModal() { if (upgradeModalEl) upgradeModalEl.style.display = "none"; }

function openGiftModal() {
    if (giftModalEl) giftModalEl.style.display = "flex";
    if (isGiftAvailable()) {
        giftResultTitle.textContent = "Ketuk untuk Buka! ✨";
        giftResultDesc.textContent = "Buka kotak misteri setiap hari untuk mendapatkan koin gratis!";
        btnClaimGift.style.display = "block";
    } else {
        giftResultTitle.textContent = "Sudah Diklaim Hari Ini! 🎉";
        giftResultDesc.textContent = "Kamu sudah mengambil hadiah harian. Silakan kembali besok untuk hadiah berikutnya!";
        btnClaimGift.style.display = "none";
    }
}
function closeGiftModal() { if (giftModalEl) giftModalEl.style.display = "none"; }

function claimDailyGift() {
    if (!isGiftAvailable()) return;
    const rewardCoins = rand(150, 320) | 0;
    addToWallet(rewardCoins);
    setLastGiftTime(Date.now());
    playSynthRecharge();
    giftResultTitle.textContent = "🎉 +" + rewardCoins + " KOIN DIDAPATKAN!";
    giftResultDesc.textContent = "Koin langsung dimasukkan ke dompetmu. Gunakan untuk belanja atau upgrade kemampuan!";
    btnClaimGift.style.display = "none";
    updateWalletDisplays();
    updateGiftButtonUI();
    banner("🎁 HADIAH HARIAN: +" + rewardCoins + " KOIN!");
}

function openSettingsModal() {
    if (!settingsModalEl) return;
    settingsModalEl.style.display = "flex";
    if (settingSfx) settingSfx.checked = gameSettings.sfx;
    if (settingBgm) settingBgm.checked = gameSettings.bgm;
    if (settingSpeedlines) settingSpeedlines.checked = gameSettings.speedLines;
    if (settingParallax) settingParallax.checked = gameSettings.parallax;
}

function saveSettingsFromUI() {
    if (settingSfx) gameSettings.sfx = settingSfx.checked;
    if (settingBgm) gameSettings.bgm = settingBgm.checked;
    if (settingSpeedlines) gameSettings.speedLines = settingSpeedlines.checked;
    if (settingParallax) gameSettings.parallax = settingParallax.checked;
    saveGameSettings(gameSettings);
    if (!gameSettings.bgm) stopBGM();
    else if (gameState === "PLAYING" && S) startBGM(S.bgKey || 0);
    if (!gameSettings.parallax && parallaxCloudsEl) parallaxCloudsEl.style.display = "none";
    if (settingsModalEl) settingsModalEl.style.display = "none";
}
function closeSettingsModal() { saveSettingsFromUI(); }

function openAchievementModal() {
    renderAchievementGrid();
    if (achievementModalEl) achievementModalEl.style.display = "flex";
}
function closeAchievementModal() { if (achievementModalEl) achievementModalEl.style.display = "none"; }

function openLeaderboardModal() {
    renderLeaderboard();
    if (leaderboardModalEl) leaderboardModalEl.style.display = "flex";
}
function closeLeaderboardModal() { if (leaderboardModalEl) leaderboardModalEl.style.display = "none"; }

function pauseGame() {
    if (gameState !== "PLAYING") return;
    gameState = "PAUSED";
    pauseModalEl.style.display = "flex";
    stopBGM();
}

function resumeGame() {
    if (gameState !== "PAUSED") return;
    pauseModalEl.style.display = "none";
    gameState = "PLAYING";
    lastTime = performance.now();
    if (S && S.bgKey !== null) startBGM(S.bgKey);
    requestAnimationFrame(gameLoop);
}

function startGame() {
    getAudioContext();
    hideAllModals();

    skillsBar.style.display = "flex";
    btnPause.style.display = "flex";

    // Show mobile controls on touch devices
    if ('ontouchstart' in window && mobileControls) {
        mobileControls.style.display = "flex";
    }

    canRestart = false;
    resetState();
    clearAllObjs();

    dinoElement.classList.remove("idle", "freeze");
    syncGroundOffset();

    scoreEl.textContent = "0";
    coinEl.textContent = "0";

    // Random background saat mulai game
    const randomBiome = Math.floor(Math.random() * BIOMES.length);
    S.level = randomBiome;
    S.bgKey = null; // Force update background
    levelEl.textContent = (randomBiome + 1) + " (" + BIOMES[randomBiome].name.split(" ")[0] + ")";
    hudSpeedEl.textContent = "1.0x";

    updateBackground(0);

    gameState = "PLAYING";
    lastTime = performance.now();
    startBGM(randomBiome);
    requestAnimationFrame(gameLoop);
}

function restartGame() {
    if (!canRestart && gameState === "GAMEOVER") return;
    pauseModalEl.style.display = "none";
    gameOverEl.style.display = "none";
    startGame();
}

/* ================= GAME OVER ================= */
function triggerGameOver() {
    gameState = "GAMEOVER";
    canRestart = false;
    stopBGM();
    resetCombo();
    if (airWarningIndicator) airWarningIndicator.style.display = "none";

    dinoElement.classList.remove("idle");
    dinoElement.classList.add("freeze");
    triggerShake();
    showExplosion(DINO_X, S.y);

    playAudio(audio_explosion);
    let losePlayed = false;
    const playLose = () => { if (!losePlayed) { losePlayed = true; playAudio(audio_lose); } };
    audio_explosion.onended = playLose;
    setTimeout(playLose, 450);

    const finalScore = Math.floor(S.score);
    const totalScore = finalScore + (S.coins * 50);

    let isNewRecord = false;
    if (finalScore > highScore) {
        highScore = finalScore;
        setStoredHighScore(highScore);
        isNewRecord = true;
    }

    // Update persistent stats
    const stats = getGameStats();
    stats.totalGames++;
    stats.totalCoins += S.coins;
    stats.totalSmash += smashCount;
    if (maxCombo > stats.maxCombo) stats.maxCombo = maxCombo;
    if (finalScore > stats.maxScore) stats.maxScore = finalScore;
    saveGameStats(stats);

    // Add coins to wallet
    addToWallet(S.coins);

    // Add to leaderboard
    addToLeaderboard(finalScore, S.coins, activeChar.emoji + " " + activeChar.name);

    // Check daily challenge
    const ch = getDailyChallenge();
    if (!isDailyChallengeCompleted()) {
        let progress = 0;
        if (ch.type === "score") progress = finalScore;
        else if (ch.type === "coins") progress = S.coins;
        else if (ch.type === "smash") progress = smashCount;
        else if (ch.type === "combo") progress = maxCombo;
        if (progress >= ch.target) completeDailyChallenge();
    }

    // Check achievements
    checkAchievements({
        score: finalScore, coins: S.coins, maxCombo: maxCombo,
        biomesVisited: biomesVisitedSet.size, skillsUsed: skillsUsed
    });

    // Update UI
    finalCharNameEl.textContent = activeChar.emoji + " " + activeChar.name;
    finalScoreEl.textContent = finalScore;
    finalCoinsEl.textContent = S.coins;
    if (finalComboMaxEl) finalComboMaxEl.textContent = maxCombo;
    finalTotalEl.textContent = totalScore;
    finalHighScoreEl.textContent = highScore;
    hudHighScoreEl.textContent = highScore + " m";
    menuHighScoreEl.textContent = highScore;

    newRecordBadge.style.display = isNewRecord ? "inline-block" : "none";

    if (mobileControls) mobileControls.style.display = "none";

    setTimeout(() => {
        gameOverEl.style.display = "flex";
        canRestart = true;
    }, 450);
}

/* ================= EVENT LISTENERS ================= */
// Menu Utama
btnMenuPlay.addEventListener("click", e => { e.stopPropagation(); startGame(); });
btnMenuChar.addEventListener("click", e => { e.stopPropagation(); openCharacterModal(); });
menuBtnQuickChar.addEventListener("click", e => { e.stopPropagation(); openCharacterModal(); });
btnMenuGuide.addEventListener("click", e => { e.stopPropagation(); openGuideModal(); });
if (btnMenuShop) btnMenuShop.addEventListener("click", e => { e.stopPropagation(); openShopModal(); });
if (btnMenuAchievement) btnMenuAchievement.addEventListener("click", e => { e.stopPropagation(); openAchievementModal(); });
if (btnMenuLeaderboard) btnMenuLeaderboard.addEventListener("click", e => { e.stopPropagation(); openLeaderboardModal(); });

// Modal Karakter
btnCloseChar.addEventListener("click", e => { e.stopPropagation(); closeCharacterModal(); });
btnCharConfirm.addEventListener("click", e => { e.stopPropagation(); closeCharacterModal(); });

// Modal Panduan
btnCloseGuide.addEventListener("click", e => { e.stopPropagation(); closeGuideModal(); });
btnGuidePlay.addEventListener("click", e => { e.stopPropagation(); closeGuideModal(); startGame(); });

// Modal Shop
if (btnCloseShop) btnCloseShop.addEventListener("click", e => { e.stopPropagation(); closeShopModal(); });
if (btnShopBack) btnShopBack.addEventListener("click", e => { e.stopPropagation(); closeShopModal(); });

// Modal Achievement
if (btnCloseAchievement) btnCloseAchievement.addEventListener("click", e => { e.stopPropagation(); closeAchievementModal(); });
if (btnAchievementBack) btnAchievementBack.addEventListener("click", e => { e.stopPropagation(); closeAchievementModal(); });

// Modal Leaderboard
if (btnCloseLeaderboard) btnCloseLeaderboard.addEventListener("click", e => { e.stopPropagation(); closeLeaderboardModal(); });
if (btnLeaderboardBack) btnLeaderboardBack.addEventListener("click", e => { e.stopPropagation(); closeLeaderboardModal(); });
if (tabLbLocal) {
    tabLbLocal.addEventListener("click", e => {
        e.stopPropagation();
        currentLbTab = "local";
        tabLbLocal.classList.add("active");
        if (tabLbGlobal) tabLbGlobal.classList.remove("active");
        renderLeaderboard();
    });
}
if (tabLbGlobal) {
    tabLbGlobal.addEventListener("click", e => {
        e.stopPropagation();
        currentLbTab = "global";
        tabLbGlobal.classList.add("active");
        if (tabLbLocal) tabLbLocal.classList.remove("active");
        renderLeaderboard();
    });
}

// Modal Upgrades
if (btnMenuUpgrades) btnMenuUpgrades.addEventListener("click", e => { e.stopPropagation(); openUpgradeModal(); });
if (btnCloseUpgrade) btnCloseUpgrade.addEventListener("click", e => { e.stopPropagation(); closeUpgradeModal(); });
if (btnUpgradeBack) btnUpgradeBack.addEventListener("click", e => { e.stopPropagation(); closeUpgradeModal(); });

// Modal Mystery Gift
if (btnDailyGift) btnDailyGift.addEventListener("click", e => { e.stopPropagation(); openGiftModal(); });
if (btnClaimGift) btnClaimGift.addEventListener("click", e => { e.stopPropagation(); claimDailyGift(); });
if (btnCloseGift) btnCloseGift.addEventListener("click", e => { e.stopPropagation(); closeGiftModal(); });

// Modal Settings
if (btnMenuSettings) btnMenuSettings.addEventListener("click", e => { e.stopPropagation(); openSettingsModal(); });
if (btnSettingsToggle) btnSettingsToggle.addEventListener("click", e => { e.stopPropagation(); openSettingsModal(); });
if (btnCloseSettings) btnCloseSettings.addEventListener("click", e => { e.stopPropagation(); closeSettingsModal(); });
if (btnSettingsBack) btnSettingsBack.addEventListener("click", e => { e.stopPropagation(); closeSettingsModal(); });
if (settingSfx) settingSfx.addEventListener("change", saveSettingsFromUI);
if (settingBgm) settingBgm.addEventListener("change", saveSettingsFromUI);
if (settingSpeedlines) settingSpeedlines.addEventListener("change", saveSettingsFromUI);
if (settingParallax) settingParallax.addEventListener("change", saveSettingsFromUI);

// Modal Pause
btnPause.addEventListener("click", e => {
    e.stopPropagation();
    if (gameState === "PLAYING") pauseGame();
    else if (gameState === "PAUSED") resumeGame();
});
btnPauseResume.addEventListener("click", e => { e.stopPropagation(); resumeGame(); });
btnPauseRestart.addEventListener("click", e => { e.stopPropagation(); restartGame(); });
btnPauseMenu.addEventListener("click", e => { e.stopPropagation(); openMainMenu(); });

// Modal Game Over
retryBtn.addEventListener("click", e => { e.stopPropagation(); restartGame(); });
gameoverMenuBtn.addEventListener("click", e => { e.stopPropagation(); openMainMenu(); });

// Share Buttons
if (btnShareWa) btnShareWa.addEventListener("click", e => { e.stopPropagation(); shareToWhatsApp(); });
if (btnShareTw) btnShareTw.addEventListener("click", e => { e.stopPropagation(); shareToTwitter(); });

// Audio Toggle
btnSoundToggle.addEventListener("click", e => { e.stopPropagation(); toggleSound(); });

// Skill Buttons
skillShieldBtn.addEventListener("click", e => { e.stopPropagation(); getAudioContext(); activateShieldSkill(); });
skillSlowBtn.addEventListener("click", e => { e.stopPropagation(); getAudioContext(); activateSlowSkill(); });

// Board Click / Tap untuk Lompat
board.addEventListener("pointerdown", e => {
    getAudioContext();
    if (e.target.closest("button") || e.target.closest(".modal-card") || e.target.closest(".menu-card") || e.target.closest("#skills-bar") || e.target.closest("#mobile-controls")) return;
    jump();
});

// Kontrol Keyboard
window.addEventListener("keydown", e => {
    getAudioContext();
    if (e.code === "Escape" || e.code === "KeyP") {
        if (gameState === "PLAYING") pauseGame();
        else if (gameState === "PAUSED") resumeGame();
        return;
    }
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        jump();
    }
    else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        startDuck();
    }
    else if (e.code === "Digit1" || e.code === "KeyQ") {
        activateShieldSkill();
    }
    else if (e.code === "Digit2" || e.code === "KeyE") {
        activateSlowSkill();
    }
});

window.addEventListener("keyup", e => {
    if (e.code === "ArrowDown" || e.code === "KeyS") {
        stopDuck();
    }
});

// Mobile Duck Button
if (btnMobileDuck) {
    btnMobileDuck.addEventListener("touchstart", e => { e.preventDefault(); startDuck(); });
    btnMobileDuck.addEventListener("touchend", e => { e.preventDefault(); stopDuck(); });
    btnMobileDuck.addEventListener("mousedown", e => { e.preventDefault(); startDuck(); });
    btnMobileDuck.addEventListener("mouseup", e => { e.preventDefault(); stopDuck(); });
}

// Mobile Swipe Detection
let touchStartY = 0;
board.addEventListener("touchstart", e => {
    touchStartY = e.touches[0].clientY;
}, { passive: true });

board.addEventListener("touchend", e => {
    if (e.target.closest("button") || e.target.closest(".modal-card") || e.target.closest(".menu-card")) return;
    const dy = touchStartY - e.changedTouches[0].clientY;
    if (dy > 50) {
        // Swipe up = jump (already handled by pointerdown, but this is a backup)
    } else if (dy < -50) {
        // Swipe down = duck briefly
        startDuck();
        setTimeout(stopDuck, 400);
    }
}, { passive: true });

// Auto-pause when tab hidden
document.addEventListener("visibilitychange", () => {
    if (document.hidden && gameState === "PLAYING") {
        pauseGame();
    }
});

/* ================= INISIALISASI AWAL ================= */
applyCharacterSkin(activeChar);
initParallaxClouds();
openMainMenu();
updateBackground(0);
