import * as THREE from 'three';
import { CONFIG, VEHICLE_PROFILES } from '../config.js';

const G = CONFIG.gas;

export class Vehicle {
  constructor(scene, collision, profile = VEHICLE_PROFILES.car) {
    this.scene = scene;
    this.collision = collision;
    this.profile = profile;
    this.heading = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerSmooth = 0;
    this._wheelAngle = 0;
    this.parkedDwell = 0;
    this.resolveNpc = null;
    this.velocity = new THREE.Vector3();
    this.onCrash = null;
    this.onSkid = null;
    this._skidLevel = 0;

    this.fuelMax = profile.tankSize;
    const saved = parseFloat(localStorage.getItem(profile.fuelKey));
    this.fuelLevel = Number.isFinite(saved) ? saved : profile.tankSize;

    this.healthMax = profile.healthMax;
    const savedHealth = parseFloat(localStorage.getItem(profile.healthKey));
    this.health = Number.isFinite(savedHealth) ? Math.min(profile.healthMax, Math.max(0, savedHealth)) : profile.healthMax;
    this.maintenanceEnabled = true;

    this.group = new THREE.Group();
    this.tiltNode = new THREE.Group();

    const bodyMat = new THREE.MeshLambertMaterial({ color: profile.bodyColor });
    const cabinMat = new THREE.MeshLambertMaterial({ color: '#3b4652' });
    const darkMat = new THREE.MeshLambertMaterial({ color: '#22262c' });
    const tireMat = new THREE.MeshLambertMaterial({ color: '#1a1d21' });
    const rimMat = new THREE.MeshLambertMaterial({ color: '#d8d8d8' });

    if (profile.style === 'van') this._buildVanMesh(bodyMat, cabinMat, darkMat, tireMat, rimMat);
    else if (profile.style === 'bike') this._buildBikeMesh(bodyMat, cabinMat, darkMat, tireMat, rimMat);
    else this._buildCarMesh(bodyMat, cabinMat, darkMat, tireMat, rimMat);

    this.group.add(this.tiltNode);
    this.smoke = this._buildSmoke();
    this.group.add(this.smoke);
    scene.add(this.group);
  }

  get bodyWidth() {
    return this.profile.bodyWidth;
  }

  get bodyLength() {
    return this.profile.bodyLength;
  }

  get id() {
    return this.profile.id;
  }

  get label() {
    return this.profile.label;
  }

  get canDeliver() {
    return this.profile.deliveries === true;
  }

  _buildCarMesh(bodyMat, cabinMat, darkMat, tireMat, rimMat) {
    const B = this.bodyWidth;
    const L = this.bodyLength;

    const body = new THREE.Mesh(new THREE.BoxGeometry(B, 0.72, L), bodyMat);
    body.position.y = 0.72;
    body.castShadow = true;
    this.tiltNode.add(body);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(B * 0.96, 0.3, L * 0.28), bodyMat);
    hood.position.set(0, 1.14, L * 0.34);
    hood.castShadow = true;
    this.tiltNode.add(hood);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(B * 0.86, 0.62, L * 0.42), cabinMat);
    cabin.position.set(0, 1.36, -L * 0.06);
    cabin.castShadow = true;
    this.tiltNode.add(cabin);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(B * 1.02, 0.22, 0.24), darkMat);
    bumperF.position.set(0, 0.52, L / 2);
    this.tiltNode.add(bumperF);
    const bumperR = bumperF.clone();
    bumperR.position.z = -L / 2;
    this.tiltNode.add(bumperR);

    this.headlightMats = [];
    for (const sx of [-1, 1]) {
      const hlMat = new THREE.MeshLambertMaterial({ color: '#fff8dc', emissive: '#fff2c2', emissiveIntensity: 0 });
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), hlMat);
      hl.position.set(sx * B * 0.32, 0.86, L / 2 + 0.02);
      this.tiltNode.add(hl);
      this.headlightMats.push(hlMat);
    }
    this.taillightMats = [];
    for (const sx of [-1, 1]) {
      const tlMat = new THREE.MeshLambertMaterial({ color: '#7a1f1f', emissive: '#ff3326', emissiveIntensity: 0.15 });
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), tlMat);
      tl.position.set(sx * B * 0.32, 0.86, -L / 2 - 0.02);
      this.tiltNode.add(tl);
      this.taillightMats.push(tlMat);
    }

    const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), darkMat);
    signPost.position.set(0, 1.85, -L * 0.06);
    this.tiltNode.add(signPost);
    const signBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 3), new THREE.MeshLambertMaterial({ color: '#f2a541' }));
    signBase.rotation.y = Math.PI / 6;
    signBase.position.set(0, 2.05, -L * 0.06);
    signBase.castShadow = true;
    this.tiltNode.add(signBase);
    const signTop = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 3), new THREE.MeshLambertMaterial({ color: this.profile.bodyColor }));
    signTop.rotation.y = Math.PI / 6;
    signTop.position.set(0, 2.17, -L * 0.06);
    this.tiltNode.add(signTop);

    this._buildWheels(B, L, tireMat, rimMat, 0.31, 0.17);
  }

  _buildVanMesh(bodyMat, cabinMat, darkMat, tireMat, rimMat) {
    const B = this.bodyWidth;
    const L = this.bodyLength;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(B, 0.66, L), bodyMat);
    lower.position.y = 0.7;
    lower.castShadow = true;
    this.tiltNode.add(lower);

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(B, 1.5, L * 0.62), bodyMat);
    cargo.position.set(0, 1.78, -L * 0.17);
    cargo.castShadow = true;
    this.tiltNode.add(cargo);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(B * 0.98, 0.5, L * 0.2), bodyMat);
    nose.position.set(0, 1.26, L * 0.4);
    nose.castShadow = true;
    this.tiltNode.add(nose);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(B * 0.92, 0.66, L * 0.2), cabinMat);
    windshield.position.set(0, 1.6, L * 0.4);
    windshield.castShadow = true;
    this.tiltNode.add(windshield);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(B * 1.02, 0.24, 0.24), darkMat);
    bumperF.position.set(0, 0.5, L / 2);
    this.tiltNode.add(bumperF);
    const bumperR = bumperF.clone();
    bumperR.position.z = -L / 2;
    this.tiltNode.add(bumperR);

    this.headlightMats = [];
    for (const sx of [-1, 1]) {
      const hlMat = new THREE.MeshLambertMaterial({ color: '#fff8dc', emissive: '#fff2c2', emissiveIntensity: 0 });
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.08), hlMat);
      hl.position.set(sx * B * 0.34, 0.9, L / 2 + 0.02);
      this.tiltNode.add(hl);
      this.headlightMats.push(hlMat);
    }
    this.taillightMats = [];
    for (const sx of [-1, 1]) {
      const tlMat = new THREE.MeshLambertMaterial({ color: '#7a1f1f', emissive: '#ff3326', emissiveIntensity: 0.15 });
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.08), tlMat);
      tl.position.set(sx * B * 0.36, 1.1, -L / 2 - 0.02);
      this.tiltNode.add(tl);
      this.taillightMats.push(tlMat);
    }

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(B * 1.005, 0.2, L * 0.62), new THREE.MeshLambertMaterial({ color: '#f2f0e6' }));
    stripe.position.set(0, 1.24, -L * 0.17);
    this.tiltNode.add(stripe);

    const rack = new THREE.Mesh(new THREE.BoxGeometry(B * 0.7, 0.1, L * 0.4), darkMat);
    rack.position.set(0, 2.6, -L * 0.17);
    this.tiltNode.add(rack);

    this._buildWheels(B, L, tireMat, rimMat, 0.3, 0.2);
  }

  _buildBikeMesh(bodyMat, cabinMat, darkMat, tireMat, rimMat) {
    const L = this.bodyLength;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, L * 0.68), darkMat);
    frame.position.set(0, 0.68, -0.06);
    frame.castShadow = true;
    this.tiltNode.add(frame);

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.42), cabinMat);
    engine.position.set(0, 0.7, -0.12);
    this.tiltNode.add(engine);

    const downTube = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.14), bodyMat);
    downTube.position.set(0, 0.96, 0.3);
    downTube.rotation.x = -0.48;
    this.tiltNode.add(downTube);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.7), bodyMat);
    tank.position.set(0, 1.04, 0.08);
    tank.castShadow = true;
    this.tiltNode.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.64), darkMat);
    seat.position.set(0, 1.14, -0.44);
    this.tiltNode.add(seat);

    const frontSteer = new THREE.Group();
    frontSteer.position.set(0, 0, L * 0.36);
    this.tiltNode.add(frontSteer);
    this.steerGroups = [frontSteer];

    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.1), rimMat);
    fork.position.set(0, 0.86, 0.02);
    fork.rotation.x = -0.22;
    frontSteer.add(fork);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), rimMat);
    stem.position.set(0, 1.28, 0.06);
    frontSteer.add(stem);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.07), rimMat);
    bar.position.set(0, 1.38, 0.08);
    frontSteer.add(bar);
    for (const sx of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.1), darkMat);
      grip.position.set(sx * 0.45, 1.38, 0.08);
      frontSteer.add(grip);
    }

    const basketMat = new THREE.MeshLambertMaterial({ color: '#b9844e' });
    const basket = new THREE.Group();
    basket.position.set(0, 1.08, L * 0.48);
    this.tiltNode.add(basket);
    basket.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.44), basketMat));
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.44), basketMat);
      rail.position.set(sx * 0.29, 0.17, 0);
      basket.add(rail);
    }
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.04), basketMat);
      rail.position.set(0, 0.17, sz * 0.21);
      basket.add(rail);
    }
    this.foodBag = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, 0.22),
      new THREE.MeshLambertMaterial({ color: '#c9915a' })
    );
    this.foodBag.position.set(0, 0.2, 0);
    this.foodBag.visible = false;
    basket.add(this.foodBag);

    this.headlightMats = [];
    const hlMat = new THREE.MeshLambertMaterial({ color: '#fff8dc', emissive: '#fff2c2', emissiveIntensity: 0 });
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), hlMat);
    hl.position.set(0, 1.2, L * 0.44);
    this.tiltNode.add(hl);
    this.headlightMats.push(hlMat);

    this.taillightMats = [];
    const tlMat = new THREE.MeshLambertMaterial({ color: '#7a1f1f', emissive: '#ff3326', emissiveIntensity: 0.15 });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.06), tlMat);
    tl.position.set(0, 1.14, -L * 0.48);
    this.tiltNode.add(tl);
    this.taillightMats.push(tlMat);

    this._buildBikeWheels(tireMat, rimMat);
  }

  _buildBikeWheels(tireMat, rimMat) {
    const wr = this.profile.wheelRadius;
    this.wheelGeo = new THREE.CylinderGeometry(wr, wr, 0.12, 12);
    this.wheelGeo.rotateZ(Math.PI / 2);
    this.wheels = [];
    this._wheelRadius = wr;
    const positions = [
      { z: this.bodyLength * 0.36, front: true },
      { z: -this.bodyLength * 0.36, front: false }
    ];
    for (const { z, front } of positions) {
      const mount = front ? this.steerGroups[0] : new THREE.Group();
      if (!front) {
        mount.position.z = z;
        this.tiltNode.add(mount);
      }
      const pivot = new THREE.Group();
      pivot.position.y = wr;
      const tire = new THREE.Mesh(this.wheelGeo, tireMat);
      tire.castShadow = true;
      pivot.add(tire);
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(wr * 0.55, wr * 0.55, 0.14, 8).rotateZ(Math.PI / 2),
        rimMat
      );
      pivot.add(rim);
      mount.add(pivot);
      this.wheels.push({ pivot, tire, front });
    }
  }

  _buildWheels(B, L, tireMat, rimMat, wzFactor, rimR) {
    const wr = this.profile.wheelRadius;
    this.wheelGeo = new THREE.CylinderGeometry(wr, wr, wr * 0.8, 10);
    this.wheelGeo.rotateZ(Math.PI / 2);
    this.wheels = [];
    this.steerGroups = [];
    const wx = B / 2 - 0.05;
    const wz = L * wzFactor;
    for (const [sx, sz, front] of [[-wx, wz, true], [wx, wz, true], [-wx, -wz, false], [wx, -wz, false]]) {
      const steerNode = new THREE.Group();
      steerNode.position.set(sx, wr, sz);
      const pivot = new THREE.Group();
      const tire = new THREE.Mesh(this.wheelGeo, tireMat);
      tire.castShadow = true;
      pivot.add(tire);
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, wr * 0.84, 8).rotateZ(Math.PI / 2),
        rimMat
      );
      pivot.add(rim);
      steerNode.add(pivot);
      this.tiltNode.add(steerNode);
      this.wheels.push({ pivot, tire, front });
      if (front) this.steerGroups.push(steerNode);
    }
    this._wheelRadius = wr;
  }

  _buildSmoke() {
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 64;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(120,120,125,0.9)');
    grad.addColorStop(1, 'rgba(120,120,125,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    spr.position.set(0, 0.6, -this.bodyLength * 0.52);
    spr.scale.setScalar(1.4);
    return spr;
  }

  reset(x, z, heading) {
    this.heading = heading;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerSmooth = 0;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = heading;
    this.syncMesh(0);
  }

  get position() {
    return this.group.position;
  }

  get speed() {
    return this.forwardSpeed;
  }

  forwardVector(out = new THREE.Vector3()) {
    return out.set(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  exitPosition(out = new THREE.Vector3()) {
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);
    return out.set(
      this.group.position.x + rx * (this.bodyWidth / 2 + 0.9),
      0,
      this.group.position.z + rz * (this.bodyWidth / 2 + 0.9)
    );
  }

  update(dt, controls) {
    const targetSteer = THREE.MathUtils.clamp(controls.steer, -1, 1);
    const steerLerp = 1 - Math.exp(-10 * dt);
    this.steerSmooth += (targetSteer - this.steerSmooth) * steerLerp;

    let fs = this.forwardSpeed;
    const throttle = controls.throttle || 0;
    const brake = controls.brake || 0;
    const perf = this.performance;
    const accel = this.profile.accel * perf;
    const maxSpeed = this.profile.maxSpeed * perf;

    if (throttle > 0 && this.fuelLevel > 0) {
      const headroom = Math.max(0, 1 - Math.max(0, fs) / maxSpeed);
      fs += accel * throttle * headroom * dt;
    }
    if (brake > 0) {
      if (fs > 0.4) {
        fs -= this.profile.brakeForce * brake * dt;
        if (fs < 0) fs = 0;
      } else if (this.fuelLevel > 0 && brake >= this.profile.reverseBrakeThreshold) {
        const reverse =
          (brake - this.profile.reverseBrakeThreshold) / (1 - this.profile.reverseBrakeThreshold);
        fs -= accel * 0.55 * reverse * dt;
        if (fs < -this.profile.maxReverse) fs = -this.profile.maxReverse;
      }
    }
    if (throttle === 0 && brake === 0) {
      const decel = this.profile.engineBrake * dt;
      if (Math.abs(fs) <= decel) fs = 0;
      else fs -= Math.sign(fs) * decel;
    }
    fs -= fs * Math.abs(fs) * this.profile.dragCoef * dt;

    if (controls.handbrake) {
      const decel = this.profile.handbrakeDecel * dt;
      if (Math.abs(fs) <= decel) fs = 0;
      else fs -= Math.sign(fs) * decel;
    }

    const absFs = Math.abs(fs);
    const steerFade = THREE.MathUtils.clamp(absFs / this.profile.steerFadeSpeed, 0, 1);
    let steerRate = THREE.MathUtils.lerp(this.profile.steerRateLow, this.profile.steerRateHigh, steerFade);
    steerRate *= 0.6 + 0.4 * perf;
    const turnAuth = THREE.MathUtils.clamp(absFs / 2.2, 0, 1);
    this.heading -= this.steerSmooth * steerRate * turnAuth * dt * Math.sign(fs || 1) * (controls.handbrake ? 1.35 : 1);

    const grip = controls.handbrake ? this.profile.gripHandbrake : this.profile.gripLateral;
    this.lateralSpeed *= Math.exp(-grip * dt);

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const rx = fz;
    const rz = -fx;
    let vx = fx * fs + rx * this.lateralSpeed;
    let vz = fz * fs + rz * this.lateralSpeed;

    const pos = this.group.position;
    pos.x += vx * dt;
    pos.z += vz * dt;

    const preVx = vx;
    const preVz = vz;
    let hitNormal = null;
    const probeF = { x: pos.x + fx * this.profile.bodyLength * 0.26, z: pos.z + fz * this.profile.bodyLength * 0.26 };
    const probeR = { x: pos.x - fx * this.profile.bodyLength * 0.26, z: pos.z - fz * this.profile.bodyLength * 0.26 };
    const tmp = { x: 0, z: 0 };
    const velObj = { x: vx, z: vz };
    for (const p of [probeF, probeR]) {
      tmp.x = p.x;
      tmp.z = p.z;
      const n = this.collision.resolveCircle(tmp, this.profile.collisionRadius, 'city', velObj);
      if (n) {
        pos.x += tmp.x - p.x;
        pos.z += tmp.z - p.z;
        hitNormal = n;
      }
    }
    vx = velObj.x;
    vz = velObj.z;

    if (hitNormal) {
      const impact = Math.hypot(preVx - vx, preVz - vz);
      if (impact > 3) {
        const dmg = THREE.MathUtils.clamp(
          this.profile.collisionDamageExtra + impact * this.profile.collisionDamagePerSpeed,
          this.profile.minCollisionDamage,
          this.profile.maxCollisionDamage
        );
        this.addDamage(dmg);
        this._lastImpact = impact;
        if (this.onCrash) this.onCrash(Math.min(1, impact / 20), dmg);
      }
    }

    if (this.resolveNpc) {
      const npcPush = this.resolveNpc(pos.x, pos.z, this.profile.collisionRadius);
      if (npcPush) {
        pos.x += npcPush.x;
        pos.z += npcPush.z;
        vx = 0;
        vz = 0;
      }
    }

    this.velocity.set(vx, 0, vz);

    const newFs = vx * fx + vz * fz;
    const newLat = vx * rx + vz * rz;
    this.forwardSpeed = newFs;
    this.lateralSpeed = newLat;

    const skidTarget = (controls.handbrake && absFs > 5) || Math.abs(newLat) > 3.2 ? Math.min(1, Math.abs(newLat) / 6 + 0.4) : 0;
    this._skidLevel += (skidTarget - this._skidLevel) * (1 - Math.exp(-8 * dt));
    if (this._skidLevel > 0.15 && this.onSkid) this.onSkid(this._skidLevel);

    this.parkedDwell = absFs < this.profile.parkedSpeedThreshold ? this.parkedDwell + dt : 0;

    if (this.fuelLevel > 0 && Math.abs(newFs) > 1) {
      const burn = this.profile.consumptionRate ?? G.consumptionRate;
      this.fuelLevel = Math.max(0, this.fuelLevel - burn * dt * (Math.abs(newFs) / this.profile.maxSpeed));
      this._saveFuel();
    }

    if (this.maintenanceEnabled && Math.abs(newFs) > 1 && !this.broken) {
      const speedFrac = Math.min(1, Math.abs(newFs) / this.profile.maxSpeed);
      this.health = Math.max(0, this.health - this.profile.driveWearPerSec * dt * (0.3 + 0.7 * speedFrac));
    }

    this.syncMesh(dt);
  }

  syncMesh(dt) {
    void dt;
    this.group.rotation.y = this.heading;
    const roll = -this.steerSmooth * Math.min(1, Math.abs(this.forwardSpeed) / 12) * 0.06;
    const pitch = THREE.MathUtils.clamp(-this.forwardSpeed * 0.0016, -0.03, 0.04);
    this.tiltNode.rotation.z += (roll - this.tiltNode.rotation.z) * 0.15;
    this.tiltNode.rotation.x += (pitch - this.tiltNode.rotation.x) * 0.12;
    const wheelSpin = (this.forwardSpeed / this._wheelRadius) * 0.016;
    for (const w of this.wheels) w.pivot.rotation.x += wheelSpin;
    this._wheelAngle += (this.steerSmooth - this._wheelAngle) * (1 - Math.exp(-6 * dt));
    for (const s of this.steerGroups) s.rotation.y = -this._wheelAngle * 0.42;

    const dmg01 = this.maintenanceEnabled ? (1 - this.healthFrac) : 0;
    const smokeMat = this.smoke.material;
    if (dmg01 > 0.25) {
      smokeMat.opacity = Math.min(0.6, (dmg01 - 0.25) * 0.9) * (0.65 + 0.35 * Math.sin(performance.now() * 0.013));
      smokeMat.rotation += dt * (0.4 + dmg01 * 1.6);
      const s = 1.3 + dmg01 * 1.6;
      this.smoke.scale.setScalar(s);
    } else if (smokeMat.opacity > 0) {
      smokeMat.opacity = Math.max(0, smokeMat.opacity - dt * 0.8);
    }
  }

  setFoodBag(visible) {
    if (this.foodBag) this.foodBag.visible = !!visible;
  }

  setNightFactor(f) {
    for (const m of this.headlightMats) m.emissiveIntensity = f * 1.4;
    this.headlightOn = f > 0.45;
  }

  setBrakeLights(on) {
    for (const m of this.taillightMats) m.emissiveIntensity = on ? 1.2 : 0.15;
  }

  get isParkedStill() {
    return this.parkedDwell >= this.profile.parkedDwellTime;
  }

  get hasFuel() {
    return this.fuelLevel > 0;
  }

  refuel(amount) {
    this.fuelLevel = Math.min(this.fuelMax, this.fuelLevel + amount);
    this._saveFuel();
  }

  get fuelFraction() {
    return this.fuelLevel / this.fuelMax;
  }

  get healthFrac() {
    return Math.max(0, this.health) / this.healthMax;
  }

  get healthPct() {
    return this.healthFrac * 100;
  }

  get broken() {
    return this.maintenanceEnabled && this.health <= 0;
  }

  get performance() {
    if (!this.maintenanceEnabled) return 1;
    const f = Math.max(0, Math.min(1, this.healthFrac));
    return this.profile.limpMaxSpeedFrac + (1 - this.profile.limpMaxSpeedFrac) * f;
  }

  addDamage(n) {
    if (!this.maintenanceEnabled) return;
    this.health = Math.max(0, this.health - n);
    localStorage.setItem(this.profile.healthKey, this.health);
  }

  repair(n) {
    this.health = Math.min(this.healthMax, this.health + n);
    localStorage.setItem(this.profile.healthKey, this.health);
  }

  repairFull() {
    this.health = this.healthMax;
    localStorage.setItem(this.profile.healthKey, this.health);
  }

  _saveFuel() {
    localStorage.setItem(this.profile.fuelKey, this.fuelLevel);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.smoke.material.map.dispose();
    this.smoke.material.dispose();
  }
}
