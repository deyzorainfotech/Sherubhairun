const STORAGE_KEY = 'sheru_bhai_run_save_v1';

const SHERU_LINES = [
  'ABEY LOMDI, RUK JA!',
  'YE CROWN MERE DADAJI KA HAI!',
  'SHERU BHAI SE PANGA NAHI!',
  'PAISE KI KAMI NAHI, PAR CROWN EK HI HAI!',
  'AREY BHAI, RASTA TOH DE!',
  'AAJ TOH TU GAYA, LOMDI!',
];

const FOX_LINES = [
  'PAKAD KE DIKHA!',
  'KYA HUA SHERU BHAI?',
  'ABHI TOH PARTY SHURU HUI HAI!',
  'CROWN AB MERA HAI!',
  'THAK GAYE KYA KING SAHAB?',
];

const GAMEOVER_LOW = [
  'AREY SHERU BHAI, ITNI JALDI THAK GAYE?',
  'BHAI, CROWN CHHODO, PEHLE BHAGNA SEEKHO!',
];

const GAMEOVER_MID = [
  'LOMDI ABHI BHI AAGE HAI!',
  'ACCHA THA BHAI, PAR THODA AUR JOR LAGA!',
];

const GAMEOVER_HIGH = [
  'WAH SHERU BHAI! LOMDI KE PASEENE CHHOOT GAYE!',
  'KYA BAAT HAI! SHERU BHAI NE TOH RECORD TOD DIYA!',
];

const SOUND_ON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
const SOUND_OFF_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;

export function loadSaveData() {
  const defaults = {
    bestScore: 0,
    totalCoins: 0,
    settings: {
      music: true,
      sfx: true,
      touchControls: 'ontouchstart' in window || window.innerWidth <= 768,
      quality: 'medium',
    },
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      bestScore: Number(parsed.bestScore) || 0,
      totalCoins: Number(parsed.totalCoins) || 0,
      settings: {
        music: parsed.settings?.music !== false,
        sfx: parsed.settings?.sfx !== false,
        touchControls: Boolean(parsed.settings?.touchControls),
        quality: ['low', 'medium', 'high'].includes(parsed.settings?.quality)
          ? parsed.settings.quality
          : 'medium',
      },
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/storage errors in private contexts
  }
}

export class GameUI {
  constructor(handlers) {
    this.handlers = handlers;
    this.el = {
      hud: document.getElementById('hud'),
      hudScore: document.getElementById('hud-score'),
      hudBest: document.getElementById('hud-best'),
      hudCoinsNum: document.getElementById('hud-coins-num'),
      hudDistance: document.getElementById('hud-distance'),
      powerupBar: document.getElementById('powerup-bar'),

      menu: document.getElementById('screen-menu'),
      menuBest: document.getElementById('menu-best'),
      menuCoins: document.getElementById('menu-coins'),
      btnMenuSound: document.getElementById('btn-menu-sound'),
      btnMenuSettings: document.getElementById('btn-menu-settings'),
      btnOpenSettings: document.getElementById('btn-open-settings'),
      btnPlay: document.getElementById('btn-play'),
      btnHowto: document.getElementById('btn-howto'),

      howto: document.getElementById('screen-howto'),
      btnHowtoClose: document.getElementById('btn-howto-close'),

      settings: document.getElementById('screen-settings'),
      btnSettingsClose: document.getElementById('btn-settings-close'),
      toggleMusic: document.getElementById('toggle-music'),
      toggleSfx: document.getElementById('toggle-sfx'),
      toggleTouch: document.getElementById('toggle-touch'),
      qualitySegment: document.getElementById('quality-segment'),

      pause: document.getElementById('screen-pause'),
      btnPause: document.getElementById('btn-pause'),
      btnResume: document.getElementById('btn-resume'),
      btnPauseRestart: document.getElementById('btn-pause-restart'),
      btnPauseSound: document.getElementById('btn-pause-sound'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),

      gameover: document.getElementById('screen-gameover'),
      newRecordBanner: document.getElementById('new-record-banner'),
      gameoverDialogue: document.getElementById('gameover-dialogue'),
      goScore: document.getElementById('go-score'),
      goBest: document.getElementById('go-best'),
      goDistance: document.getElementById('go-distance'),
      goCoins: document.getElementById('go-coins'),
      btnPlayAgain: document.getElementById('btn-play-again'),
      btnGoMenu: document.getElementById('btn-go-menu'),

      bubbleSheru: document.getElementById('bubble-sheru'),
      bubbleSheruText: document.getElementById('bubble-sheru-text'),
      bubbleFox: document.getElementById('bubble-fox'),
      bubbleFoxText: document.getElementById('bubble-fox-text'),
      toast: document.getElementById('toast-banner'),

      touchControls: document.getElementById('touch-controls'),
      tcLeft: document.getElementById('tc-left'),
      tcRight: document.getElementById('tc-right'),
      tcUp: document.getElementById('tc-up'),
      tcDown: document.getElementById('tc-down'),

      fallbackBanner: document.getElementById('fallback-banner'),
      fallbackMessage: document.getElementById('fallback-message'),
      btnFallbackReload: document.getElementById('btn-fallback-reload'),
    };

    this.bubbleTimers = { sheru: null, fox: null, toast: null };
    this._hudCache = { score: -1, best: -1, coins: -1, dist: -1, puHtml: '' };
    this._bindEvents();
  }

  _bindEvents() {
    const h = this.handlers;
    this.el.btnPlay.addEventListener('click', () => h.onPlay());
    this.el.btnPlayAgain.addEventListener('click', () => h.onPlay());
    this.el.btnPause.addEventListener('click', () => h.onPauseToggle());
    this.el.btnResume.addEventListener('click', () => h.onResume());
    this.el.btnPauseRestart.addEventListener('click', () => h.onPlay());
    this.el.btnPauseMenu.addEventListener('click', () => h.onMenu());
    this.el.btnGoMenu.addEventListener('click', () => h.onMenu());

    this.el.btnMenuSound.addEventListener('click', () => h.onToggleMasterSound());
    this.el.btnPauseSound.addEventListener('click', () => h.onToggleMasterSound());

    this.el.btnHowto.addEventListener('click', () => {
      h.onClickSound();
      this.el.howto.classList.remove('hidden');
    });
    this.el.btnHowtoClose.addEventListener('click', () => {
      h.onClickSound();
      this.el.howto.classList.add('hidden');
    });

    const openSettings = () => {
      h.onClickSound();
      this.el.settings.classList.remove('hidden');
    };
    this.el.btnMenuSettings.addEventListener('click', openSettings);
    this.el.btnOpenSettings.addEventListener('click', openSettings);
    this.el.btnSettingsClose.addEventListener('click', () => {
      h.onClickSound();
      this.el.settings.classList.add('hidden');
    });

    // Click outside modal card closes How to Play & Settings cleanly
    this.el.howto.addEventListener('click', (e) => {
      if (e.target === this.el.howto) this.el.howto.classList.add('hidden');
    });
    this.el.settings.addEventListener('click', (e) => {
      if (e.target === this.el.settings) this.el.settings.classList.add('hidden');
    });

    this.el.toggleMusic.addEventListener('click', () => h.onToggleMusic());
    this.el.toggleSfx.addEventListener('click', () => h.onToggleSfx());
    this.el.toggleTouch.addEventListener('click', () => h.onToggleTouch());

    this.el.qualitySegment.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => h.onSetQuality(btn.dataset.quality));
    });

    // Touch button handlers (use pointerdown for crisp zero-latency response!)
    const bindAction = (btn, fn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
    };
    bindAction(this.el.tcLeft, () => h.onInput('left'));
    bindAction(this.el.tcRight, () => h.onInput('right'));
    bindAction(this.el.tcUp, () => h.onInput('up'));
    bindAction(this.el.tcDown, () => h.onInput('down'));

    this.el.btnFallbackReload.addEventListener('click', () => window.location.reload());
  }

  showFallback(message) {
    this.el.fallbackMessage.textContent = message;
    this.el.fallbackBanner.classList.remove('hidden');
  }

  syncSave(save) {
    this.el.menuBest.textContent = save.bestScore.toLocaleString();
    this.el.menuCoins.textContent = save.totalCoins.toLocaleString();
    this.el.hudBest.textContent = save.bestScore.toLocaleString();

    const s = save.settings;
    const anySound = s.music || s.sfx;
    this.el.btnMenuSound.innerHTML = anySound ? SOUND_ON_ICON : SOUND_OFF_ICON;
    this.el.btnPauseSound.textContent = `Sound: ${anySound ? 'On' : 'Off'}`;

    this.el.toggleMusic.setAttribute('aria-pressed', String(s.music));
    this.el.toggleMusic.textContent = s.music ? 'On' : 'Off';
    this.el.toggleSfx.setAttribute('aria-pressed', String(s.sfx));
    this.el.toggleSfx.textContent = s.sfx ? 'On' : 'Off';
    this.el.toggleTouch.setAttribute('aria-pressed', String(s.touchControls));
    this.el.toggleTouch.textContent = s.touchControls ? 'On' : 'Off';

    this.el.qualitySegment.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === s.quality);
    });
  }

  setScreen(state, touchEnabled) {
    this.el.menu.classList.toggle('hidden', state !== 'menu');
    this.el.hud.classList.toggle('hidden', state !== 'playing' && state !== 'paused');
    this.el.pause.classList.toggle('hidden', state !== 'paused');
    this.el.gameover.classList.toggle('hidden', state !== 'gameover');
    this.el.touchControls.classList.toggle('hidden', !(state === 'playing' && touchEnabled));

    if (state === 'menu' || state === 'gameover') {
      this.clearBubbles();
    }
  }

  updateHud({ score, best, coins, distance, activePowerups }) {
    const s = Math.floor(score);
    const b = Math.floor(best);
    const d = Math.floor(distance);
    const c = this._hudCache;

    if (s !== c.score) {
      c.score = s;
      this.el.hudScore.textContent = s.toLocaleString();
    }
    if (b !== c.best) {
      c.best = b;
      this.el.hudBest.textContent = b.toLocaleString();
    }
    if (coins !== c.coins) {
      c.coins = coins;
      this.el.hudCoinsNum.textContent = coins.toLocaleString();
    }
    if (d !== c.dist) {
      c.dist = d;
      this.el.hudDistance.textContent = `${d}m`;
    }

    // Render active power-up timers only when changed (no 60fps innerHTML churn!)
    const chips = [];
    if (activePowerups.shield) {
      chips.push(`<div class="pu-chip pu-shield"><svg class="pu-icon" viewBox="0 0 24 24" fill="#38bdf8" aria-hidden="true"><path d="M12 2L4 5v6.1C4 16.5 7.4 21.1 12 22c4.6-.9 8-5.5 8-10.9V5l-8-3z"/></svg><span>Shield</span><div class="pu-track"><div class="pu-fill" style="transform:scaleX(1)"></div></div></div>`);
    }
    if (activePowerups.magnet > 0) {
      const secs = Math.ceil(activePowerups.magnet);
      const pct = Math.min(1, secs / 10);
      chips.push(`<div class="pu-chip pu-magnet"><svg class="pu-icon" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 4v7a6 6 0 0 0 12 0V4"/><path d="M4 4h4M16 4h4"/></svg><span>Magnet ${secs}s</span><div class="pu-track"><div class="pu-fill" style="transform:scaleX(${pct.toFixed(2)})"></div></div></div>`);
    }
    if (activePowerups.boost > 0) {
      const secs = Math.ceil(activePowerups.boost);
      const pct = Math.min(1, secs / 6);
      chips.push(`<div class="pu-chip pu-boost"><svg class="pu-icon" viewBox="0 0 24 24" fill="#fbbf24" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg><span>Boost ${secs}s</span><div class="pu-track"><div class="pu-fill" style="transform:scaleX(${pct.toFixed(2)})"></div></div></div>`);
    }
    if (activePowerups.doubleCoins > 0) {
      const secs = Math.ceil(activePowerups.doubleCoins);
      const pct = Math.min(1, secs / 10);
      chips.push(`<div class="pu-chip pu-double"><svg class="pu-icon" viewBox="0 0 24 24" fill="#34d399" aria-hidden="true"><circle cx="9.5" cy="12" r="6"/><circle cx="15" cy="12" r="5" fill="#fde047"/></svg><span>2x Coins ${secs}s</span><div class="pu-track"><div class="pu-fill" style="transform:scaleX(${pct.toFixed(2)})"></div></div></div>`);
    }
    const html = chips.join('');
    if (html !== c.puHtml) {
      c.puHtml = html;
      this.el.powerupBar.innerHTML = html;
    }
  }

  showGameOver({ score, best, distance, coins, isNewRecord }) {
    this.el.goScore.textContent = Math.floor(score).toLocaleString();
    this.el.goBest.textContent = Math.floor(best).toLocaleString();
    this.el.goDistance.textContent = `${Math.floor(distance)}m`;
    this.el.goCoins.textContent = coins.toLocaleString();
    this.el.newRecordBanner.classList.toggle('hidden', !isNewRecord);

    let line;
    if (isNewRecord && score > 120) {
      line = 'KYA BAAT HAI! SHERU BHAI NE TOH RECORD TOD DIYA!';
    } else if (score < 220) {
      line = GAMEOVER_LOW[Math.floor(Math.random() * GAMEOVER_LOW.length)];
    } else if (score < 850) {
      line = GAMEOVER_MID[Math.floor(Math.random() * GAMEOVER_MID.length)];
    } else {
      line = GAMEOVER_HIGH[Math.floor(Math.random() * GAMEOVER_HIGH.length)];
    }
    this.el.gameoverDialogue.textContent = `"${line}"`;
  }

  saySheru(text, durationMs = 2600) {
    if (this.bubbleTimers.sheru) window.clearTimeout(this.bubbleTimers.sheru);
    this.el.bubbleSheruText.textContent = text;
    this.el.bubbleSheru.classList.remove('hidden');
    this.bubbleTimers.sheru = window.setTimeout(() => {
      this.el.bubbleSheru.classList.add('hidden');
    }, durationMs);
  }

  sayFox(text, durationMs = 2500) {
    if (this.bubbleTimers.fox) window.clearTimeout(this.bubbleTimers.fox);
    this.el.bubbleFoxText.textContent = text;
    this.el.bubbleFox.classList.remove('hidden');
    this.bubbleTimers.fox = window.setTimeout(() => {
      this.el.bubbleFox.classList.add('hidden');
    }, durationMs);
  }

  sayRandomSheru() {
    this.saySheru(SHERU_LINES[Math.floor(Math.random() * SHERU_LINES.length)]);
  }

  sayRandomFox() {
    this.sayFox(FOX_LINES[Math.floor(Math.random() * FOX_LINES.length)]);
  }

  showToast(text, durationMs = 1700) {
    if (this.bubbleTimers.toast) window.clearTimeout(this.bubbleTimers.toast);
    this.el.toast.textContent = text;
    this.el.toast.classList.remove('hidden');
    this.bubbleTimers.toast = window.setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, durationMs);
  }

  clearBubbles() {
    this.el.bubbleSheru.classList.add('hidden');
    this.el.bubbleFox.classList.add('hidden');
    this.el.toast.classList.add('hidden');
    Object.keys(this.bubbleTimers).forEach((k) => {
      if (this.bubbleTimers[k]) {
        window.clearTimeout(this.bubbleTimers[k]);
        this.bubbleTimers[k] = null;
      }
    });
  }
}
