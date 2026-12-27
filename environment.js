import { THREE } from './three-vendor.js';

export const LANE_WIDTH = 2.9;
export const ROAD_WIDTH = 10.4;
export const SEGMENT_LENGTH = 28;
const SEGMENT_COUNT = 10;

/**
 * Endless recycled sunlit mountain kingdom environment with:
 * - Sandstone royal boulevard + wooden bridges over turquoise rivers
 * - Cascading animated waterfalls + green cliffs
 * - Royal sandstone archways + fluttering festival bunting
 * - Small hillside cottages, pine & leafy trees, rocks, desi signboards
 * - Distant snow-capped Himalayan peaks, sky dome, sun, drifting clouds
 */
export class WorldEnvironment {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.segments = [];
    this.segmentIndex = 0;
    this.clouds = [];
    this.flags = [];
    this.disposables = [];

    // Shared materials
    this.roadMat = new THREE.MeshStandardMaterial({ map: textures.road, roughness: 0.82, metalness: 0.04 });
    this.bridgeMat = new THREE.MeshStandardMaterial({ map: textures.bridge, roughness: 0.84, metalness: 0.04 });
    this.curbMat = new THREE.MeshStandardMaterial({ color: 0x9b3324, roughness: 0.72, metalness: 0.05 });
    this.goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.25, metalness: 0.78 });
    this.grassMat = new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.92, metalness: 0.0 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.86, metalness: 0.02 });
    this.trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.9 });
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x7d837d, roughness: 0.9, flatShading: true });
    this.stoneMat = new THREE.MeshStandardMaterial({ color: 0xdcb98a, roughness: 0.8 });
    this.roofColors = [0xc2410c, 0xb91c1c, 0x0f766e, 0xa16207];
    this.leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x2f8f46, roughness: 0.82, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x3ea84b, roughness: 0.82, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x23753a, roughness: 0.85, flatShading: true }),
    ];
    this.cottageMat = new THREE.MeshStandardMaterial({ map: textures.cottage, roughness: 0.85 });
    this.riverMat = new THREE.MeshStandardMaterial({
      map: textures.river,
      roughness: 0.16,
      metalness: 0.15,
      emissive: 0x043240,
      emissiveIntensity: 0.3,
    });
    this.waterfallMat = new THREE.MeshStandardMaterial({
      map: textures.waterfall,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.92,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    });

    // Shared geometries
    this.roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH);
    this.curbGeo = new THREE.BoxGeometry(0.55, 0.38, SEGMENT_LENGTH);
    this.grassSideGeo = new THREE.PlaneGeometry(58, SEGMENT_LENGTH);
    this.hillGeo = new THREE.ConeGeometry(9.5, 16, 7);
    this.pineGeo1 = new THREE.ConeGeometry(1.75, 3.6, 7);
    this.pineGeo2 = new THREE.ConeGeometry(1.35, 3.0, 7);
    this.trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.2, 7);
    this.bushGeo = new THREE.DodecahedronGeometry(1.35, 0);
    this.rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    this.postGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.5, 7);
    this.cottageGeo = new THREE.BoxGeometry(4.4, 3.2, 4.2);
    this.roofGeo = new THREE.ConeGeometry(3.7, 2.2, 4);

    // Backdrop (sky dome, sun, distant Himalayas, clouds) follows player Z
    this.backdrop = new THREE.Group();
    this.scene.add(this.backdrop);
    this._buildBackdrop();

    // Build initial endless road segments
    this.reset();
  }

  _buildBackdrop() {
    // Vibrant sky dome
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(280, 24, 16),
      new THREE.MeshBasicMaterial({ map: this.textures.skyDome, side: THREE.BackSide, fog: false })
    );
    this.backdrop.add(sky);

    // Warm golden sun disc
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })
    );
    sun.position.set(58, 74, -220);
    this.backdrop.add(sun);

    // Soft sun halo
    const sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: 0xffe484,
        transparent: true,
        opacity: 0.72,
        fog: false,
        depthWrite: false,
      })
    );
    sunHalo.scale.set(92, 92, 1);
    sunHalo.position.copy(sun.position);
    this.backdrop.add(sunHalo);

    // Distant snow-capped mountain range ring
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x3b8a64, roughness: 0.92, flatShading: true });
    const mtnFarMat = new THREE.MeshStandardMaterial({ color: 0x568d9e, roughness: 0.92, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.78, flatShading: true });

    const peaks = [
      { x: -115, z: -185, r: 46, h: 78, far: true },
      { x: -60, z: -210, r: 52, h: 96, far: true },
      { x: -8, z: -225, r: 56, h: 112, far: true },
      { x: 52, z: -215, r: 50, h: 92, far: true },
      { x: 118, z: -188, r: 48, h: 80, far: true },
      { x: -88, z: -135, r: 34, h: 48, far: false },
      { x: 90, z: -138, r: 36, h: 52, far: false },
      { x: -120, z: -70, r: 36, h: 42, far: false },
      { x: 122, z: -65, r: 38, h: 44, far: false },
    ];

    for (const p of peaks) {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(p.r, p.h, 7),
        p.far ? mtnFarMat : mtnMat
      );
      m.position.set(p.x, p.h * 0.42 - 8, p.z);
      this.backdrop.add(m);

      // Snow cap on taller Himalayan peaks
      if (p.h > 70) {
        const capH = p.h * 0.34;
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(p.r * 0.355, capH, 7),
          snowMat
        );
        cap.position.set(p.x, p.h * 0.42 - 8 + p.h * 0.5 - capH * 0.5 + 0.4, p.z);
        this.backdrop.add(cap);
      }
    }

    // Fluffy drifting cartoon clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.92 });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    const cloudCoords = [
      [-65, 42, -145, 1.3],
      [-18, 52, -165, 1.5],
      [34, 46, -140, 1.2],
      [78, 38, -125, 1.0],
      [-45, 36, -90, 0.95],
      [56, 48, -95, 1.15],
      [0, 62, -125, 1.1],
    ];
    for (const [x, y, z, s] of cloudCoords) {
      const cg = new THREE.Group();
      const offsets = [
        [0, 0, 0, 5.2],
        [-4.4, -0.8, 0.4, 3.8],
        [4.5, -0.6, -0.3, 4.1],
        [1.8, 1.4, 0.5, 3.4],
      ];
      for (const [ox, oy, oz, r] of offsets) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(ox, oy, oz);
        puff.scale.set(r * 1.25, r * 0.72, r * 0.9);
        cg.add(puff);
      }
      cg.position.set(x, y, z);
      cg.scale.setScalar(s);
      cg.userData = { baseX: x, speed: 1.4 + Math.random() * 1.5 };
      this.backdrop.add(cg);
      this.clouds.push(cg);
    }
  }

  _clearSegments() {
    for (const seg of this.segments) {
      this.scene.remove(seg.group);
    }
    this.segments = [];
    this.flags = [];
  }

  reset() {
    this._clearSegments();
    this.segmentIndex = 0;
    // Place segments from z = +28 behind player to z = -224 ahead
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const zCenter = SEGMENT_LENGTH - i * SEGMENT_LENGTH;
      this._spawnSegment(zCenter);
    }
  }

  _chooseType(idx) {
    if (idx < 2) return 'standard';
    const mod = idx % 6;
    if (mod === 3) return 'bridge';
    if (mod === 5) return 'archway';
    return 'standard';
  }

  _spawnSegment(zCenter) {
    const idx = this.segmentIndex++;
    const type = this._chooseType(idx);
    const group = new THREE.Group();
    group.position.z = zCenter;
    const segFlags = [];

    if (type === 'bridge') {
      this._buildBridgeSegment(group);
    } else {
      this._buildStandardSegment(group, type === 'archway', idx, segFlags);
    }

    this.scene.add(group);
    this.segments.push({ group, zCenter, type, flags: segFlags });
  }

  _buildStandardSegment(group, withArch, idx, segFlags) {
    // Road surface
    const road = new THREE.Mesh(this.roadGeo, this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0;
    road.receiveShadow = true;
    group.add(road);

    // Ornate raised curbs
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(this.curbGeo, this.curbMat);
      curb.position.set(side * (ROAD_WIDTH * 0.5 + 0.25), 0.19, 0);
      curb.receiveShadow = true;
      curb.castShadow = true;
      group.add(curb);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.08, SEGMENT_LENGTH),
        this.goldTrimMat
      );
      trim.position.set(side * (ROAD_WIDTH * 0.5 + 0.25), 0.4, 0);
      group.add(trim);

      // Wide extending lush green shoulders
      const ground = new THREE.Mesh(this.grassSideGeo, this.grassMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(side * (ROAD_WIDTH * 0.5 + 29.45), -0.02, 0);
      ground.receiveShadow = true;
      group.add(ground);

      // Rolling grassy hillside mounds framing the road naturally
      const mound = new THREE.Mesh(this.hillGeo, this.leafMats[side > 0 ? 1 : 0]);
      mound.position.set(side * (19 + (idx % 3) * 3), 4.6, ((idx % 2) ? 4 : -4));
      mound.scale.set(1.4, 0.72 + (idx % 3) * 0.18, 1.5);
      group.add(mound);
    }

    // Trees, boulders, and occasional village cottages + desi signboards
    for (let t = 0; t < 4; t++) {
      const z = -SEGMENT_LENGTH * 0.4 + t * 7.4;
      for (const side of [-1, 1]) {
        const treeX = side * (ROAD_WIDTH * 0.5 + 2.4 + ((idx + t) % 3) * 1.4);
        const tree = (t + idx + (side > 0 ? 1 : 0)) % 2 === 0
          ? this._makePineTree()
          : this._makeRoundTree();
        tree.position.set(treeX, 0, z);
        const sc = 0.85 + (((idx * 7 + t * 13) % 10) / 30);
        tree.scale.setScalar(sc);
        group.add(tree);
      }
    }

    // Scatter mossy rocks along curbs
    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(this.rockGeo, this.rockMat);
      r.position.set(side * (ROAD_WIDTH * 0.5 + 1.35), 0.35, -6 + (idx % 3) * 5);
      r.scale.set(0.75, 0.55, 0.9);
      r.rotation.y = idx * 1.1;
      group.add(r);
    }

    // Cute Himalayan village cottage on alternate segments
    if (idx % 2 === 1) {
      const side = idx % 4 === 1 ? -1 : 1;
      const cottage = this._makeCottage(idx);
      cottage.position.set(side * 12.2, 0, -2);
      cottage.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      group.add(cottage);
    }

    // Funny desi roadside signboard every couple segments
    if (idx % 2 === 0) {
      const side = idx % 4 === 0 ? 1 : -1;
      const signTex = this.textures.signs[(idx / 2) % this.textures.signs.length];
      const sign = this._makeSignboard(signTex);
      sign.position.set(side * (ROAD_WIDTH * 0.5 + 1.45), 0, 5);
      sign.rotation.y = side > 0 ? -0.22 : 0.22;
      group.add(sign);
    }

    // Royal sandstone kingdom archway spanning over the road
    if (withArch) {
      this._addRoyalArchway(group, segFlags);
    }
  }

  _buildBridgeSegment(group) {
    // Wooden bridge road deck
    const deck = new THREE.Mesh(this.roadGeo, this.bridgeMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = 0;
    deck.receiveShadow = true;
    group.add(deck);

    // Bridge side guardrails & rope posts
    for (const side of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, SEGMENT_LENGTH), this.woodMat);
      beam.position.set(side * (ROAD_WIDTH * 0.5 + 0.16), 0.18, 0);
      group.add(beam);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, SEGMENT_LENGTH), this.woodMat);
      rail.position.set(side * (ROAD_WIDTH * 0.5 + 0.16), 1.32, 0);
      group.add(rail);

      for (let z = -SEGMENT_LENGTH * 0.45; z <= SEGMENT_LENGTH * 0.45; z += 5.5) {
        const post = new THREE.Mesh(this.postGeo, this.woodMat);
        post.position.set(side * (ROAD_WIDTH * 0.5 + 0.16), 0.78, z);
        post.castShadow = true;
        group.add(post);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), this.goldTrimMat);
        cap.position.set(side * (ROAD_WIDTH * 0.5 + 0.16), 1.56, z);
        group.add(cap);
      }
    }

    // Wide rushing turquoise river flowing beneath the bridge
    const river = new THREE.Mesh(new THREE.PlaneGeometry(118, SEGMENT_LENGTH + 4), this.riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -3.2, 0);
    group.add(river);

    // Stone canyon abutments framing both ends of the bridge transition cleanly
    for (const endZ of [-SEGMENT_LENGTH * 0.5 + 0.6, SEGMENT_LENGTH * 0.5 - 0.6]) {
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(28, 3.6, 1.4), this.stoneMat);
        wall.position.set(side * (ROAD_WIDTH * 0.5 + 14.0), -1.75, endZ);
        group.add(wall);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(28.2, 0.45, 1.7), this.grassMat);
        cap.position.set(side * (ROAD_WIDTH * 0.5 + 14.0), 0.12, endZ);
        group.add(cap);
      }
    }

    // Twin rock cliffs with cascading animated waterfalls on both sides!
    for (const side of [-1, 1]) {
      const cliff = new THREE.Mesh(
        new THREE.BoxGeometry(16, 18, 18),
        this.rockMat
      );
      cliff.position.set(side * 24, 5.2, 0);
      group.add(cliff);

      const cliffTop = new THREE.Mesh(
        new THREE.BoxGeometry(17, 2.2, 19),
        this.leafMats[0]
      );
      cliffTop.position.set(side * 24, 14.4, 0);
      group.add(cliffTop);

      // Animated waterfall curtain pouring down into river
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 17.5), this.waterfallMat);
      fall.position.set(side * 15.8, 5.4, 0);
      fall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(fall);

      // Splash mist foam at bottom of waterfall
      const mist = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 })
      );
      mist.scale.set(1.2, 0.55, 2.1);
      mist.position.set(side * 14.8, -2.8, 0);
      group.add(mist);
    }
  }

  _addRoyalArchway(group, segFlags) {
    const arch = new THREE.Group();
    arch.position.set(0, 0, -2);

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.6, 1.8), this.stoneMat);
      pillar.position.set(side * (ROAD_WIDTH * 0.5 + 0.7), 3.8, 0);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      arch.add(pillar);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.0, 2.2), this.curbMat);
      base.position.set(side * (ROAD_WIDTH * 0.5 + 0.7), 0.5, 0);
      arch.add(base);

      // Royal onion dome finial on pillar
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), this.curbMat);
      dome.scale.set(1, 1.15, 1);
      dome.position.set(side * (ROAD_WIDTH * 0.5 + 0.7), 8.2, 0);
      arch.add(dome);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 8), this.goldTrimMat);
      spire.position.set(side * (ROAD_WIDTH * 0.5 + 0.7), 9.4, 0);
      arch.add(spire);
    }

    // Overhead beam
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.2, 1.35, 1.85), this.stoneMat);
    lintel.position.set(0, 7.4, 0);
    lintel.castShadow = true;
    arch.add(lintel);

    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.4, 0.28, 1.95), this.goldTrimMat);
    goldBand.position.set(0, 6.75, 0);
    arch.add(goldBand);

    // Colorful triangular festival bunting pennants beneath the arch!
    const flagColors = [0xf59e0b, 0xec4899, 0x10b981, 0xef4444, 0x3b82f6];
    const flagGeo = new THREE.ConeGeometry(0.45, 0.95, 3);
    for (let i = 0; i < 9; i++) {
      const fx = -4.2 + i * 1.05;
      const fm = new THREE.Mesh(
        flagGeo,
        new THREE.MeshStandardMaterial({ color: flagColors[i % flagColors.length], roughness: 0.65 })
      );
      fm.rotation.z = Math.PI;
      fm.position.set(fx, 6.18, 0.45);
      arch.add(fm);
      segFlags.push(fm);
    }

    group.add(arch);
  }

  _makePineTree() {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(this.trunkGeo, this.trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);

    const c1 = new THREE.Mesh(this.pineGeo1, this.leafMats[0]);
    c1.position.y = 3.2;
    c1.castShadow = true;
    g.add(c1);

    const c2 = new THREE.Mesh(this.pineGeo2, this.leafMats[2]);
    c2.position.y = 4.9;
    c2.castShadow = true;
    g.add(c2);
    return g;
  }

  _makeRoundTree() {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(this.trunkGeo, this.trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);

    const b1 = new THREE.Mesh(this.bushGeo, this.leafMats[1]);
    b1.position.set(0, 2.8, 0);
    b1.scale.set(1.2, 1.0, 1.2);
    b1.castShadow = true;
    g.add(b1);

    const b2 = new THREE.Mesh(this.bushGeo, this.leafMats[0]);
    b2.position.set(0.65, 3.3, 0.25);
    b2.scale.set(0.75, 0.72, 0.75);
    g.add(b2);
    return g;
  }

  _makeCottage(seed) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.cottageGeo, this.cottageMat);
    body.position.y = 1.6;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roofColor = this.roofColors[seed % this.roofColors.length];
    const roof = new THREE.Mesh(
      this.roofGeo,
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.78, flatShading: true })
    );
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = 4.25;
    roof.castShadow = true;
    g.add(roof);
    return g;
  }

  _makeSignboard(texture) {
    const g = new THREE.Group();
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 7), this.woodMat);
    postL.position.set(-0.75, 1.2, 0);
    const postR = postL.clone();
    postR.position.x = 0.75;
    g.add(postL, postR);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 1.18, 0.12),
      [
        this.woodMat,
        this.woodMat,
        this.woodMat,
        this.woodMat,
        new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55 }),
        this.woodMat,
      ]
    );
    board.position.y = 2.45;
    board.castShadow = true;
    g.add(board);
    return g;
  }

  update(dt, playerZ) {
    // Keep backdrop centered around player Z so horizon & sky never end
    this.backdrop.position.z = playerZ;

    // Recycle road segments behind camera to the far front
    const behindCutoff = playerZ + SEGMENT_LENGTH * 1.45;
    let minZ = Infinity;
    for (const seg of this.segments) {
      if (seg.zCenter < minZ) minZ = seg.zCenter;
    }

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.zCenter > behindCutoff) {
        this.scene.remove(seg.group);
        this.segments.splice(i, 1);
        i--;
        minZ -= SEGMENT_LENGTH;
        this._spawnSegment(minZ);
      }
    }

    // Animate scrolling river & cascading waterfalls
    this.textures.river.offset.x -= dt * 0.24;
    this.textures.waterfall.offset.y += dt * 0.65;

    // Gentle cloud drift
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 110) c.position.x = -110;
    }

    // Subtle bunting flutter (iterates only live segments — zero memory growth!)
    const now = performance.now() * 0.004;
    for (let s = 0; s < this.segments.length; s++) {
      const flags = this.segments[s].flags;
      for (let i = 0; i < flags.length; i++) {
        flags[i].rotation.x = Math.sin(now + i * 0.7) * 0.16;
      }
    }
  }
}
