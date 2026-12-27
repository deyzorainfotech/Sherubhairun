import { THREE, RoomEnvironment } from './three-vendor.js';
import { createTextureLibrary } from './textures.js';
import { SoundEngine } from './audio.js';
import { SheruBhai, LomdiFox } from './player.js';
import { WorldEnvironment, LANE_WIDTH } from './environment.js';
import { ObstacleManager } from './obstacles.js';
import { CollectibleManager } from './collectibles.js';
import { GameUI, loadSaveData, persistSaveData } from './ui.js';

// Detect software WebGL strictly from renderer string to pace frames cleanly
const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

// Pre-allocated math helpers (zero GC inside render loop)
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();

class SheruBhaiGame {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.save = loadSaveData();
    this.sound = new SoundEngine();
    this.sound.setMusicEnabled(this.save.settings.music);
    this.sound.setSfxEnabled(this.save.settings.sfx);

    this.state = 'menu'; // menu | playing | paused | gameover
    this.frameId = 0;
    this.lastTime = 0;
    this.menuTime = 0;
    this.contextLost = false;

    // Player physics & run stats
    this.lane = 0; // -1 | 0 | 1
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.puddleSlowTimer = 0;
    this.baseSpeed = 17.5;
    this.speed = 17.5;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.bestAtRunStart = this.save.bestScore;
    this.footstepTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.bankTarget = 0;

    // Active power-ups
    this.powerups = {
      magnet: 0,
      shield: false,
      boost: 0,
      doubleCoins: 0,
    };

    // Fox teasing cycle
    this.foxZ = -12;
    this.foxX = 2.6;
    this.foxPhase = 'visible'; // visible | away
    this.foxTimer = 0;
    this.foxLane = 1;
    this.dialogueTimer = 7.5;
    this.introFoxTimer = null;
    this.speedLinesEl = document.getElementById('speed-lines');

    // Touch swipe tracking
    this.touchStart = null;

    // Initialize UI
    this.ui = new GameUI({
      onPlay: () => this.startRun(),
      onPauseToggle: () => this.togglePause(),
      onResume: () => this.resumeRun(),
      onMenu: () => this.goToMenu(),
      onToggleMasterSound: () => this.toggleMasterSound(),
      onToggleMusic: () => this.toggleMusic(),
      onToggleSfx: () => this.toggleSfx(),
      onToggleTouch: () => this.toggleTouch(),
      onSetQuality: (q) => this.setQuality(q),
      onClickSound: () => this.sound.playClick(),
      onInput: (action) => this.handleAction(action),
    });
    this.ui.syncSave(this.save);

    if (!this._initThree()) return;

    this._bindGlobalEvents();
    this.ui.setScreen('menu', this.save.settings.touchControls);
    this._setupMenuShowcase();
    this._startLoop();
  }

  _initThree() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.ui.showFallback('WebGL could not initialize on this device. Please try a modern browser with graphics enabled.');
      return false;
    }

    this.renderer = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this._applyQualitySettings();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    this.container.appendChild(renderer.domElement);

    // Context loss safety
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      if (this.state === 'playing') this.pauseRun();
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    // Scene, camera, horizon-matched fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ad8ff);
    this.scene.fog = new THREE.Fog(0xcbeaff, 48, 210);

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.2, 420);
    this.camera.position.set(0, 3.2, 8.2);

    // Procedural RoomEnvironment studio reflections so gold chain, crown & coins sparkle!
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Balanced warm/cool outdoor mountain daylight rig
    this.hemiLight = new THREE.HemisphereLight(0x9bd7ff, 0x5c8a3d, 0.92);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 1.55);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = !isSoftwareGl && this.save.settings.quality !== 'low';
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool subtle rim light from behind mountains for crisp cartoon silhouettes
    this.rimLight = new THREE.DirectionalLight(0xc2e9ff, 0.55);
    this.rimLight.position.set(-18, 12, -26);
    this.scene.add(this.rimLight);

    // Procedural textures & modular world systems
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    this.textures = createTextureLibrary(maxAniso);
    this.env = new WorldEnvironment(this.scene, this.textures);
    this.sheru = new SheruBhai(this.textures);
    this.scene.add(this.sheru.root);

    this.fox = new LomdiFox(this.textures);
    this.scene.add(this.fox.root);

    this.obstacles = new ObstacleManager(this.scene, this.textures);
    this.collectibles = new CollectibleManager(this.scene, this.textures);
    this.obstacles.onSpawnHints = (hints) => this.collectibles.spawnFromHints(hints);

    if (!isSoftwareGl) {
      renderer.compile(this.scene, this.camera);
    }

    return true;
  }

  _applyQualitySettings() {
    if (!this.renderer) return;
    const q = this.save.settings.quality;
    const maxDpr = isSoftwareGl ? 1 : q === 'low' ? 1 : q === 'medium' ? 1.5 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(maxDpr);
    const enableShadows = !isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    if (this.sunLight) {
      this.sunLight.castShadow = enableShadows;
      const size = q === 'high' ? 2048 : 1024;
      if (this.sunLight.shadow.mapSize.width !== size) {
        this.sunLight.shadow.mapSize.width = size;
        this.sunLight.shadow.mapSize.height = size;
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
    }
  }

  _bindGlobalEvents() {
    window.addEventListener('resize', () => this._onResize());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k)) {
        e.preventDefault();
      }
      if (k === 'Escape' || k === 'KeyP') {
        if (k === 'Escape') {
          if (!this.ui.el.howto.classList.contains('hidden')) {
            this.ui.el.howto.classList.add('hidden');
            return;
          }
          if (!this.ui.el.settings.classList.contains('hidden')) {
            this.ui.el.settings.classList.add('hidden');
            return;
          }
        }
        if (this.state === 'playing' || this.state === 'paused') {
          this.togglePause();
        }
        return;
      }
      if (this.state === 'menu' && (k === 'Enter' || k === 'Space')) {
        this.startRun();
        return;
      }
      if (this.state === 'gameover' && (k === 'Enter' || k === 'Space')) {
        this.startRun();
        return;
      }
      if (this.state !== 'playing') return;

      if (k === 'ArrowLeft' || k === 'KeyA') this.handleAction('left');
      else if (k === 'ArrowRight' || k === 'KeyD') this.handleAction('right');
      else if (k === 'ArrowUp' || k === 'KeyW' || k === 'Space') this.handleAction('up');
      else if (k === 'ArrowDown' || k === 'KeyS') this.handleAction('down');
    });

    // Swipe controls on canvas viewport
    this.container.addEventListener('touchstart', (e) => {
      if (this.state !== 'playing' || e.touches.length === 0) return;
      const t = e.touches[0];
      this.touchStart = { x: t.clientX, y: t.clientY, time: performance.now() };
    }, { passive: true });

    this.container.addEventListener('touchend', (e) => {
      if (!this.touchStart || this.state !== 'playing' || e.changedTouches.length === 0) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - this.touchStart.x;
      const dy = t.clientY - this.touchStart.y;
      const dt = performance.now() - this.touchStart.time;
      this.touchStart = null;

      if (dt > 550) return;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (Math.max(absX, absY) < 28) return;

      if (absX > absY) {
        this.handleAction(dx > 0 ? 'right' : 'left');
      } else {
        this.handleAction(dy < 0 ? 'up' : 'down');
      }
    }, { passive: true });

    // Pause cleanly if player switches tabs
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') {
        this.pauseRun();
      }
    });
  }

  _onResize() {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _setupMenuShowcase() {
    this.env.reset();
    this.obstacles.reset();
    this.collectibles.reset();

    // Place Sheru heroically facing the camera so his sunglasses & gold chain shine!
    this.sheru.root.position.set(-0.55, 0, 0);
    this.sheru.root.rotation.set(0, 0.2, 0);
    this.sheru.root.visible = true;
    this.sheru.setState('idle');
    this.sheru.updatePowerupVfx({ shield: false, magnet: 0, boost: 0, doubleCoins: 0 }, 0);

    // Place mischievous Lomdi behind & to the right showing off the stolen golden crown!
    this.fox.root.position.set(1.85, 0, -4.6);
    this.fox.root.rotation.set(0, -0.32, 0);
    this.fox.root.visible = true;

    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 2.35, 6.2);
    this.camera.lookAt(0.15, 1.55, -1.2);
  }

  startRun() {
    this.sound.unlock();
    this.sound.playClick();
    this.sound.startMusic();

    this.state = 'playing';
    this.lane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.puddleSlowTimer = 0;
    this.baseSpeed = 17.5;
    this.speed = 17.5;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.bestAtRunStart = this.save.bestScore;
    this.shakeTimer = 0;
    this.bankTarget = 0;

    this.powerups = {
      magnet: 0,
      shield: false,
      boost: 0,
      doubleCoins: 0,
    };

    // Reset world entities
    this.env.reset();
    this.obstacles.reset();
    this.collectibles.reset();

    // Orient Sheru running down -Z
    this.sheru.root.position.set(0, 0, 0);
    this.sheru.root.rotation.set(0, Math.PI, 0);
    this.sheru.root.visible = true;
    this.sheru.setState('run');
    this.sheru.updatePowerupVfx(this.powerups, 0);

    // Lomdi starts ahead teasing Sheru!
    this.foxLane = 0;
    this.foxX = 0;
    this.foxZ = -13.5;
    this.foxPhase = 'visible';
    this.foxTimer = 5.2;
    this.fox.root.position.set(0, 0, this.foxZ);
    this.fox.root.rotation.set(0, Math.PI, 0);
    this.fox.root.visible = true;

    this.dialogueTimer = 7.5;

    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();

    this.ui.clearBubbles();
    this.ui.setScreen('playing', this.save.settings.touchControls);
    if (this.speedLinesEl) this.speedLinesEl.classList.add('hidden');
    if (this.introFoxTimer) window.clearTimeout(this.introFoxTimer);

    // Story chase kickoff dialogues!
    this.ui.saySheru('ABEY OYE LOMDI! MERA CROWN LEKE KAHAN BHAAG RAHA HAI?', 2900);
    this.introFoxTimer = window.setTimeout(() => {
      this.introFoxTimer = null;
      if (this.state === 'playing') {
        this.sound.playFoxLaugh();
        this.ui.sayFox('PAKAD SAKTA HAI TO PAKAD LE, SHERU!', 2600);
      }
    }, 1700);
  }

  togglePause() {
    this.sound.playClick();
    if (this.state === 'playing') this.pauseRun();
    else if (this.state === 'paused') this.resumeRun();
  }

  pauseRun() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.ui.setScreen('paused', this.save.settings.touchControls);
  }

  resumeRun() {
    if (this.state !== 'paused') return;
    this.sound.playClick();
    this.state = 'playing';
    this.lastTime = performance.now();
    this.ui.setScreen('playing', this.save.settings.touchControls);
  }

  goToMenu() {
    if (this.introFoxTimer) {
      window.clearTimeout(this.introFoxTimer);
      this.introFoxTimer = null;
    }
    if (this.speedLinesEl) this.speedLinesEl.classList.add('hidden');
    this.sound.playClick();
    this.sound.stopMusic();
    this.state = 'menu';
    this.ui.syncSave(this.save);
    this.ui.setScreen('menu', this.save.settings.touchControls);
    this._setupMenuShowcase();
  }

  toggleMasterSound() {
    const anyOn = this.save.settings.music || this.save.settings.sfx;
    this.save.settings.music = !anyOn;
    this.save.settings.sfx = !anyOn;
    this.sound.setMusicEnabled(this.save.settings.music);
    this.sound.setSfxEnabled(this.save.settings.sfx);
    if (!anyOn) this.sound.playClick();
    persistSaveData(this.save);
    this.ui.syncSave(this.save);
  }

  toggleMusic() {
    this.save.settings.music = !this.save.settings.music;
    this.sound.setMusicEnabled(this.save.settings.music);
    this.sound.playClick();
    persistSaveData(this.save);
    this.ui.syncSave(this.save);
  }

  toggleSfx() {
    this.save.settings.sfx = !this.save.settings.sfx;
    this.sound.setSfxEnabled(this.save.settings.sfx);
    if (this.save.settings.sfx) this.sound.playClick();
    persistSaveData(this.save);
    this.ui.syncSave(this.save);
  }

  toggleTouch() {
    this.save.settings.touchControls = !this.save.settings.touchControls;
    this.sound.playClick();
    persistSaveData(this.save);
    this.ui.syncSave(this.save);
    if (this.state === 'playing') {
      this.ui.setScreen('playing', this.save.settings.touchControls);
    }
  }

  setQuality(q) {
    if (!['low', 'medium', 'high'].includes(q)) return;
    this.save.settings.quality = q;
    this.sound.playClick();
    this._applyQualitySettings();
    persistSaveData(this.save);
    this.ui.syncSave(this.save);
  }

  handleAction(action) {
    if (this.state !== 'playing') return;
    this.sound.unlock();

    if (action === 'left' && this.lane > -1) {
      this.lane--;
      this.bankTarget = 0.35;
      this.sound.playLane();
    } else if (action === 'right' && this.lane < 1) {
      this.lane++;
      this.bankTarget = -0.35;
      this.sound.playLane();
    } else if (action === 'up') {
      if (this.isGrounded) {
        this.velY = 15.8;
        this.isGrounded = false;
        this.slideTimer = 0;
        this.sheru.setState('jump');
        this.sound.playJump();
      }
    } else if (action === 'down') {
      if (!this.isGrounded) {
        // Fast-drop straight into a crisp slide!
        this.velY = -24;
      }
      this.slideTimer = 0.68;
      this.sheru.setState('slide');
      this.sound.playSlide();
    }
  }

  _triggerPowerup(type) {
    this.sound.playPowerup();
    this.sheru.triggerPowerupFlash();

    if (type === 'magnet') {
      this.powerups.magnet = 10;
      this.ui.showToast('Coin Magnet!');
      this.ui.saySheru('SAB GOLD MERE PAAS AAO!', 1900);
    } else if (type === 'shield') {
      this.powerups.shield = true;
      this.ui.showToast('Shield Ready!');
      this.ui.saySheru('AB KUCH NAHI HOGA!', 1900);
    } else if (type === 'boost') {
      this.powerups.boost = 6;
      this.ui.showToast('Speed Boost!');
      this.ui.saySheru('BULLET MODE ON!', 1900);
    } else if (type === 'double') {
      this.powerups.doubleCoins = 10;
      this.ui.showToast('2x Coins!');
      this.ui.saySheru('PAISA DOUBLE HO GAYA!', 1900);
    }
  }

  _triggerGameOver() {
    if (this.introFoxTimer) {
      window.clearTimeout(this.introFoxTimer);
      this.introFoxTimer = null;
    }
    if (this.speedLinesEl) this.speedLinesEl.classList.add('hidden');
    this.state = 'gameover';
    this.sound.stopMusic();
    this.sound.playCrash();
    this.shakeTimer = 0.42;
    this.shakeIntensity = 0.52;

    const finalScore = Math.floor(this.score);
    const isNewRecord = finalScore > this.bestAtRunStart && finalScore > 0;
    if (isNewRecord) {
      this.save.bestScore = finalScore;
    }
    this.save.totalCoins += this.runCoins;
    persistSaveData(this.save);
    this.ui.syncSave(this.save);

    if (isNewRecord) {
      this.sheru.root.visible = true;
      this.sheru.setState('celebrate');
      this.collectibles.spawnBurst(this.playerX, this.playerY + 1.6, this.playerZ, 'gold', 24);
      window.setTimeout(() => this.sound.playNewRecord(), 260);
    } else {
      this.sheru.root.visible = true;
      this.sheru.setState('hit');
      window.setTimeout(() => this.sound.playGameOver(), 320);
    }

    this.ui.showGameOver({
      score: finalScore,
      best: this.save.bestScore,
      distance: this.distance,
      coins: this.runCoins,
      isNewRecord,
    });
    this.ui.setScreen('gameover', this.save.settings.touchControls);
  }

  _updatePlaying(dt) {
    // Progressive speed ramp
    const targetBaseSpeed = Math.min(34, 17.5 + this.distance * 0.015);
    this.baseSpeed = THREE.MathUtils.damp(this.baseSpeed, targetBaseSpeed, 1.5, dt);

    let activeSpeed = this.baseSpeed;
    if (this.powerups.boost > 0) activeSpeed *= 1.46;
    if (this.puddleSlowTimer > 0) {
      this.puddleSlowTimer = Math.max(0, this.puddleSlowTimer - dt);
      activeSpeed *= 0.8;
    }
    this.speed = THREE.MathUtils.damp(this.speed, activeSpeed, 6, dt);
    this.sound.setTempoFromSpeed((this.speed - 17.5) / 22);

    // Move Sheru forward along -Z
    const stepZ = this.speed * dt;
    this.playerZ -= stepZ;
    this.distance += stepZ * 0.55;
    this.score += stepZ * (this.powerups.boost > 0 ? 1.5 : 1.0);

    // Horizontal lane damping
    const targetX = this.lane * LANE_WIDTH;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 14, dt);
    this.bankTarget = THREE.MathUtils.damp(this.bankTarget, 0, 9, dt);

    // Vertical jump physics & gravity
    if (!this.isGrounded) {
      this.velY -= 42 * dt;
      this.playerY += this.velY * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.isGrounded = true;
        this.sheru.triggerSquash(0.8);
        this.collectibles.spawnBurst(this.playerX, 0.15, this.playerZ, 'spark', 6);
        this.sheru.setState(this.slideTimer > 0 ? 'slide' : 'run');
      }
    }

    // Slide duration
    const isSliding = this.slideTimer > 0;
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      if (this.slideTimer === 0 && this.isGrounded) {
        this.sheru.setState('run');
      }
    }

    // Subtle running footsteps
    if (this.isGrounded && !isSliding) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = Math.max(0.18, 0.34 - (this.speed - 17) * 0.008);
        this.sound.playFootstep();
      }
    }

    // Update power-up timers
    if (this.powerups.magnet > 0) this.powerups.magnet = Math.max(0, this.powerups.magnet - dt);
    if (this.powerups.boost > 0) this.powerups.boost = Math.max(0, this.powerups.boost - dt);
    if (this.powerups.doubleCoins > 0) this.powerups.doubleCoins = Math.max(0, this.powerups.doubleCoins - dt);
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.sheru.root.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
    } else {
      this.sheru.root.visible = true;
    }

    // Apply transforms & animations to Sheru
    this.sheru.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.sheru.update(dt, {
      speed: this.speed,
      groundY: 0,
      bankTarget: this.bankTarget,
      isSliding,
      isBoosted: this.powerups.boost > 0,
    });
    this.sheru.updatePowerupVfx(this.powerups, dt);

    // Occasional boost trail particles
    if (this.powerups.boost > 0 && Math.random() < 0.45) {
      this.collectibles.spawnBurst(this.playerX + (Math.random() - 0.5) * 0.8, this.playerY + 0.8, this.playerZ + 0.6, 'gold', 2);
    }

    // Update world, obstacles, collectibles
    this.env.update(dt, this.playerZ);
    this.obstacles.update(dt, this.playerZ, this.distance, this.speed);
    this.collectibles.update(
      dt,
      this.playerX,
      this.playerY,
      this.playerZ,
      this.powerups.magnet > 0,
      () => {
        const gain = this.powerups.doubleCoins > 0 ? 2 : 1;
        this.runCoins += gain;
        this.score += gain * 10;
        this.sound.playCoin();
      },
      (type) => this._triggerPowerup(type)
    );

    // Check obstacle collisions
    const col = this.obstacles.checkCollision(this.playerX, this.playerY, this.playerZ, isSliding);
    if (col.hit === 'puddle') {
      this.puddleSlowTimer = 0.65;
      this.sound.playSplash();
      this.collectibles.spawnBurst(this.playerX, 0.35, this.playerZ, 'water', 14);
      this.ui.saySheru('AREY CHHAPAK! MOJARI GEELI HO GAYI!', 1900);
    } else if (col.hit === 'lethal') {
      if (this.powerups.boost > 0) {
        // Speed boost smashes right through obstacles!
        this.obstacles.smashObstacle(col.obstacle);
        this.collectibles.spawnBurst(col.obstacle.mesh.position.x, 1.1, col.obstacle.mesh.position.z, 'wood', 12);
        this.sound.playShieldBreak();
        this.score += 35;
        this.shakeTimer = 0.16;
        this.shakeIntensity = 0.25;
      } else if (this.powerups.shield) {
        // Shield protects Sheru from one hard collision!
        this.powerups.shield = false;
        this.invulnTimer = 1.4;
        this.obstacles.smashObstacle(col.obstacle);
        this.collectibles.spawnBurst(this.playerX, this.playerY + 1.2, this.playerZ, 'shield', 18);
        this.sound.playShieldBreak();
        this.ui.showToast('Shield Saved You!');
        this.shakeTimer = 0.22;
        this.shakeIntensity = 0.3;
      } else if (this.invulnTimer <= 0) {
        this._triggerGameOver();
        return;
      }
    }

    // Lomdi teasing & disappearing cycle ahead of Sheru
    this._updateFoxChase(dt);

    // Occasional random funny Hindi banter
    this.dialogueTimer -= dt;
    if (this.dialogueTimer <= 0) {
      this.dialogueTimer = 9 + Math.random() * 6;
      if (this.foxPhase === 'visible' && Math.random() < 0.48) {
        this.sound.playFoxLaugh();
        this.ui.sayRandomFox();
      } else {
        this.ui.sayRandomSheru();
      }
    }

    // Keep sunlight shadow frustum riding tightly with Sheru
    this.sunLight.position.set(this.playerX + 20, 34, this.playerZ + 18);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ - 14);
    this.sunLight.target.updateMatrixWorld();

    // Toggle kinetic speed lines overlay during Speed Boost
    if (this.speedLinesEl) {
      this.speedLinesEl.classList.toggle('hidden', this.powerups.boost <= 0);
    }

    // Smooth cinematic third-person chase camera with portrait FOV safety & boost widening
    const basePortraitFov = this.camera.aspect < 0.85 ? 58 + (0.85 - this.camera.aspect) * 32 : 58;
    const targetFov = this.powerups.boost > 0
      ? basePortraitFov + 10
      : basePortraitFov + Math.min(5, (this.speed - 17.5) * 0.25);
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    _camTarget.set(
      this.playerX * 0.72,
      4.15 + this.playerY * 0.42,
      this.playerZ + 8.6
    );
    _camLook.set(this.playerX * 0.65, 1.85 + this.playerY * 0.3, this.playerZ - 10);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const amt = this.shakeIntensity * (this.shakeTimer / 0.4);
      _camTarget.x += (Math.random() - 0.5) * amt;
      _camTarget.y += (Math.random() - 0.5) * amt;
    }

    this.camera.position.lerp(_camTarget, Math.min(1, dt * 11));
    this.camera.lookAt(_camLook);

    // Update live HUD
    this.ui.updateHud({
      score: this.score,
      best: Math.max(this.save.bestScore, Math.floor(this.score)),
      coins: this.runCoins,
      distance: this.distance,
      activePowerups: this.powerups,
    });
  }

  _updateFoxChase(dt) {
    this.foxTimer -= dt;
    if (this.foxPhase === 'visible') {
      const targetOffsetZ = -13.5 - Math.sin(this.menuTime * 1.4) * 1.8;
      this.foxZ = THREE.MathUtils.damp(this.foxZ, this.playerZ + targetOffsetZ, 5, dt);
      this.foxX = THREE.MathUtils.damp(this.foxX, this.foxLane * LANE_WIDTH, 4, dt);
      this.fox.root.visible = true;
      this.fox.root.position.set(this.foxX, 0, this.foxZ);
      this.fox.update(dt, { isRunning: true, teasing: this.foxTimer < 2.2 });

      if (this.foxTimer <= 0) {
        this.foxPhase = 'away';
        this.foxTimer = 7 + Math.random() * 5;
      }
    } else {
      // Dash far ahead into the misty valley
      this.foxZ -= (this.speed + 26) * dt;
      this.fox.root.position.set(this.foxX, 0, this.foxZ);
      this.fox.update(dt, { isRunning: true, teasing: false });
      if (this.foxZ < this.playerZ - 110) this.fox.root.visible = false;

      if (this.foxTimer <= 0) {
        this.foxPhase = 'visible';
        this.foxTimer = 5.5 + Math.random() * 2.5;
        this.foxLane = [-1, 0, 1][Math.floor(Math.random() * 3)];
        this.foxX = this.foxLane * LANE_WIDTH;
        this.foxZ = this.playerZ - 48;
        this.fox.root.visible = true;
      }
    }
  }

  _updateMenu(dt) {
    this.menuTime += dt;
    this.sheru.update(dt, { speed: 0, groundY: 0 });
    this.fox.update(dt, { isRunning: false, teasing: false });
    this.env.update(dt, 0);

    // Gentle heroic sway framing Sheru Bhai & cheeky Lomdi in the mountain kingdom
    this.camera.position.x = Math.sin(this.menuTime * 0.45) * 0.55;
    this.camera.position.y = 2.3 + Math.sin(this.menuTime * 0.7) * 0.1;
    this.camera.position.z = 6.2;
    this.camera.lookAt(0.2, 1.55, -1.4);
  }

  _updateGameOver(dt) {
    this.menuTime += dt;
    this.sheru.update(dt, { speed: 0, groundY: 0 });
    this.collectibles.update(dt, this.playerX, this.playerY, this.playerZ, false, null, null);
    this.env.update(dt * 0.25, this.playerZ);

    // Swing gently to show Sheru's celebratory dance or stunned slump
    const angle = Math.sin(this.menuTime * 0.55) * 0.35;
    this.camera.position.set(
      this.playerX + Math.sin(angle) * 6.5,
      3.1,
      this.playerZ + Math.cos(angle) * 6.5
    );
    this.camera.lookAt(this.playerX, 1.4, this.playerZ);
  }

  _afterDraw(cb) {
    const gl = this.renderer.getContext();
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  _startLoop() {
    this.lastTime = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (!this.contextLost) {
        if (this.state === 'menu') this._updateMenu(dt);
        else if (this.state === 'playing') {
          this.menuTime += dt;
          this._updatePlaying(dt);
        } else if (this.state === 'gameover') this._updateGameOver(dt);
        // When paused, keep rendering current crisp frame without advancing physics
        this.renderer.render(this.scene, this.camera);
      }

      if (isSoftwareGl) {
        this._afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.__sheruGame = new SheruBhaiGame();
  } catch (err) {
    const banner = document.getElementById('fallback-banner');
    const msg = document.getElementById('fallback-message');
    if (banner && msg) {
      msg.textContent = 'Could not launch 3D engine. Ensure WebGL is enabled and refresh the page.';
      banner.classList.remove('hidden');
    }
    console.error('Sheru Bhai Run failed to initialize:', err);
  }
});
