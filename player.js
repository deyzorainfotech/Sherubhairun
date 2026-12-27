import { THREE } from './three-vendor.js';

/**
 * Shared reusable golden crown builder (used on Lomdi's head as the stolen treasure!).
 */
function buildRoyalCrown() {
  const crown = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc824,
    metalness: 0.92,
    roughness: 0.16,
    emissive: 0x452800,
    emissiveIntensity: 0.25,
  });

  // Tapered band base
  const bandGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.22, 16);
  const band = new THREE.Mesh(bandGeo, goldMat);
  band.position.y = 0.11;
  band.castShadow = true;
  crown.add(band);

  // Lower beaded rim
  const rimGeo = new THREE.TorusGeometry(0.25, 0.032, 8, 20);
  const rim = new THREE.Mesh(rimGeo, goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  crown.add(rim);

  // Velvet inner cushion
  const cushion = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85, metalness: 0.02 })
  );
  cushion.position.y = 0.16;
  crown.add(cushion);

  // 5 royal crown spikes with pearl/gold tips & gems
  const gemColors = [0xef4444, 0x10b981, 0x3b82f6, 0x10b981, 0xef4444];
  const tipGeo = new THREE.SphereGeometry(0.045, 8, 8);
  const spikeGeo = new THREE.ConeGeometry(0.085, 0.22, 6);
  const gemGeo = new THREE.OctahedronGeometry(0.048, 0);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const rx = Math.sin(angle) * 0.25;
    const rz = Math.cos(angle) * 0.25;

    const spike = new THREE.Mesh(spikeGeo, goldMat);
    spike.position.set(rx, 0.3, rz);
    spike.rotation.z = -Math.sin(angle) * 0.15;
    spike.rotation.x = Math.cos(angle) * 0.15;
    crown.add(spike);

    const tip = new THREE.Mesh(tipGeo, goldMat);
    tip.position.set(rx * 1.08, 0.41, rz * 1.08);
    crown.add(tip);

    const gemMat = new THREE.MeshStandardMaterial({
      color: gemColors[i],
      metalness: 0.2,
      roughness: 0.12,
      emissive: gemColors[i],
      emissiveIntensity: 0.35,
    });
    const gem = new THREE.Mesh(gemGeo, gemMat);
    gem.position.set(Math.sin(angle) * 0.275, 0.12, Math.cos(angle) * 0.275);
    crown.add(gem);
  }

  return crown;
}

/**
 * Sheru Bhai — Composite procedural cartoon lion with sunglasses, gold chain,
 * royal sash, wrist cuffs, sneakers, lush multi-lobe mane, and expressive animations.
 * Local +Z is front (face). Pivot sits flush at feet (y = 0).
 */
export class SheruBhai {
  constructor(textures) {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.animState = 'idle'; // idle | run | jump | slide | hit | celebrate | powerup
    this.animTime = 0;
    this.slideBlend = 0;
    this.squashY = 1;
    this.squashVel = 0;
    this.powerupFlash = 0;
    this.bankAngle = 0;

    // Materials with strong roughness/metalness contrast
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf59e24, roughness: 0.78, metalness: 0.02 });
    const furLightMat = new THREE.MeshStandardMaterial({ color: 0xfde2a8, roughness: 0.82, metalness: 0.0 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x9c3b10, roughness: 0.88, metalness: 0.02 });
    const maneDarkMat = new THREE.MeshStandardMaterial({ color: 0x732709, roughness: 0.9, metalness: 0.02 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x2c160c, roughness: 0.35, metalness: 0.08 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf4a4a4, roughness: 0.72, metalness: 0.0 });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65, metalness: 0.05 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc824,
      metalness: 0.92,
      roughness: 0.16,
      emissive: 0x3b2200,
      emissiveIntensity: 0.18,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.9,
      roughness: 0.06,
      emissive: 0x050814,
      emissiveIntensity: 0.25,
    });
    const sneakerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.05 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.68, metalness: 0.0 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: 0x5c1a16, roughness: 0.72, metalness: 0.02 });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x1e130d, roughness: 0.18 });

    // Contact shadow grounding plane
    this.shadowBlob = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.9),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      })
    );
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.03;
    this.root.add(this.shadowBlob);

    // ===== TORSO =====
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.y = 0.92;
    this.bodyPivot.add(this.torsoGroup);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 16), furMat);
    chest.scale.set(1.06, 1.15, 0.88);
    chest.position.y = 0.26;
    chest.castShadow = true;
    chest.receiveShadow = true;
    this.torsoGroup.add(chest);

    // Belly cream patch
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), furLightMat);
    belly.scale.set(0.95, 1.05, 0.56);
    belly.position.set(0, 0.22, 0.31);
    this.torsoGroup.add(belly);

    // Royal shorts/lower body
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.36, 14), shortsMat);
    pelvis.position.set(0, -0.18, 0);
    pelvis.castShadow = true;
    this.torsoGroup.add(pelvis);

    // Royal red sash belt & gold buckle
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.075, 10, 22), sashMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = -0.02;
    belt.castShadow = true;
    this.torsoGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), goldMat);
    buckle.position.set(0, -0.02, 0.46);
    this.torsoGroup.add(buckle);

    // Chunky Gold Chain & "S" Medallion
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.052, 10, 24), goldMat);
    chain.position.set(0, 0.62, 0.14);
    chain.rotation.x = Math.PI * 0.41;
    chain.castShadow = true;
    this.torsoGroup.add(chain);

    const medallionGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.045, 18);
    const medallionMat = new THREE.MeshStandardMaterial({
      map: textures.medallion,
      metalness: 0.85,
      roughness: 0.2,
    });
    const medallion = new THREE.Mesh(medallionGeo, [goldMat, medallionMat, medallionMat]);
    medallion.rotation.x = Math.PI / 2 - 0.18;
    medallion.position.set(0, 0.44, 0.51);
    medallion.castShadow = true;
    this.torsoGroup.add(medallion);

    // Royal Maharaja fluttering cape (gives Sheru Bhai an iconic heroic back silhouette!)
    this.capePivot = new THREE.Group();
    this.capePivot.position.set(0, 0.72, -0.34);
    this.torsoGroup.add(this.capePivot);

    const capeMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const capeMain = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.05), capeMat);
    capeMain.position.set(0, -0.44, -0.06);
    capeMain.castShadow = true;
    this.capePivot.add(capeMain);

    const capeHem = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.11, 0.06), goldMat);
    capeHem.position.set(0, -0.88, -0.06);
    this.capePivot.add(capeHem);

    // ===== HEAD & MANE =====
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.04, 0.04);
    this.torsoGroup.add(this.headGroup);

    // Lush multi-lobe mane ring (recognizable from both front & behind!)
    const maneGroup = new THREE.Group();
    maneGroup.position.set(0, 0.14, -0.14);
    this.headGroup.add(maneGroup);

    const lobeGeo = new THREE.SphereGeometry(0.33, 12, 10);
    const lobeCount = 12;
    for (let i = 0; i < lobeCount; i++) {
      const a = (i / lobeCount) * Math.PI * 2;
      const lobe = new THREE.Mesh(lobeGeo, i % 2 === 0 ? maneMat : maneDarkMat);
      const rad = i % 2 === 0 ? 0.52 : 0.47;
      lobe.position.set(Math.cos(a) * rad, Math.sin(a) * rad + 0.04, (i % 2 === 0 ? 0.02 : -0.06));
      lobe.scale.set(1.05, 1.12, 0.95);
      lobe.castShadow = true;
      maneGroup.add(lobe);
    }

    // Back mane crown dome so back-view chase camera looks extra iconic!
    const backMane = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), maneDarkMat);
    backMane.position.set(0, 0.08, -0.2);
    backMane.scale.set(1.08, 1.1, 0.82);
    backMane.castShadow = true;
    maneGroup.add(backMane);

    // Top tuft spike
    const topTuft = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 10), maneMat);
    topTuft.position.set(0, 0.82, -0.1);
    topTuft.rotation.x = -0.35;
    maneGroup.add(topTuft);

    // Face head sphere
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.47, 18, 16), furMat);
    headMesh.position.set(0, 0.14, 0.08);
    headMesh.scale.set(1.04, 0.98, 0.96);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Rounded cartoon ears peeking out
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), furMat);
      ear.position.set(side * 0.42, 0.52, -0.02);
      ear.scale.set(1, 1, 0.55);
      this.headGroup.add(ear);
      const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), pinkMat);
      innerEar.position.set(side * 0.42, 0.52, 0.04);
      innerEar.scale.set(1, 1, 0.4);
      this.headGroup.add(innerEar);
    }

    // Broad sculpted cream muzzle pads
    const snoutL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), furLightMat);
    snoutL.position.set(-0.14, 0.01, 0.44);
    snoutL.scale.set(1.05, 0.82, 0.85);
    this.headGroup.add(snoutL);

    const snoutR = snoutL.clone();
    snoutR.position.x = 0.14;
    this.headGroup.add(snoutR);

    // Big confident chin & grin
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), furLightMat);
    chin.position.set(0, -0.14, 0.41);
    chin.scale.set(1.1, 0.72, 0.82);
    this.headGroup.add(chin);

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 12, Math.PI), noseMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.06, 0.54);
    this.headGroup.add(smile);

    // Big cartoon lion nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), noseMat);
    nose.position.set(0, 0.09, 0.56);
    nose.scale.set(1.22, 0.85, 0.8);
    this.headGroup.add(nose);

    // Crisp cartoon whiskers (3 per side)
    const whiskerGeo = new THREE.CylinderGeometry(0.012, 0.008, 0.34, 5);
    for (const side of [-1, 1]) {
      for (let w = -1; w <= 1; w++) {
        const wh = new THREE.Mesh(whiskerGeo, noseMat);
        wh.position.set(side * 0.35, 0.01 + w * 0.055, 0.46);
        wh.rotation.z = Math.PI / 2 + side * (w * 0.14);
        wh.rotation.y = side * -0.22;
        this.headGroup.add(wh);
      }
    }

    // Expressive eyes (partially behind cool sunglasses)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), eyeWhiteMat);
      eye.position.set(side * 0.17, 0.24, 0.43);
      this.headGroup.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), pupilMat);
      pupil.position.set(side * 0.17, 0.24, 0.5);
      this.headGroup.add(pupil);
      // Confident brow
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.05), maneDarkMat);
      brow.position.set(side * 0.19, 0.37, 0.46);
      brow.rotation.z = side * -0.18;
      this.headGroup.add(brow);
    }

    // Stylish Black & Gold Aviator Sunglasses
    const shades = new THREE.Group();
    shades.position.set(0, 0.23, 0.5);
    this.headGroup.add(shades);

    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.045), goldMat);
      rim.position.set(side * 0.17, 0, 0);
      shades.add(rim);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.055), lensMat);
      lens.position.set(side * 0.17, 0, 0.01);
      shades.add(lens);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.38), goldMat);
      arm.position.set(side * 0.31, 0.04, -0.18);
      shades.add(arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.045), goldMat);
    bridge.position.set(0, 0.04, 0.01);
    shades.add(bridge);

    // ===== ARMS =====
    this.armL = this._makeArm(furMat, furLightMat, goldMat, -1);
    this.armR = this._makeArm(furMat, furLightMat, goldMat, 1);
    this.armL.position.set(-0.62, 0.52, 0);
    this.armR.position.set(0.62, 0.52, 0);
    this.torsoGroup.add(this.armL, this.armR);

    // ===== LEGS =====
    this.legL = this._makeLeg(furMat, furLightMat, sneakerMat, soleMat, goldMat);
    this.legR = this._makeLeg(furMat, furLightMat, sneakerMat, soleMat, goldMat);
    this.legL.position.set(-0.24, 0.62, 0);
    this.legR.position.set(0.24, 0.62, 0);
    this.bodyPivot.add(this.legL, this.legR);

    // ===== CURVED TAIL =====
    this.tailPivot = new THREE.Group();
    this.tailPivot.position.set(0, -0.05, -0.42);
    this.torsoGroup.add(this.tailPivot);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.14, -0.28),
      new THREE.Vector3(0, 0.42, -0.48),
      new THREE.Vector3(0, 0.68, -0.42),
    ]);
    const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.055, 8, false), furMat);
    tailMesh.castShadow = true;
    this.tailPivot.add(tailMesh);

    const tailTuft = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), maneDarkMat);
    tailTuft.scale.set(0.95, 1.3, 0.95);
    tailTuft.position.set(0, 0.72, -0.42);
    tailTuft.castShadow = true;
    this.tailPivot.add(tailTuft);

    // ===== POWER-UP VFX ON SHERU =====
    // Shield bubble
    this.shieldGroup = new THREE.Group();
    this.shieldGroup.position.y = 1.25;
    this.shieldGroup.visible = false;
    const shieldSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.38, 1),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    const shieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.045, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 })
    );
    this.shieldGroup.add(shieldSphere, shieldRing);
    this.shieldRing = shieldRing;
    this.root.add(this.shieldGroup);

    // Magnet aura ring
    this.magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.8 })
    );
    this.magnetRing.rotation.x = Math.PI / 2;
    this.magnetRing.position.y = 1.05;
    this.magnetRing.visible = false;
    this.root.add(this.magnetRing);

    // Speed boost blazing ring
    this.boostRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.065, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
    );
    this.boostRing.position.set(0, 1.15, 0.2);
    this.boostRing.visible = false;
    this.root.add(this.boostRing);

    // 2x coin multiplier crown halo
    this.doubleHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.9 })
    );
    this.doubleHalo.rotation.x = Math.PI / 2;
    this.doubleHalo.position.y = 2.65;
    this.doubleHalo.visible = false;
    this.root.add(this.doubleHalo);
  }

  _makeArm(furMat, furLightMat, goldMat, side) {
    const g = new THREE.Group();
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), furMat);
    shoulder.castShadow = true;
    g.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.36, 6, 10), furMat);
    upper.position.set(side * 0.04, -0.26, 0);
    upper.rotation.z = side * 0.14;
    upper.castShadow = true;
    g.add(upper);

    // Luxury gold wrist cuff
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 8, 16), goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.07, -0.44, 0);
    g.add(cuff);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), furLightMat);
    paw.position.set(side * 0.08, -0.56, 0.04);
    paw.scale.set(0.95, 0.9, 1.05);
    paw.castShadow = true;
    g.add(paw);
    return g;
  }

  _makeLeg(furMat, furLightMat, sneakerMat, soleMat, goldMat) {
    const g = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.28, 6, 10), furMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    g.add(thigh);

    // Athletic cartoon royal sneaker
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.48), sneakerMat);
    shoe.position.set(0, -0.5, 0.1);
    shoe.castShadow = true;
    g.add(shoe);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), furLightMat);
    toe.position.set(0, -0.5, 0.31);
    toe.scale.set(1.02, 0.65, 0.8);
    g.add(toe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.52), soleMat);
    sole.position.set(0, -0.585, 0.1);
    g.add(sole);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.045, 0.18), goldMat);
    stripe.position.set(0, -0.49, 0.08);
    g.add(stripe);

    return g;
  }

  triggerSquash(amount = 0.78) {
    this.squashY = amount;
    this.squashVel = 0;
  }

  triggerPowerupFlash() {
    this.powerupFlash = 0.55;
    this.triggerSquash(1.18);
  }

  setState(state) {
    if (this.animState !== state) {
      this.animState = state;
      if (state === 'jump') this.triggerSquash(1.22);
      if (state === 'slide') this.triggerSquash(0.84);
    }
  }

  updatePowerupVfx(active, dt) {
    this.shieldGroup.visible = active.shield;
    if (active.shield) {
      this.shieldRing.rotation.z += dt * 2.8;
      this.shieldRing.rotation.x += dt * 1.4;
      const s = 1 + Math.sin(this.animTime * 4) * 0.03;
      this.shieldGroup.scale.setScalar(s);
    }

    this.magnetRing.visible = active.magnet > 0;
    if (active.magnet > 0) {
      const pulse = 0.9 + Math.sin(this.animTime * 9) * 0.18;
      this.magnetRing.scale.setScalar(pulse);
    }

    this.boostRing.visible = active.boost > 0;
    if (active.boost > 0) {
      this.boostRing.rotation.z += dt * 12;
      const s = 1 + Math.sin(this.animTime * 16) * 0.12;
      this.boostRing.scale.setScalar(s);
    }

    this.doubleHalo.visible = active.doubleCoins > 0;
    if (active.doubleCoins > 0) {
      this.doubleHalo.rotation.z += dt * 5;
      this.doubleHalo.position.y = 2.65 + Math.sin(this.animTime * 5) * 0.08;
    }
  }

  update(dt, { speed = 18, groundY = 0, bankTarget = 0, isSliding = false, isBoosted = false } = {}) {
    this.animTime += dt;
    const t = this.animTime;

    // Spring-back squash & stretch
    const k = 110;
    const damp = 14;
    const force = (1 - this.squashY) * k - this.squashVel * damp;
    this.squashVel += force * dt;
    this.squashY += this.squashVel * dt;
    const sqX = 1 / Math.sqrt(Math.max(0.5, this.squashY));
    this.bodyPivot.scale.set(sqX, this.squashY, sqX);

    // Smooth banking into lane changes
    this.bankAngle = THREE.MathUtils.damp(this.bankAngle, bankTarget, 12, dt);

    // Smooth slide blend
    this.slideBlend = THREE.MathUtils.damp(this.slideBlend, isSliding ? 1 : 0, 14, dt);

    // Contact shadow shrinks as Sheru jumps higher
    const heightAboveGround = Math.max(0, this.root.position.y - groundY);
    const shadowScale = Math.max(0.38, 1 - heightAboveGround * 0.16);
    this.shadowBlob.position.y = groundY - this.root.position.y + 0.035;
    this.shadowBlob.scale.setScalar(shadowScale);
    this.shadowBlob.material.opacity = Math.max(0.2, 0.72 - heightAboveGround * 0.12);

    if (this.powerupFlash > 0) {
      this.powerupFlash = Math.max(0, this.powerupFlash - dt);
    }

    const rate = isBoosted ? 18 : 10 + (speed - 16) * 0.3;

    if (this.animState === 'idle') {
      this.bodyPivot.position.y = Math.sin(t * 3.1) * 0.05;
      this.bodyPivot.rotation.set(0, 0, Math.sin(t * 1.4) * 0.03);
      this.torsoGroup.rotation.set(Math.sin(t * 3.1) * 0.03, Math.sin(t * 1.2) * 0.08, 0);
      this.headGroup.rotation.set(Math.sin(t * 2.4) * 0.05, Math.sin(t * 1.3) * 0.12, Math.sin(t * 1.8) * 0.04);
      this.armL.rotation.set(-0.25 + Math.sin(t * 3) * 0.08, 0, -0.35);
      this.armR.rotation.set(-0.85 + Math.sin(t * 2.6) * 0.12, 0.2, 0.45);
      this.legL.rotation.set(0, 0, 0.04);
      this.legR.rotation.set(0, 0, -0.04);
      this.tailPivot.rotation.set(0.1, Math.sin(t * 4) * 0.35, 0);
      this.capePivot.rotation.x = 0.16 + Math.sin(t * 2.2) * 0.06;
    } else if (this.animState === 'run') {
      const cyc = t * rate;
      const bounce = Math.abs(Math.sin(cyc)) * 0.18;
      this.bodyPivot.position.y = bounce * (1 - this.slideBlend) - this.slideBlend * 0.42;
      this.bodyPivot.rotation.set(
        THREE.MathUtils.lerp(0.18, -0.92, this.slideBlend),
        0,
        this.bankAngle * 0.45
      );
      this.torsoGroup.rotation.set(0, Math.sin(cyc) * 0.12, -Math.sin(cyc) * 0.05);
      this.headGroup.rotation.set(
        THREE.MathUtils.lerp(-0.12, 0.65, this.slideBlend),
        Math.sin(cyc * 0.5) * 0.06,
        0
      );

      const swing = Math.sin(cyc) * 0.95;
      this.legL.rotation.set(THREE.MathUtils.lerp(swing, -0.45, this.slideBlend), 0, 0);
      this.legR.rotation.set(THREE.MathUtils.lerp(-swing, 0.3, this.slideBlend), 0, 0);
      this.armL.rotation.set(THREE.MathUtils.lerp(-swing * 0.9, -1.1, this.slideBlend), 0, -0.18);
      this.armR.rotation.set(THREE.MathUtils.lerp(swing * 0.9, -0.8, this.slideBlend), 0, 0.18);
      this.tailPivot.rotation.set(0.25 + Math.sin(cyc * 2) * 0.15, Math.sin(cyc * 1.4) * 0.42, 0);
      this.capePivot.rotation.x = THREE.MathUtils.lerp(0.55 + Math.sin(cyc * 1.8) * 0.16 + (isBoosted ? 0.35 : 0), 0.18, this.slideBlend);
    } else if (this.animState === 'jump') {
      this.capePivot.rotation.x = 0.85 + Math.sin(t * 10) * 0.1;
      this.bodyPivot.position.y = 0;
      this.bodyPivot.rotation.set(-0.16, 0, this.bankAngle * 0.4);
      this.torsoGroup.rotation.set(0.08, 0, 0);
      this.headGroup.rotation.set(-0.08, 0, 0);
      this.legL.rotation.set(0.65, 0, 0);
      this.legR.rotation.set(-0.55, 0, 0);
      this.armL.rotation.set(-1.35, 0, -0.35);
      this.armR.rotation.set(-1.25, 0, 0.35);
      this.tailPivot.rotation.set(-0.35, Math.sin(t * 9) * 0.25, 0);
    } else if (this.animState === 'slide') {
      this.bodyPivot.position.y = -0.36;
      this.bodyPivot.rotation.set(-1.05, 0, this.bankAngle * 0.25);
      this.headGroup.rotation.set(0.75, 0, 0);
      this.legL.rotation.set(0.15, 0, 0);
      this.legR.rotation.set(0.35, 0, 0);
      this.armL.rotation.set(-0.9, 0, -0.5);
      this.armR.rotation.set(-0.9, 0, 0.5);
      this.tailPivot.rotation.set(0.6, Math.sin(t * 8) * 0.2, 0);
      this.capePivot.rotation.x = 0.22;
    } else if (this.animState === 'hit') {
      this.bodyPivot.position.y = -0.22;
      this.bodyPivot.rotation.set(-0.95, Math.sin(t * 3) * 0.15, 0.28);
      this.headGroup.rotation.set(0.25, Math.sin(t * 6) * 0.2, 0.2);
      this.armL.rotation.set(-1.4, 0, -0.8);
      this.armR.rotation.set(-1.1, 0, 0.8);
      this.legL.rotation.set(0.45, 0, 0);
      this.legR.rotation.set(-0.3, 0, 0);
      this.capePivot.rotation.x = 0.1;
    } else if (this.animState === 'celebrate') {
      const jump = Math.abs(Math.sin(t * 7)) * 0.36;
      this.bodyPivot.position.y = jump;
      this.bodyPivot.rotation.set(0, Math.sin(t * 2.5) * 0.35, 0);
      this.headGroup.rotation.set(0, Math.sin(t * 5) * 0.18, 0);
      this.armL.rotation.set(-2.5 + Math.sin(t * 14) * 0.3, 0, -0.35);
      this.armR.rotation.set(-2.5 - Math.sin(t * 14) * 0.3, 0, 0.35);
      this.legL.rotation.set(Math.sin(t * 7) * 0.35, 0, 0);
      this.legR.rotation.set(-Math.sin(t * 7) * 0.35, 0, 0);
      this.tailPivot.rotation.set(0.2, Math.sin(t * 10) * 0.55, 0);
      this.capePivot.rotation.x = 0.45 + Math.sin(t * 14) * 0.18;
    }
  }
}

/**
 * Lomdi — Mischievous cartoon fox carrying Sheru Bhai's stolen golden crown!
 * Local +Z is front (face). Pivot at feet (y = 0).
 */
export class LomdiFox {
  constructor(textures) {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.animTime = 0;
    this.lookBackAmount = 0;
    this.mode = 'menu'; // menu | chase | tease | hide

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xec6616, roughness: 0.78, metalness: 0.02 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.84, metalness: 0.0 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.42, metalness: 0.05 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e130d, roughness: 0.12 });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });

    this.shadowBlob = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.03;
    this.root.add(this.shadowBlob);

    // Torso
    this.torso = new THREE.Group();
    this.torso.position.y = 0.72;
    this.bodyPivot.add(this.torso);

    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.42, 6, 12), orangeMat);
    chest.position.y = 0.22;
    chest.castShadow = true;
    this.torso.add(chest);

    // White fluffy chest ruff
    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), whiteMat);
    ruff.position.set(0, 0.26, 0.18);
    ruff.scale.set(1.0, 1.12, 0.65);
    this.torso.add(ruff);

    // Head
    this.head = new THREE.Group();
    this.head.position.set(0, 0.78, 0.06);
    this.torso.add(this.head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), orangeMat);
    skull.scale.set(1.12, 0.94, 1.0);
    skull.castShadow = true;
    this.head.add(skull);

    // White cheek tufts
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 8), whiteMat);
      cheek.position.set(side * 0.28, -0.06, 0.14);
      cheek.rotation.z = side * -1.3;
      this.head.add(cheek);
    }

    // Pointed mischievous fox snout
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 10), whiteMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.04, 0.42);
    this.head.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), darkMat);
    nose.position.set(0, -0.01, 0.6);
    this.head.add(nose);

    // Sly eyes + cheeky brows
    for (const side of [-1, 1]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), eyeWhiteMat);
      ew.position.set(side * 0.14, 0.11, 0.28);
      this.head.add(ew);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
      ep.position.set(side * 0.14, 0.11, 0.34);
      this.head.add(ep);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.04), darkMat);
      brow.position.set(side * 0.14, 0.2, 0.31);
      brow.rotation.z = side * 0.24; // sneaky angle!
      this.head.add(brow);
    }

    // Big fox ears with dark tips
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.38, 8), orangeMat);
      ear.position.set(side * 0.24, 0.38, -0.02);
      ear.rotation.z = side * -0.22;
      ear.castShadow = true;
      this.head.add(ear);

      const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 6), whiteMat);
      earInner.position.set(side * 0.23, 0.36, 0.05);
      earInner.rotation.z = side * -0.22;
      this.head.add(earInner);

      const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), darkMat);
      earTip.position.set(side * 0.28, 0.54, -0.02);
      earTip.rotation.z = side * -0.22;
      this.head.add(earTip);
    }

    // Fox snout whiskers
    const fWhiskerGeo = new THREE.CylinderGeometry(0.009, 0.006, 0.24, 5);
    for (const side of [-1, 1]) {
      for (const dy of [-0.02, 0.025]) {
        const fw = new THREE.Mesh(fWhiskerGeo, darkMat);
        fw.position.set(side * 0.22, -0.04 + dy, 0.42);
        fw.rotation.z = Math.PI / 2 + side * (dy * 3);
        this.head.add(fw);
      }
    }

    // THE STOLEN GOLDEN CROWN (jauntily tilted with a gleaming visibility halo!)
    this.crown = buildRoyalCrown();
    this.crown.position.set(0.06, 0.3, 0.02);
    this.crown.rotation.z = -0.18;
    this.crown.scale.setScalar(0.95);
    this.head.add(this.crown);

    const crownGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glow,
        color: 0xffe46b,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    crownGlow.scale.set(1.35, 1.35, 1);
    crownGlow.position.set(0, 0.24, 0);
    this.crown.add(crownGlow);

    // Big fluffy bushy tail with white tip
    this.tailPivot = new THREE.Group();
    this.tailPivot.position.set(0, -0.02, -0.24);
    this.torso.add(this.tailPivot);

    const tailBase = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), orangeMat);
    tailBase.scale.set(0.85, 0.9, 1.85);
    tailBase.position.set(0, 0.16, -0.36);
    tailBase.rotation.x = 0.45;
    tailBase.castShadow = true;
    this.tailPivot.add(tailBase);

    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.44, 10), whiteMat);
    tailTip.position.set(0, 0.36, -0.78);
    tailTip.rotation.x = -Math.PI * 0.35;
    this.tailPivot.add(tailTip);

    // Arms & Legs
    this.armL = this._makeLimb(orangeMat, darkMat, 0.095, 0.34);
    this.armR = this._makeLimb(orangeMat, darkMat, 0.095, 0.34);
    this.armL.position.set(-0.36, 0.42, 0);
    this.armR.position.set(0.36, 0.42, 0);
    this.torso.add(this.armL, this.armR);

    this.legL = this._makeLimb(orangeMat, darkMat, 0.11, 0.38);
    this.legR = this._makeLimb(orangeMat, darkMat, 0.11, 0.38);
    this.legL.position.set(-0.16, 0.56, 0);
    this.legR.position.set(0.16, 0.56, 0);
    this.bodyPivot.add(this.legL, this.legR);
  }

  _makeLimb(orangeMat, darkMat, rad, len) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 6, 8), orangeMat);
    m.position.y = -len * 0.6;
    m.castShadow = true;
    g.add(m);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.15, 8, 8), darkMat);
    paw.position.set(0, -len * 1.25, 0.05);
    g.add(paw);
    return g;
  }

  update(dt, { isRunning = false, teasing = false } = {}) {
    this.animTime += dt;
    const t = this.animTime;

    this.lookBackAmount = THREE.MathUtils.damp(this.lookBackAmount, teasing ? 1 : 0, 8, dt);

    if (!isRunning) {
      // Cheeky menu dance & crown wave
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 4.5)) * 0.14;
      this.head.rotation.y = Math.sin(t * 2.4) * 0.25;
      this.head.rotation.z = Math.sin(t * 3.8) * 0.1;
      this.armL.rotation.set(-0.4, 0, -0.45);
      this.armR.rotation.set(-2.2 + Math.sin(t * 9) * 0.45, 0, 0.45);
      this.legL.rotation.set(Math.sin(t * 4.5) * 0.2, 0, 0);
      this.legR.rotation.set(-Math.sin(t * 4.5) * 0.2, 0, 0);
      this.tailPivot.rotation.set(0.15, Math.sin(t * 6) * 0.55, 0);
      this.crown.rotation.y = t * 0.4;
    } else {
      const cyc = t * 14;
      this.bodyPivot.position.y = Math.abs(Math.sin(cyc)) * 0.22;
      this.torso.rotation.x = THREE.MathUtils.lerp(0.24, 0.05, this.lookBackAmount);
      // Look back over shoulder when teasing Sheru!
      this.head.rotation.y = THREE.MathUtils.lerp(0, Math.PI * 0.85, this.lookBackAmount) + Math.sin(t * 7) * 0.12 * this.lookBackAmount;
      this.head.rotation.z = Math.sin(t * 14) * 0.1 * this.lookBackAmount;

      const s = Math.sin(cyc) * 0.9;
      this.legL.rotation.set(s, 0, 0);
      this.legR.rotation.set(-s, 0, 0);
      this.armL.rotation.set(-s * 0.9, 0, -0.2);
      this.armR.rotation.set(
        THREE.MathUtils.lerp(s * 0.9, -2.35 + Math.sin(t * 14) * 0.4, this.lookBackAmount),
        0,
        THREE.MathUtils.lerp(0.2, 0.55, this.lookBackAmount)
      );
      this.tailPivot.rotation.set(0.25, Math.sin(cyc * 1.1) * 0.65, 0);
      this.crown.rotation.y = 0;
    }
  }
}
