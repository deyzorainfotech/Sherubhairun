import { THREE } from './three-vendor.js';
import { LANE_WIDTH } from './environment.js';

/**
 * Pooled Obstacle Manager with 8 distinct obstacle types and fair pattern generation:
 * 1. crate    (Wooden box — dodge or jump)
 * 2. rock     (Large mossy boulder — dodge)
 * 3. log      (Fallen tree — jump)
 * 4. barrier  (Overhead tollgate barrier — slide underneath!)
 * 5. barrel   (Rolling oak barrel — jump or dodge)
 * 6. gap      (Broken bridge fissure — jump or dodge)
 * 7. puddle   (Splashy water puddle — slows briefly & splashes, non-lethal!)
 * 8. cart     (Moving royal wooden hand-cart — dodge)
 */
export class ObstacleManager {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.active = [];
    this.pools = {};
    this.nextSpawnZ = -42;
    this.elapsedRows = 0;

    // Shared materials
    this.crateMat = new THREE.MeshStandardMaterial({ map: textures.crate, roughness: 0.78, metalness: 0.05 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.86 });
    this.barkMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.92, flatShading: true });
    this.ringMat = new THREE.MeshStandardMaterial({ color: 0xd9a773, roughness: 0.82 });
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x6f7570, roughness: 0.92, flatShading: true });
    this.mossMat = new THREE.MeshStandardMaterial({ color: 0x3b8f3e, roughness: 0.88, flatShading: true });
    this.barrierMat = new THREE.MeshStandardMaterial({ map: textures.barrier, roughness: 0.55 });
    this.ironMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.75, roughness: 0.36 });
    this.barrelMat = new THREE.MeshStandardMaterial({ color: 0x924f1e, roughness: 0.78 });
    this.gapDarkMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.95 });
    this.coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    this.stripeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    this.puddleMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.82,
    });
    this.cartRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.58 });
    this.goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.82, roughness: 0.22 });

    const types = ['crate', 'rock', 'log', 'barrier', 'barrel', 'gap', 'puddle', 'cart'];
    for (const t of types) {
      this.pools[t] = [];
      for (let i = 0; i < 6; i++) {
        const mesh = this._createMesh(t);
        mesh.visible = false;
        this.scene.add(mesh);
        this.pools[t].push(mesh);
      }
    }
  }

  _createMesh(type) {
    const g = new THREE.Group();

    if (type === 'crate') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.55, 1.55), this.crateMat);
      box.position.y = 0.775;
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 1.1), this.crateMat);
      top.position.set(0.15, 1.98, 0);
      top.rotation.y = 0.28;
      top.castShadow = true;
      g.add(top);
    } else if (type === 'rock') {
      const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18, 0), this.rockMat);
      main.scale.set(1.05, 1.0, 0.92);
      main.position.y = 0.95;
      main.castShadow = true;
      main.receiveShadow = true;
      g.add(main);
      const side = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), this.rockMat);
      side.position.set(0.75, 0.45, 0.35);
      g.add(side);
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), this.mossMat);
      moss.scale.set(1.2, 0.38, 1.1);
      moss.position.set(-0.2, 1.85, -0.1);
      g.add(moss);
    } else if (type === 'log') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 2.35, 10), this.barkMat);
      trunk.rotation.z = Math.PI / 2;
      trunk.position.y = 0.52;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      g.add(trunk);
      for (const sx of [-1.18, 1.18]) {
        const cap = new THREE.Mesh(new THREE.CircleGeometry(0.5, 10), this.ringMat);
        cap.position.set(sx, 0.52, 0);
        cap.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(cap);
      }
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.65, 7), this.barkMat);
      stub.position.set(0.45, 0.98, 0.2);
      stub.rotation.z = -0.6;
      g.add(stub);
    } else if (type === 'barrier') {
      // Overhead slide barrier: clean 1.48 unit clearance underneath!
      for (const sx of [-1.18, 1.18]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.85, 0.24), this.woodMat);
        post.position.set(sx, 1.425, 0);
        post.castShadow = true;
        g.add(post);

        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.6), this.ironMat);
        foot.position.set(sx, 0.08, 0);
        g.add(foot);
      }
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.65, 0.95, 0.24),
        [
          this.woodMat,
          this.woodMat,
          this.woodMat,
          this.woodMat,
          this.barrierMat,
          this.barrierMat,
        ]
      );
      board.position.y = 2.02;
      board.castShadow = true;
      g.add(board);

      // Subtle glowing downward gold chevron sign accent
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.14, 0.3), this.goldMat);
      topBar.position.y = 2.55;
      g.add(topBar);
    } else if (type === 'barrel') {
      const roller = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.5, 12), this.barrelMat);
      body.rotation.z = Math.PI / 2;
      body.castShadow = true;
      roller.add(body);
      for (const hx of [-0.52, 0, 0.52]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.575, 0.045, 6, 16), this.ironMat);
        hoop.rotation.y = Math.PI / 2;
        hoop.position.x = hx;
        roller.add(hoop);
      }
      roller.position.y = 0.58;
      g.add(roller);
      g.userData.roller = roller;
    } else if (type === 'gap') {
      // Broken plank pit across lane
      const pit = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 2.55), this.gapDarkMat);
      pit.position.y = 0.02;
      g.add(pit);

      // Broken jagged plank edges
      for (const sz of [-1.25, 1.25]) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.34), this.woodMat);
        plank.position.set(0, 0.07, sz);
        g.add(plank);
      }

      // Warning orange cones flanking the gap
      for (const sx of [-1.1, 1.1]) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 8), this.coneMat);
        cone.position.set(sx, 0.32, 1.38);
        cone.castShadow = true;
        g.add(cone);
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12), this.stripeMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.set(sx, 0.3, 1.38);
        g.add(stripe);
      }
    } else if (type === 'puddle') {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.04, 16), this.puddleMat);
      p1.scale.set(1.05, 1, 1.35);
      p1.position.y = 0.025;
      g.add(p1);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(1.02, 0.06, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(1.05, 1.35, 1);
      rim.position.y = 0.045;
      g.add(rim);
    } else if (type === 'cart') {
      // Royal treasure hand-cart rolling down the lane!
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.92, 2.3), this.cartRedMat);
      body.position.y = 1.02;
      body.castShadow = true;
      g.add(body);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 2.4), this.goldMat);
      trim.position.y = 1.5;
      g.add(trim);

      // Gold treasure sacks piled inside
      const sackMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.55 });
      for (const ox of [-0.42, 0.38]) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), sackMat);
        s.scale.set(1, 0.75, 1.2);
        s.position.set(ox, 1.65, 0);
        g.add(s);
      }

      const wheels = [];
      for (const sx of [-0.95, 0.95]) {
        for (const sz of [-0.72, 0.72]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 12), this.woodMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(sx, 0.42, sz);
          w.castShadow = true;
          g.add(w);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 8), this.goldMat);
          hub.rotation.z = Math.PI / 2;
          hub.position.set(sx, 0.42, sz);
          g.add(hub);
          wheels.push(w);
        }
      }
      g.userData.wheels = wheels;
    }

    return g;
  }

  _acquire(type) {
    const pool = this.pools[type];
    let mesh = pool.pop();
    if (!mesh) {
      mesh = this._createMesh(type);
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.rotation.set(0, 0, 0);
    return mesh;
  }

  _release(obs) {
    obs.mesh.visible = false;
    this.pools[obs.type].push(obs.mesh);
  }

  reset() {
    for (const obs of this.active) {
      this._release(obs);
    }
    this.active = [];
    this.nextSpawnZ = -42;
    this.elapsedRows = 0;
  }

  /**
   * Spawns a new fair obstacle row ahead of the player and returns coin placement hints.
   */
  spawnRow(distanceMeters, speed) {
    const rowZ = this.nextSpawnZ;
    const difficulty = Math.min(1, distanceMeters / 1100);
    const spacing = Math.max(15.5, 25 - difficulty * 7 + (speed - 17) * 0.28);
    this.nextSpawnZ = rowZ - spacing;
    this.elapsedRows++;

    const lanes = [-1, 0, 1];
    // Shuffle lanes
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }

    const coinHints = [];

    // Early warmup rows: single clear obstacle so player learns joy immediately
    if (this.elapsedRows <= 2) {
      const type = this.elapsedRows === 1 ? 'log' : 'barrier';
      const lane = lanes[0];
      this._spawnSingle(type, lane, rowZ);
      coinHints.push({
        kind: type === 'log' ? 'arc' : 'low',
        lane,
        z: rowZ,
      });
      coinHints.push({ kind: 'line', lane: lanes[1], z: rowZ - 6 });
      return coinHints;
    }

    // Determine how many obstacles in this row (always leaving at least 1 safe path!)
    const doubleChance = 0.25 + difficulty * 0.48;
    const count = Math.random() < doubleChance ? 2 : 1;

    const pool = ['crate', 'rock', 'log', 'barrier', 'barrel', 'gap', 'puddle'];
    if (distanceMeters > 70) pool.push('cart');

    let safeLane = lanes[2];
    const usedTypes = [];

    for (let i = 0; i < count; i++) {
      const lane = lanes[i];
      let type = pool[Math.floor(Math.random() * pool.length)];

      // Never put two moving carts side-by-side in the same row
      if (type === 'cart' && usedTypes.includes('cart')) {
        type = 'crate';
      }

      // If placing 2 obstacles, ensure at least one of them is passable OR safeLane is open
      usedTypes.push(type);
      this._spawnSingle(type, lane, rowZ);

      if (type === 'log' || type === 'barrel' || type === 'gap') {
        if (Math.random() < 0.72) {
          coinHints.push({ kind: 'arc', lane, z: rowZ });
        }
      } else if (type === 'barrier') {
        coinHints.push({ kind: 'low', lane, z: rowZ });
      }
    }

    // Always place tempting reward coins in the open safe lane
    if (Math.random() < 0.85) {
      coinHints.push({ kind: 'line', lane: safeLane, z: rowZ + 2 });
    }

    // Occasional floating power-up spawn right in the safe lane
    if (this.elapsedRows % 6 === 0) {
      coinHints.push({ kind: 'powerup', lane: safeLane, z: rowZ - 7 });
    }

    return coinHints;
  }

  _spawnSingle(type, lane, z) {
    const mesh = this._acquire(type);
    const x = lane * LANE_WIDTH;
    mesh.position.set(x, 0, z);

    // Collision half-extents & vertical clearance rules
    const specs = {
      crate: { hw: 0.85, hd: 0.75, minY: 0, maxY: 2.3, lethal: true },
      rock: { hw: 0.88, hd: 0.85, minY: 0, maxY: 1.95, lethal: true },
      log: { hw: 1.05, hd: 0.48, minY: 0, maxY: 1.0, lethal: true },
      barrier: { hw: 1.12, hd: 0.38, minY: 1.48, maxY: 2.65, lethal: true }, // safe when sliding!
      barrel: { hw: 0.86, hd: 0.56, minY: 0, maxY: 1.08, lethal: true, speedZ: 5.5 },
      gap: { hw: 1.0, hd: 1.15, minY: 0, maxY: 0.35, lethal: true },
      puddle: { hw: 0.92, hd: 1.15, minY: 0, maxY: 0.3, lethal: false, isPuddle: true },
      cart: { hw: 0.86, hd: 1.12, minY: 0, maxY: 1.95, lethal: true, speedZ: 8.5 },
    };

    const s = specs[type];
    this.active.push({
      type,
      lane,
      mesh,
      hw: s.hw,
      hd: s.hd,
      minY: s.minY,
      maxY: s.maxY,
      lethal: s.lethal,
      isPuddle: Boolean(s.isPuddle),
      speedZ: s.speedZ || 0,
      triggered: false,
      smashed: false,
      smashVel: null,
    });
  }

  /**
   * Checks collision between Sheru Bhai's bounding box and active obstacles.
   * Returns { hit: 'lethal' | 'puddle' | null, obstacle }
   */
  checkCollision(playerX, playerY, playerZ, isSliding, playerRadiusX = 0.52) {
    const playerMinY = playerY + 0.08;
    const playerMaxY = playerY + (isSliding ? 1.08 : 2.15);

    for (const obs of this.active) {
      if (obs.smashed || obs.triggered) continue;
      const ox = obs.mesh.position.x;
      const oz = obs.mesh.position.z;

      if (Math.abs(playerX - ox) > obs.hw + playerRadiusX - 0.14) continue;
      if (Math.abs(playerZ - oz) > obs.hd + 0.42) continue;

      // Vertical check (jumping clears low logs/barrels/gaps; sliding clears overhead barriers!)
      if (playerMaxY < obs.minY || playerMinY > obs.maxY) continue;

      if (obs.isPuddle) {
        obs.triggered = true;
        return { hit: 'puddle', obstacle: obs };
      }
      return { hit: 'lethal', obstacle: obs };
    }

    return { hit: null, obstacle: null };
  }

  smashObstacle(obs) {
    obs.smashed = true;
    obs.smashVel = {
      x: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 6),
      y: 12 + Math.random() * 4,
      z: -14,
      spin: (Math.random() - 0.5) * 14,
    };
  }

  update(dt, playerZ, distanceMeters, speed) {
    // Keep spawning rows far ahead
    while (this.nextSpawnZ > playerZ - 140) {
      const hints = this.spawnRow(distanceMeters, speed);
      if (this.onSpawnHints) this.onSpawnHints(hints);
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const obs = this.active[i];

      if (obs.smashed && obs.smashVel) {
        obs.mesh.position.x += obs.smashVel.x * dt;
        obs.mesh.position.y += obs.smashVel.y * dt;
        obs.mesh.position.z += obs.smashVel.z * dt;
        obs.smashVel.y -= 28 * dt;
        obs.mesh.rotation.x += obs.smashVel.spin * dt;
        obs.mesh.rotation.z += obs.smashVel.spin * 0.7 * dt;
      } else {
        // Animate rolling barrels & moving treasure carts
        if (obs.speedZ > 0 && obs.mesh.position.z > playerZ - 115) {
          obs.mesh.position.z += obs.speedZ * dt;
          if (obs.type === 'barrel' && obs.mesh.userData.roller) {
            obs.mesh.userData.roller.rotation.x += dt * 7.5;
          }
          if (obs.type === 'cart' && obs.mesh.userData.wheels) {
            for (const w of obs.mesh.userData.wheels) w.rotation.x += dt * 9;
          }
        }
      }

      // Recycle behind camera
      if (obs.mesh.position.z > playerZ + 22 || obs.mesh.position.y < -10) {
        this._release(obs);
        this.active.splice(i, 1);
      }
    }
  }
}
