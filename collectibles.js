import { THREE } from './three-vendor.js';
import { LANE_WIDTH } from './environment.js';

const POWERUP_TYPES = ['magnet', 'shield', 'boost', 'double'];

/**
 * Pooled Collectibles (Golden Coins + 4 Power-Ups) and Particle Effects.
 */
export class CollectibleManager {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.coins = [];
    this.coinPool = [];
    this.powerups = [];
    this.powerupPools = {};
    this.particles = [];
    this.particlePool = [];
    this.animTime = 0;

    // Coin shared geometry & materials
    this.coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.12, 18);
    this.coinRimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.92,
      roughness: 0.16,
      emissive: 0x5c3400,
      emissiveIntensity: 0.25,
    });
    this.coinFaceMat = new THREE.MeshStandardMaterial({
      map: textures.coinFace,
      metalness: 0.85,
      roughness: 0.18,
      emissive: 0x452800,
      emissiveIntensity: 0.22,
    });
    this.glowMat = new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xffe46b,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    // Particle shared geometry
    this.particleGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.particleMats = {
      gold: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
      water: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      spark: new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
      shield: new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
      wood: new THREE.MeshBasicMaterial({ color: 0xb45309 }),
    };

    // Pre-allocate coin pool
    for (let i = 0; i < 65; i++) {
      const coin = this._createCoinMesh();
      coin.visible = false;
      this.scene.add(coin);
      this.coinPool.push(coin);
    }

    // Pre-allocate power-up pools
    for (const type of POWERUP_TYPES) {
      this.powerupPools[type] = [];
      for (let i = 0; i < 2; i++) {
        const pu = this._createPowerupMesh(type);
        pu.visible = false;
        this.scene.add(pu);
        this.powerupPools[type].push(pu);
      }
    }

    // Pre-allocate particles
    for (let i = 0; i < 70; i++) {
      const p = new THREE.Mesh(this.particleGeo, this.particleMats.gold);
      p.visible = false;
      this.scene.add(p);
      this.particlePool.push(p);
    }
  }

  _createCoinMesh() {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(this.coinGeo, [this.coinRimMat, this.coinFaceMat, this.coinFaceMat]);
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
    const glow = new THREE.Sprite(this.glowMat);
    glow.scale.set(1.55, 1.55, 1);
    g.add(glow);
    return g;
  }

  _createPowerupMesh(type) {
    const g = new THREE.Group();

    const ringColors = {
      magnet: 0xef4444,
      shield: 0x38bdf8,
      boost: 0xfbbf24,
      double: 0x10b981,
    };

    // Glowing halo ring around every power-up
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.065, 8, 24),
      new THREE.MeshBasicMaterial({ color: ringColors[type] })
    );
    g.add(ring);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: ringColors[type],
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    glow.scale.set(2.3, 2.3, 1);
    g.add(glow);

    if (type === 'magnet') {
      const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.35, roughness: 0.25 });
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.9, roughness: 0.16 });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.13, 10, 18, Math.PI), redMat);
      arc.rotation.z = Math.PI;
      arc.position.y = -0.05;
      g.add(arc);
      for (const sx of [-0.38, 0.38]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 10), redMat);
        leg.position.set(sx, 0.12, 0);
        g.add(leg);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.14, 10), silverMat);
        tip.position.set(sx, 0.3, 0);
        g.add(tip);
      }
    } else if (type === 'shield') {
      const cyanMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        metalness: 0.6,
        roughness: 0.16,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
      });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.9, roughness: 0.2 });
      const plate = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 1), cyanMat);
      plate.scale.set(0.85, 1.05, 0.38);
      g.add(plate);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
      star.position.z = 0.18;
      g.add(star);
    } else if (type === 'boost') {
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        metalness: 0.8,
        roughness: 0.15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
      });
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 4), goldMat);
      top.position.set(0.08, 0.18, 0);
      top.rotation.z = -0.35;
      g.add(top);
      const bot = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 4), goldMat);
      bot.position.set(-0.08, -0.18, 0);
      bot.rotation.z = Math.PI - 0.35;
      g.add(bot);
    } else if (type === 'double') {
      const emMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        metalness: 0.6,
        roughness: 0.2,
        emissive: 0x047857,
        emissiveIntensity: 0.35,
      });
      const c1 = new THREE.Mesh(this.coinGeo, [this.coinRimMat, this.coinFaceMat, this.coinFaceMat]);
      c1.rotation.x = Math.PI / 2;
      c1.scale.setScalar(0.82);
      c1.position.set(-0.18, 0.08, 0.06);
      g.add(c1);
      const c2 = c1.clone();
      c2.position.set(0.18, -0.08, -0.06);
      g.add(c2);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), emMat);
      gem.position.set(0, 0.38, 0);
      g.add(gem);
    }

    return g;
  }

  _spawnCoin(x, y, z) {
    let mesh = this.coinPool.pop();
    if (!mesh) {
      mesh = this._createCoinMesh();
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.scale.setScalar(1);
    mesh.position.set(x, y, z);
    this.coins.push({
      mesh,
      baseY: y,
      collected: false,
      collectTimer: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  _spawnPowerup(lane, z) {
    const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    const pool = this.powerupPools[type];
    let mesh = pool.pop();
    if (!mesh) {
      mesh = this._createPowerupMesh(type);
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.scale.setScalar(1);
    mesh.position.set(lane * LANE_WIDTH, 1.38, z);
    this.powerups.push({
      type,
      mesh,
      baseY: 1.38,
      collected: false,
    });
  }

  spawnFromHints(hints) {
    for (const h of hints) {
      const x = h.lane * LANE_WIDTH;
      if (h.kind === 'line') {
        const count = 4 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
          this._spawnCoin(x, 1.15, h.z - i * 2.5);
        }
      } else if (h.kind === 'arc') {
        for (let i = -2; i <= 2; i++) {
          const t = i / 2;
          const y = 2.65 - t * t * 1.45;
          this._spawnCoin(x, y, h.z + i * 2.1);
        }
      } else if (h.kind === 'low') {
        for (let i = -1; i <= 1; i++) {
          this._spawnCoin(x, 0.72, h.z + i * 2.4);
        }
      } else if (h.kind === 'powerup') {
        this._spawnPowerup(h.lane, h.z);
      }
    }
  }

  spawnBurst(x, y, z, colorKey = 'gold', count = 10) {
    const mat = this.particleMats[colorKey] || this.particleMats.gold;
    for (let i = 0; i < count; i++) {
      let mesh = this.particlePool.pop();
      if (!mesh) {
        if (this.particles.length > 90) return;
        mesh = new THREE.Mesh(this.particleGeo, mat);
        this.scene.add(mesh);
      }
      mesh.material = mat;
      mesh.visible = true;
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(0.8 + Math.random() * 0.7);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 3.5 + Math.random() * 4.5;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 3.5 + Math.random() * 5.2,
        vz: Math.sin(angle) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.65,
      });
    }
  }

  reset() {
    for (const c of this.coins) {
      c.mesh.visible = false;
      this.coinPool.push(c.mesh);
    }
    this.coins = [];

    for (const pu of this.powerups) {
      pu.mesh.visible = false;
      this.powerupPools[pu.type].push(pu.mesh);
    }
    this.powerups = [];

    for (const p of this.particles) {
      p.mesh.visible = false;
      this.particlePool.push(p.mesh);
    }
    this.particles = [];

    // Seed welcoming starter coin line right ahead of Sheru
    for (let i = 0; i < 6; i++) {
      this._spawnCoin(0, 1.15, -14 - i * 2.7);
    }
  }

  update(dt, playerX, playerY, playerZ, magnetActive, onCoin, onPowerup) {
    this.animTime += dt;
    const targetY = playerY + 1.15;

    // Update coins
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (c.collected) {
        c.collectTimer += dt;
        c.mesh.position.y += dt * 7.5;
        c.mesh.rotation.y += dt * 18;
        const s = Math.max(0.01, 1 - c.collectTimer * 4.2);
        c.mesh.scale.setScalar(s);
        if (c.collectTimer > 0.24) {
          c.mesh.visible = false;
          this.coinPool.push(c.mesh);
          this.coins.splice(i, 1);
        }
        continue;
      }

      c.mesh.rotation.y += dt * 3.8;
      const dx = playerX - c.mesh.position.x;
      const dy = targetY - c.mesh.position.y;
      const dz = playerZ - c.mesh.position.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      // Magnet smooth pull!
      if (magnetActive && distSq < 196 && dz > -16 && dz < 4) {
        const pull = Math.min(1, dt * 11);
        c.mesh.position.x += dx * pull;
        c.mesh.position.y += dy * pull;
        c.mesh.position.z += dz * pull;
      } else {
        c.mesh.position.y = c.baseY + Math.sin(this.animTime * 4 + c.phase) * 0.14;
      }

      // Collect check
      const collectDistSq = magnetActive ? 2.8 : 1.75;
      if (distSq < collectDistSq) {
        c.collected = true;
        this.spawnBurst(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z, 'gold', 5);
        if (onCoin) onCoin();
        continue;
      }

      // Recycle behind camera
      if (c.mesh.position.z > playerZ + 14) {
        c.mesh.visible = false;
        this.coinPool.push(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Update power-ups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      pu.mesh.rotation.y += dt * 2.5;
      pu.mesh.position.y = pu.baseY + Math.sin(this.animTime * 3.4 + i) * 0.18;

      const dx = playerX - pu.mesh.position.x;
      const dy = targetY - pu.mesh.position.y;
      const dz = playerZ - pu.mesh.position.z;
      if (dx * dx + dy * dy + dz * dz < 2.6) {
        const type = pu.type;
        this.spawnBurst(pu.mesh.position.x, pu.mesh.position.y, pu.mesh.position.z, type === 'shield' ? 'shield' : 'spark', 14);
        pu.mesh.visible = false;
        this.powerupPools[type].push(pu.mesh);
        this.powerups.splice(i, 1);
        if (onPowerup) onPowerup(type);
        continue;
      }

      if (pu.mesh.position.z > playerZ + 14) {
        pu.mesh.visible = false;
        this.powerupPools[pu.type].push(pu.mesh);
        this.powerups.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.particlePool.push(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 14 * dt;
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
      const s = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }
  }
}
